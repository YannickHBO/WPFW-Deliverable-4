using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Activities;
using PortfolioApi.Auth;
using PortfolioApi.Contact;
using PortfolioApi.Data;
using PortfolioApi.Demo;
using PortfolioApi.GitHub;
using PortfolioApi.Localization;
using PortfolioApi.Models;
using PortfolioApi.Quiz;
using PortfolioApi.Services;

var builder = WebApplication.CreateBuilder(args);

// Data: EF Core DbContext against SQL Server (scoped: one instance per HTTP request).
// EnableRetryOnFailure: Azure SQL can briefly be unavailable (maintenance, failover, throttling);
// EF Core then retries the query a few times instead of failing the request straight away.
builder.Services.AddDbContext<PortfolioDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("PortfolioDb"),
        sqlServer => sqlServer.EnableRetryOnFailure()));

// Identity: user accounts and roles stored in PortfolioDbContext. AddIdentityCore (not AddIdentity)
// adds no UI-oriented defaults; AddSignInManager adds password sign-in and the security stamp check.
builder.Services.AddIdentityCore<User>(options =>
    {
        options.User.RequireUniqueEmail = true;

        // Brute-force protection: 3 wrong passwords in a row lock the account for 5 minutes.
        options.Lockout.MaxFailedAccessAttempts = 3;
        options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
    })
    .AddRoles<IdentityRole>()
    .AddEntityFrameworkStores<PortfolioDbContext>()
    .AddSignInManager()
    .AddErrorDescriber<DutchIdentityErrors>(); // Its messages in Dutch for a Dutch request.

// Authentication: Identity's cookie is the only way to sign in.
builder.Services.AddAuthentication(IdentityConstants.ApplicationScheme)
    .AddIdentityCookies();

builder.Services.ConfigureApplicationCookie(options =>
{
    options.Cookie.Name = "PortfolioAuth";
    options.Cookie.HttpOnly = true;                           // JavaScript can't read it (XSS can't steal it).
    options.Cookie.SameSite = SameSiteMode.Lax;               // Not sent with cross-site POST/PUT/DELETE (CSRF).
    options.Cookie.SecurePolicy = CookieSecurePolicy.Always;  // HTTPS only (browsers also accept it on http://localhost).
    options.ExpireTimeSpan = TimeSpan.FromHours(8);
    options.SlidingExpiration = true;

    // This is an API: answer with a status code instead of redirecting to a login page.
    options.Events.OnRedirectToLogin = context =>
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return Task.CompletedTask;
    };
    options.Events.OnRedirectToAccessDenied = context =>
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return Task.CompletedTask;
    };
});

// Check the cookie's security stamp against the database on every request. A role change updates
// the stamp, so old cookies stop working immediately and the user has to sign in again.
builder.Services.Configure<SecurityStampValidatorOptions>(options => options.ValidationInterval = TimeSpan.Zero);

// The keys that encrypt the cookies are stored in the database. A new container would otherwise start with
// new keys, and everyone would be signed out.
builder.Services.AddDataProtection()
    .SetApplicationName("PortfolioApi")
    .PersistKeysToDbContext<PortfolioDbContext>();

// CSRF: a write also needs a token from GET /api/security/csrf. The browser sends cookies along by itself, so a
// cookie alone doesn't prove that the request came from our own React app.
builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = Csrf.HeaderName;
    options.Cookie.Name = Csrf.CookieName;
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Strict;
    // Online: HTTPS only. With "Always", antiforgery refuses to work at all on http://localhost.
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
        ? CookieSecurePolicy.SameAsRequest
        : CookieSecurePolicy.Always;
});

// Authorization: who may write. Admin is named explicitly; it doesn't inherit Editor's rights.
// User management is for Admins only.
builder.Services.AddAuthorizationBuilder()
    .AddPolicy(Policies.CanEditContent, policy => policy.RequireRole(RoleNames.Editor, RoleNames.Admin))
    .AddPolicy(Policies.IsAdmin, policy => policy.RequireRole(RoleNames.Admin));

// Application logic: services injected into the controllers via constructor injection.
builder.Services.AddScoped<IProjectService, ProjectService>();
builder.Services.AddScoped<IBlogPostService, BlogPostService>();
builder.Services.AddScoped<IPhotoService, PhotoService>();
builder.Services.AddScoped<IUserAdminService, UserAdminService>();

// GitHub activity on the home page. The token comes from user-secrets or the host's settings.
builder.Services.AddMemoryCache();
builder.Services.Configure<GitHubOptions>(builder.Configuration.GetSection(GitHubOptions.SectionName));
builder.Services.AddHttpClient<GitHubActivityClient>(client =>
{
    client.BaseAddress = new Uri("https://api.github.com/");
    client.DefaultRequestHeaders.UserAgent.ParseAdd("PortfolioApi"); // GitHub refuses requests without one.
    client.Timeout = TimeSpan.FromSeconds(10);
});
builder.Services.AddScoped<IGitHubActivityService, GitHubActivityService>();

// Contact form: mails me through Resend. The key and my address come from user-secrets or the host's settings.
builder.Services.AddOptions<ContactOptions>().Configure<IConfiguration>((options, configuration) =>
{
    options.ApiKey = configuration["Resend:ApiKey"];
    options.ToEmail = configuration["Contact:ToEmail"];
});
builder.Services.AddHttpClient<ResendClient>(client =>
{
    client.BaseAddress = new Uri("https://api.resend.com/");
    client.DefaultRequestHeaders.UserAgent.ParseAdd("PortfolioApi"); // Resend refuses requests without one.
    client.Timeout = TimeSpan.FromSeconds(10);
});
builder.Services.AddSingleton<RateLimiter>(_ => new FixedWindowRateLimiter(new FixedWindowRateLimiterOptions
{
    PermitLimit = 10, // messages per hour, for all visitors together
    Window = TimeSpan.FromHours(1)
}));
builder.Services.AddScoped<IContactService, ContactService>();

// The leaderboard of the US states quiz. Its own limit on new results, separate from the contact form's: a keyed service.
builder.Services.AddKeyedSingleton<RateLimiter>(QuizRules.LimiterKey, (_, _) => new FixedWindowRateLimiter(new FixedWindowRateLimiterOptions
{
    PermitLimit = QuizRules.ScoresPerHour, // results per hour, for all visitors together
    Window = TimeSpan.FromHours(1)
}));
builder.Services.AddScoped<IQuizService, QuizService>();

// My Garmin activities. The privacy zone comes from user-secrets or the host's settings; without it, uploads are
// refused (see PrivacyZoneOptions). Its own limit on uploads, like the quiz.
builder.Services.Configure<PrivacyZoneOptions>(builder.Configuration.GetSection(PrivacyZoneOptions.SectionName));
builder.Services.Configure<HeartRateOptions>(builder.Configuration.GetSection(HeartRateOptions.SectionName));
builder.Services.AddKeyedSingleton<RateLimiter>(ActivityRules.LimiterKey, (_, _) => new FixedWindowRateLimiter(new FixedWindowRateLimiterOptions
{
    PermitLimit = ActivityRules.UploadsPerHour,
    Window = TimeSpan.FromHours(1)
}));
builder.Services.AddScoped<IActivityService, ActivityService>();
builder.Services.AddScoped<ITrainingPlanService, TrainingPlanService>();
builder.Services.AddScoped<IHeartRateService, HeartRateService>();
builder.Services.AddScoped<ITrainingEventService, TrainingEventService>();
// The public running page: trends of all runs together, kept in memory (see RunningTrendsService).
builder.Services.AddScoped<IRunningTrendsService, RunningTrendsService>();
// "Today" for the services (is a plan finished?); tests can put in their own clock.
builder.Services.AddSingleton(TimeProvider.System);

// The try-it demo of the training plan: made-up data on the real services, in a database in memory per request.
builder.Services.AddSingleton<IDemoService, DemoService>();
builder.Services.AddKeyedSingleton<RateLimiter>(DemoService.LimiterKey, (_, _) => new FixedWindowRateLimiter(new FixedWindowRateLimiterOptions
{
    PermitLimit = DemoService.RequestsPerMinute,
    Window = TimeSpan.FromMinutes(1)
}));

// HTTP layer + Swagger (Swashbuckle.AspNetCore). The filter checks the CSRF token on every POST, PUT and DELETE,
// also on routes added later. It is part of "WithViews"; this API has no views. ASP.NET Core's own messages (validation,
// "Not Found") follow the language of the request, like the API's (Localization).
builder.Services.AddControllersWithViews(options => options.Filters.Add(new AutoValidateAntiforgeryTokenAttribute()))
    .AddDutchFrameworkMessages();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

// Apply pending EF Core migrations on startup, so the database and tables exist. On by default;
// the tests switch it off (Database:MigrateOnStartup = false): the migrations are written for
// SQL Server, and the tests create their own SQLite database instead.
if (app.Configuration.GetValue("Database:MigrateOnStartup", defaultValue: true))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<PortfolioDbContext>();
    db.Database.Migrate();
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    // Swagger UI gets a CSRF token before every write, like the React app does.
    app.UseSwaggerUI(ui => ui.UseRequestInterceptor($$"""
        function (request) {
            if (!['POST', 'PUT', 'DELETE'].includes(request.method)) return request;
            return fetch('/api/security/csrf')
                .then(function (response) { return response.json(); })
                .then(function (csrf) { request.headers['{{Csrf.HeaderName}}'] = csrf.token; return request; });
        }
        """));
}

app.UseHttpsRedirection();

// English or Dutch messages, from the Accept-Language the React app sends.
app.UseLanguage();

// Order matters: first find out who is calling (cookie), then check what they may do.
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
