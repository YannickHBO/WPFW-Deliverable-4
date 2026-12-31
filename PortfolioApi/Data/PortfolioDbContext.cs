using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using PortfolioApi.Activities;
using PortfolioApi.Auth;
using PortfolioApi.Models;
using PortfolioApi.Quiz;

namespace PortfolioApi.Data;

/// <summary>
/// One database for the portfolio content and the user accounts. IdentityDbContext adds the
/// AspNetUsers, AspNetRoles, AspNetUserRoles (and a few more) tables next to our own.
/// </summary>
public class PortfolioDbContext(DbContextOptions<PortfolioDbContext> options) : IdentityDbContext<User>(options), IDataProtectionKeyContext
{
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<BlogPost> BlogPosts => Set<BlogPost>();
    public DbSet<BlogPostImage> BlogPostImages => Set<BlogPostImage>();
    public DbSet<ProjectImage> ProjectImages => Set<ProjectImage>();
    public DbSet<QuizScore> QuizScores => Set<QuizScore>();
    public DbSet<Activity> Activities => Set<Activity>();
    public DbSet<ActivityStream> ActivityStreams => Set<ActivityStream>();
    public DbSet<ActivityLap> ActivityLaps => Set<ActivityLap>();
    public DbSet<BestEffort> BestEfforts => Set<BestEffort>();
    public DbSet<TrainingPlan> TrainingPlans => Set<TrainingPlan>();
    public DbSet<PlanDay> PlanDays => Set<PlanDay>();
    public DbSet<HeartRatePeriod> HeartRatePeriods => Set<HeartRatePeriod>();
    public DbSet<TrainingEvent> TrainingEvents => Set<TrainingEvent>();
    public DbSet<Photo> Photos => Set<Photo>();

    /// <summary>The keys that encrypt the cookies (see Program.cs).</summary>
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Configures the Identity tables (keys, indexes). Must run first, or EF Core
        // throws because IdentityUserLogin and friends have no primary key.
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Project>(project =>
        {
            project.Property(p => p.Title).HasMaxLength(100).IsRequired();
            project.Property(p => p.Description).HasMaxLength(2000).IsRequired();
            project.Property(p => p.TitleNl).HasMaxLength(100);
            project.Property(p => p.DescriptionNl).HasMaxLength(2000);
            project.Property(p => p.Category).HasMaxLength(50).IsRequired();
            project.Property(p => p.GitHubUrl).HasMaxLength(300);
            project.Property(p => p.TryItUrl).HasMaxLength(300);

            // One project has many screenshots; deleting a project deletes its screenshots.
            project.HasMany(p => p.Images)
                .WithOne(i => i.Project)
                .HasForeignKey(i => i.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);

            // Numbered in the order they were added. A project's date is the month the idea first took shape
            // (day 1); the frontend shows it as "month year".
            project.HasData(
                new Project { Id = 1, Title = "Movie Database", Category = "Web development", Date = new DateOnly(2023, 6, 1),
                    Description = "A movie database I built for a family member to keep track of their film collection: browse, search and add movies in one place instead of scattered lists.",
                    TitleNl = "Filmdatabase",
                    DescriptionNl = "Een filmdatabase die ik voor een familielid heb gebouwd, zodat de hele filmcollectie op één plek staat: films bekijken, zoeken en toevoegen, in plaats van losse lijstjes.",
                    Tags = ["JavaScript", "HTML & CSS", "SQL"] },
                new Project { Id = 2, Title = "Stichting Accessibility Website", Category = "Accessibility", Date = new DateOnly(2024, 12, 1),
                    Description = "A website for Stichting Accessibility, designed and tested against WCAG so it works for people who use a screen reader, can't use a mouse or have low vision.",
                    TitleNl = "Website Stichting Accessibility",
                    DescriptionNl = "Een website voor Stichting Accessibility, ontworpen en getest volgens WCAG, zodat hij werkt voor mensen die een schermlezer gebruiken, geen muis kunnen gebruiken of slecht zien.",
                    Tags = ["WCAG", "HTML & CSS", "JavaScript"] },
                new Project { Id = 3, Title = "Package Poisoning Deepdive", Category = "Cybersecurity", Date = new DateOnly(2026, 6, 1),
                    Description = "An investigation into package poisoning and the Shai-Hulud worms that have been hitting the developer community since late 2025. \n\nShai-Hulud spreads through npm: an infected package runs code on install, steals developer credentials such as npm and GitHub tokens, and uses them to publish poisoned versions of other packages its victim maintains. I looked at how these attacks spread, how to detect them, and how to defend against them: lockfiles and pinned versions, disabling install scripts, waiting before adopting brand-new releases, and scoped, short-lived publishing tokens.",
                    TitleNl = "Deepdive in package poisoning",
                    DescriptionNl = "Een onderzoek naar package poisoning en de Shai-Hulud-wormen die de ontwikkelaarswereld sinds eind 2025 teisteren.\n\nShai-Hulud verspreidt zich via npm: een besmet pakket voert bij de installatie code uit, steelt inloggegevens van ontwikkelaars zoals npm- en GitHub-tokens, en publiceert daarmee vergiftigde versies van andere pakketten die het slachtoffer beheert. Ik heb onderzocht hoe deze aanvallen zich verspreiden, hoe je ze ontdekt en hoe je je ertegen verdedigt: lockfiles en vastgezette versies, installatiescripts uitzetten, wachten voordat je gloednieuwe releases gebruikt, en publicatietokens met beperkte rechten die snel verlopen.",
                    Tags = ["Supply chain", "npm", "Cybersecurity"] },
                new Project { Id = 4, Title = "Local AI Assistant", Category = "Cybersecurity", Date = new DateOnly(2026, 9, 19),
                    Description = "A large language model running entirely on my own hardware instead of in the cloud. \n\nPrompts and documents never leave the machine, so there is no third party that can store, read or train on them, no API keys that can leak, and no data crossing the internet. It also works offline and keeps me in control of which model runs and when it gets updated, which makes it suitable for sensitive or confidential data.",
                    TitleNl = "Lokale AI-assistent",
                    DescriptionNl = "Een groot taalmodel dat volledig op mijn eigen hardware draait in plaats van in de cloud.\n\nPrompts en documenten verlaten de computer nooit. Er is dus geen derde partij die ze kan opslaan, lezen of er een model mee kan trainen, er zijn geen API-sleutels die kunnen uitlekken en er gaan geen gegevens over het internet. Het werkt ook offline en ik bepaal zelf welk model draait en wanneer het wordt bijgewerkt. Daardoor is het geschikt voor gevoelige of vertrouwelijke gegevens.",
                    Tags = ["Local LLM", "Cybersecurity", "Self-hosting"] },
                new Project { Id = 5, Title = "Kubernetes Cluster", Category = "DevOps", Date = new DateOnly(2026, 10, 1),
                    InProgress = true,
                    Description = "Setting up my own Kubernetes cluster: learning how to deploy containerised applications, scale them, and keep them running reliably and securely.\n\nThe project is on hold for now: running a cluster costs more than my budget allows at the moment.",
                    TitleNl = "Kubernetes-cluster",
                    DescriptionNl = "Mijn eigen Kubernetes-cluster opzetten: leren hoe je applicaties in containers uitrolt, opschaalt en betrouwbaar en veilig laat draaien.\n\nHet project ligt voorlopig stil: een cluster laten draaien kost op dit moment meer dan mijn budget toelaat.",
                    Tags = ["Kubernetes", "Docker", "DevOps"] },
                new Project { Id = 6, Title = "This Website", Category = "Web development", Date = new DateOnly(2026, 9, 7), InProgress = true,
                    Description = "You're looking at it: a portfolio and blog that I built from the database up, without a template.\n\nThe frontend is made with React and has a typewriter look, photo galleries and an accessibility bar that can read pages aloud. Behind it is my own ASP.NET Core Web API, which stores the projects and blog posts in SQL Server via EF Core. Accounts have roles, so only an editor or admin can change the content.\n\nEverything runs in Docker containers on Azure. Every change is tested first, and goes online automatically when the tests pass.",
                    TitleNl = "Deze website",
                    DescriptionNl = "Je kijkt ernaar: een portfolio en blog die ik vanaf de database zelf heb gebouwd, zonder template.\n\nDe frontend is gemaakt met React en heeft een typemachinelook, fotogalerijen en een toegankelijkheidsbalk die pagina's kan voorlezen. Daarachter zit mijn eigen ASP.NET Core Web API, die de projecten en blogposts via EF Core in SQL Server opslaat. Accounts hebben rollen, dus alleen een editor of admin kan de inhoud wijzigen.\n\nAlles draait in Docker-containers op Azure. Elke wijziging wordt eerst getest en gaat automatisch online als de tests slagen.",
                    GitHubUrl = "https://github.com/YannickHBO/WPFW-Deliverable-4",
                    Tags = ["React", "ASP.NET Core", "Azure"] },
                // Private repository, so no GitHubUrl.
                new Project { Id = 7, Title = "UI Overhaul (GW2 addon)", Category = "Game modding", Date = new DateOnly(2026, 11, 11), InProgress = true,
                    Description = "An addon for Guild Wars 2 that lets players rearrange the game's busy interface: move, resize or hide parts of it, and see what matters in a fight at a glance.\n\nGuild Wars 2 is an older game and, unlike its competitors, has very few options to customize its interface. Some PvE addons solve this by editing the game's memory. Mine is made for competitive modes, so it leaves the memory alone: it only uses what the game already draws on the player's own screen, and changes how it is drawn. The one exception is the fight overview, which gets its numbers from the addon ArcDPS.\n\nWhat it does:\n- Skill bar: move and resize each part on its own, with a layout per profession.\n- Boons and conditions: your own icons, wherever you want them, with a warning when one you need is missing in combat.\n- Squad panel: a compact view of your party's health, boons and conditions.\n- Fight overview: your squad's kills, deaths and downs per fight.\n- Markers: resize and recolour the icons above players, commanders and targets.\n- Layouts: switch between them with a keybind, or share one with a code.\n\nHow it works: the addon hooks into the game's DirectX 11 draw calls. It recognizes icons by their pixels and reads text with Windows OCR, and then moves, hides or replaces what the game draws.\n\nThe hardest part is finding solid logic for elements that depend on a condition. Reading a value from memory and replacing it would be much easier. To give one commander's tag its own picture, for example, the addon has to work out whose tag it is. It reads the names on screen and picks the one that stays right under the tag for a quarter of a second, while other players' names drift past.",
                    DescriptionNl = "Een addon voor Guild Wars 2 waarmee spelers de drukke interface van de game kunnen herindelen: onderdelen verplaatsen, vergroten of verbergen, en in een gevecht in één oogopslag zien wat ertoe doet.\n\nGuild Wars 2 is een oudere game en heeft, anders dan zijn concurrenten, weinig opties om de interface aan te passen. Sommige PvE-addons lossen dat op door het geheugen van de game te bewerken. De mijne is gemaakt voor competitieve modi en laat het geheugen daarom met rust: hij gebruikt alleen wat de game al op het scherm van de speler tekent, en verandert hoe dat getekend wordt. De enige uitzondering is het gevechtsoverzicht, dat zijn cijfers uit de addon ArcDPS haalt.\n\nWat hij doet:\n- Skill bar: elk onderdeel apart verplaatsen en vergroten, met een indeling per profession.\n- Boons en conditions: je eigen iconen, waar je ze maar wilt, met een waarschuwing als er in een gevecht een ontbreekt die je nodig hebt.\n- Squadpaneel: een compact overzicht van de health, boons en conditions van je party.\n- Gevechtsoverzicht: de kills, deaths en downs van je squad per gevecht.\n- Markers: de iconen boven spelers, commanders en targets vergroten en een andere kleur geven.\n- Indelingen: wissel ertussen met een sneltoets, of deel er een met een code.\n\nHoe het werkt: de addon haakt in op de DirectX 11-draw-calls van de game. Hij herkent iconen aan hun pixels en leest tekst met Windows OCR, en verplaatst, verbergt of vervangt daarna wat de game tekent.\n\nHet moeilijkste is solide logica vinden voor onderdelen die van een voorwaarde afhangen. Een waarde uit het geheugen lezen en vervangen zou veel makkelijker zijn. Om de tag van één commander een eigen afbeelding te geven, moet de addon bijvoorbeeld uitzoeken van wie die tag is. Hij leest de namen op het scherm en kiest de naam die een kwart seconde recht onder de tag blijft staan, terwijl de namen van andere spelers voorbijschuiven.",
                    Tags = ["C++", "DirectX 11", "ImGui"] },
                new Project { Id = 8, Title = "Geography Quiz", Category = "Web development", Date = new DateOnly(2026, 7, 1),
                    Description = "A simple geography quiz with three maps: the US states, Europe and Africa, each with its own top 10.\n\nI enjoy geography a lot, but most sites with these quizzes are plastered with ads or just not very user-friendly, so I made my own: with accessibility features and without ads.",
                    TitleNl = "Topografiequiz",
                    DescriptionNl = "Een simpele topografiequiz met drie kaarten: de Amerikaanse staten, Europa en Afrika, elk met een eigen top 10.\n\nIk vind aardrijkskunde erg leuk, maar de meeste sites met dit soort quizzen hangen vol advertenties of zijn gewoon niet erg gebruiksvriendelijk. Dus heb ik er zelf een gemaakt: met toegankelijkheidsfuncties en zonder advertenties.",
                    GitHubUrl = "https://github.com/YannickHBO/WPFW-Deliverable-4",
                    TryItUrl = "/play/us-states",
                    Tags = ["React", "SVG", "ASP.NET Core"] },
                // Private repository, so no GitHubUrl. "/try/hanepoten" is no page: the client turns it into a
                // button that shows the whole site in this font (client/src/handwriting.js).
                new Project { Id = 9, Title = "Hanepoten", Category = "Typography", Date = new DateOnly(2026, 12, 24),
                    Description = "A font made from my own handwriting. Hanepoten is Dutch for scrawly handwriting.\n\nI wrote every character on a printed template and took a photo of it. A Python program I wrote does the rest: it straightens the photo, finds the ink in every box and traces it into the outlines of a font.\n\nIn real handwriting no two letters are exactly the same, so I wrote every lowercase letter three times and the font switches between those versions as you type. Press \"try it\" to read this whole site in my handwriting.",
                    DescriptionNl = "Een lettertype gemaakt van mijn eigen handschrift. De naam komt van hanenpoten: een slordig, kriebelig handschrift.\n\nIk heb elk teken op een geprint sjabloon geschreven en er een foto van gemaakt. Een Python-programma dat ik heb geschreven doet de rest: het trekt de foto recht, vindt de inkt in elk vakje en zet die om in de contouren van een lettertype.\n\nIn een echt handschrift zijn geen twee letters precies hetzelfde. Daarom heb ik elke kleine letter drie keer geschreven, en wisselt het lettertype tijdens het typen tussen die versies. Druk op \"probeer het\" om deze hele site in mijn handschrift te lezen.",
                    TryItUrl = "/try/hanepoten",
                    Tags = ["Python", "Image processing", "OpenType"] },
                // "/try/training" goes to the running page (/running), which links to the demo (client/src/App.jsx).
                new Project { Id = 10, Title = "Running Analysis", Category = "Web development", Date = new DateOnly(2025, 12, 1),
                    InProgress = true,
                    Description = "My own analysis of the runs from my Garmin watch, built into this site.\n\nI upload the files from the watch, and the site draws the route, pace and heart rate, splits and personal records. A privacy zone around my home cuts the start and end off every route before anything is stored.\n\nOn a training calendar I drag every run onto a day of my marathon plan. The site grades each session on heart rate (on target, partly or off target) and says why. A finished plan gets a score from the distance I ran and how well the sessions went.\n\nPress \"try it\" to see how my running developed: my fitness and my pace at the same heart rate, worked out from all my runs. From there, a demo with a made-up plan and made-up runs lets you drag runs onto days, open a day and upload sample files. Nothing is saved.",
                    TitleNl = "Hardloopanalyse",
                    DescriptionNl = "Mijn eigen analyse van de loopjes van mijn Garmin-horloge, ingebouwd in deze site.\n\nIk upload de bestanden van het horloge, en de site tekent de route, het tempo en de hartslag, de splits en persoonlijke records. Een privacyzone rond mijn huis knipt het begin en het eind van elke route af voordat er iets wordt opgeslagen.\n\nOp een trainingskalender sleep ik elk loopje naar een dag van mijn marathonschema. De site beoordeelt elke training op hartslag (op schema, deels of niet op schema) en legt uit waarom. Een afgerond schema krijgt een score op basis van de afstand die ik heb gelopen en hoe goed de trainingen gingen.\n\nDruk op \"probeer het\" om te zien hoe mijn hardlopen zich ontwikkelde: mijn fitheid en mijn tempo bij dezelfde hartslag, berekend uit al mijn loopjes. Van daaruit kun je in een demo met een verzonnen schema en verzonnen loopjes loopjes naar dagen slepen, een dag openen en voorbeeldbestanden uploaden. Er wordt niets opgeslagen.",
                    GitHubUrl = "https://github.com/YannickHBO/WPFW-Deliverable-4",
                    TryItUrl = "/try/training",
                    Tags = ["React", "ASP.NET Core", "SVG"] },
                new Project { Id = 11, Title = "Inside a Language Model", Category = "Web development", Date = new DateOnly(2026, 12, 31),
                    Description = "An interactive look inside a language model, to go with my blog post on mechanistic interpretability.\n\nOne sentence goes through a small transformer step by step: tokens, embeddings, layers with attention, and the probabilities for the next token. In the last step you swap a feature, as researchers did with a real model, and watch the answer change.\n\nThe model is drawn, not trained: its numbers are made up, but the experiments it repeats are real.",
                    TitleNl = "In een taalmodel",
                    DescriptionNl = "Een interactieve blik in een taalmodel, bij mijn blogpost over mechanistische interpreteerbaarheid.\n\nEén zin gaat stap voor stap door een kleine transformer: tokens, embeddings, lagen met attention en de kansen voor het volgende token. In de laatste stap wissel je een feature, zoals onderzoekers deden bij een echt model, en zie je het antwoord veranderen.\n\nHet model is getekend, niet getraind: de getallen zijn verzonnen, maar de experimenten die het herhaalt zijn echt.",
                    GitHubUrl = "https://github.com/YannickHBO/WPFW-Deliverable-4",
                    TryItUrl = "/explained",
                    Tags = ["React", "SVG", "Interpretability"] });
        });

        modelBuilder.Entity<BlogPost>(post =>
        {
            post.Property(b => b.Title).HasMaxLength(150).IsRequired();
            post.Property(b => b.Content).IsRequired();
            post.Property(b => b.TitleNl).HasMaxLength(150);

            // A commit can be a blog post only once. Unique index on the SHA; SQL Server only applies it
            // to rows that have one (filter "CommitSha IS NOT NULL"), so hand-written posts don't clash.
            post.Property(b => b.CommitSha).HasMaxLength(40).IsFixedLength();
            post.HasIndex(b => b.CommitSha).IsUnique();

            // One post has many images; deleting a post deletes its images.
            post.HasMany(b => b.Images)
                .WithOne(i => i.BlogPost)
                .HasForeignKey(i => i.BlogPostId)
                .OnDelete(DeleteBehavior.Cascade);

            // Seed blog posts: life updates, plus the first ten commits of this site as a souvenir of how
            // it started. Later commits are not posts: the home page shows my GitHub activity instead.
            post.HasData(
                new BlogPost { Id = 1, Title = "Climbing Mount Fuji", PublishedDate = new DateTime(2026, 5, 24, 21, 0, 0),
                    Content = "Climbed Mount Fuji via the Sengen trail, before the official climbing season had started. The upper mountain was still covered in snow, which made the going slow: the whole journey took 15 hours, with 42 kilometres and roughly 3,000 metres of ascent and descent.",
                    TitleNl = "Mount Fuji beklommen",
                    ContentNl = "Mount Fuji beklommen via het Sengen-pad, voordat het officiële klimseizoen was begonnen. Het bovenste deel van de berg lag nog onder de sneeuw, waardoor het traag ging: de hele tocht duurde 15 uur, met 42 kilometer en zo'n 3.000 meter stijgen en dalen." },
                new BlogPost { Id = 2, Title = "Blog Post 2", CommitSha = "0528197412911dc969f23a635a02faa0688c9543",
                    PublishedDate = new DateTime(2026, 9, 14, 11, 28, 13),
                    Content = "Add initial todo list to README" },
                new BlogPost { Id = 3, Title = "Blog Post 3", CommitSha = "2252cf0cf4cfb70015a8c0563ef9fc14a19f1324",
                    PublishedDate = new DateTime(2026, 9, 14, 12, 53, 58),
                    Content = "v0.1" },
                new BlogPost { Id = 4, Title = "Blog Post 4", CommitSha = "0789362de27e7d9daeb05bef96225a557d2cf28d",
                    PublishedDate = new DateTime(2026, 9, 14, 13, 5, 9),
                    Content = "v.2 changed formatting to allow github pages functionality" },
                new BlogPost { Id = 5, Title = "Blog Post 5", CommitSha = "1ac0ecc6ecd5234d5c4f33be36e4d56d65ff2503",
                    PublishedDate = new DateTime(2026, 9, 14, 13, 50, 10),
                    Content = "v0.3 aria accessibility support, branding design updates, gradient more aggressive." },
                new BlogPost { Id = 6, Title = "Blog Post 6", CommitSha = "25d26afc58e3829ed0fed6fa6f4c82f4fbe93863",
                    PublishedDate = new DateTime(2026, 9, 14, 14, 3, 29),
                    Content = "v.4 added seemless scrolling functionality that loops through the pages with a small fade effect." },
                new BlogPost { Id = 7, Title = "Blog Post 7", CommitSha = "075f6d718512d82f0908b7fcdc02fbea9bdb015b",
                    PublishedDate = new DateTime(2026, 9, 14, 14, 45, 2),
                    Content = "v.5 scrolling feature cue is not quite working yet, will give it another look over later." },
                new BlogPost { Id = 8, Title = "Blog Post 8", CommitSha = "4d65502938333037cc390c27d2bff8d2bff26939",
                    PublishedDate = new DateTime(2026, 9, 28, 13, 46, 9),
                    Content = "scroll functionality has been rewritten, scrolling cue added based on arthurs advice. minimal page length removed to reduce unnecessary scrolling. Profile picture placeholder updated and adjusted to be more ipad userfriendly. Aria labels added to scrolling cues and project data moved from being hardcoded in html to project.json" },
                new BlogPost { Id = 9, Title = "Blog Post 9", CommitSha = "8c372aef993dd5dc1bd6061d7b9f707624666886",
                    PublishedDate = new DateTime(2026, 9, 28, 13, 51, 7),
                    Content = "added search bar so users can filter through projects" },
                new BlogPost { Id = 10, Title = "Blog Post 10", CommitSha = "4f61638604efc42d9eaff879dd7fc1abdf346e09",
                    PublishedDate = new DateTime(2026, 9, 28, 14, 51, 56),
                    Content = "contact form added with a bunch of validation and user feedback. Weather api implemented and coupled to new dark mode feature. (weather code >3: darkmode on by default)." },
                new BlogPost { Id = 11, Title = "Blog Post 11", CommitSha = "fe3a821302921ab374c16b3dacff556cbcd232ca",
                    PublishedDate = new DateTime(2026, 9, 28, 15, 17, 49),
                    Content = "Added extra elements to dark mode: logo with inverted colors, higher contrast labels. Also reduced the width of the hamburgermenu when expanded by replacing light and dark text with sun and moon icons, also removed redundant auto:mode text since it will be very visually apparent already what mode is currently running." },
                new BlogPost { Id = 12, Title = "The Hague Marathon", PublishedDate = new DateTime(2026, 11, 1, 18, 0, 0),
                    Content = "No commit this time, but definitely a milestone worth logging: today I ran the very first edition of The Hague Marathon. 42.195 kilometres, finished in 3:35:59.",
                    TitleNl = "The Hague Marathon",
                    ContentNl = "Deze keer geen commit, maar zeker een mijlpaal om vast te leggen: vandaag liep ik de allereerste editie van The Hague Marathon. 42,195 kilometer, binnen in 3:35:59." },
                new BlogPost { Id = 13, Title = "Why my commits left the blog", PublishedDate = new DateTime(2026, 12, 13, 12, 45, 0),
                    Content = "Until now, every commit on this site became a blog post by itself. That was fun for the first ten, but after a few weeks the real updates were buried under commit messages. So I moved them: the home page now shows my GitHub activity of the last four weeks, counted per day and including the work in private repositories. The first commits, up to the marathon, stay here as a reminder of how this site started. From now on, this blog is for life updates.",
                    TitleNl = "Waarom mijn commits van de blog zijn verdwenen",
                    ContentNl = "Tot nu toe werd elke commit op deze site vanzelf een blogpost. Dat was leuk voor de eerste tien, maar na een paar weken raakten de echte updates ondergesneeuwd door commitberichten. Dus heb ik ze verplaatst: de homepage toont nu mijn GitHub-activiteit van de afgelopen vier weken, geteld per dag en inclusief het werk in privérepository's. De eerste commits, tot aan de marathon, blijven hier staan als herinnering aan hoe deze site begon. Vanaf nu is deze blog voor updates uit mijn leven." });
        });

        modelBuilder.Entity<BlogPostImage>(image =>
        {
            image.Property(i => i.Url).HasMaxLength(300).IsRequired();
            image.Property(i => i.Alt).HasMaxLength(300).IsRequired();

            // Image files live in client/public/images/blog/. SortOrder = position in the post's gallery.
            image.HasData(
                // Post 1: Climbing Mount Fuji.
                new BlogPostImage { Id = 1, BlogPostId = 1, SortOrder = 0,
                    Url = "/images/blog/fuji-2026-01-sengen-torii.jpg",
                    Alt = "Moss-covered stone torii gate in a green forest at the start of the Sengen trail, with stone guardian statues on both sides and stone steps leading up the path." },
                new BlogPostImage { Id = 2, BlogPostId = 1, SortOrder = 1,
                    Url = "/images/blog/fuji-2026-02-winter-closure.jpg",
                    Alt = "Yellow barrier boards across the trail with signs in Japanese and English: 'Do not entry! Winter closure: no entry beyond this point from 11 September.'" },
                new BlogPostImage { Id = 3, BlogPostId = 1, SortOrder = 2,
                    Url = "/images/blog/fuji-2026-03-snowy-ascent.jpg",
                    Alt = "Looking up a steep slope of black volcanic rock and red gravel towards the snow-covered top of Mount Fuji under a blue sky, with a red torii gate on the ridge." },
                new BlogPostImage { Id = 4, BlogPostId = 1, SortOrder = 3,
                    Url = "/images/blog/fuji-2026-04-elevation-profile.jpg",
                    Alt = "Garmin watch showing the elevation profile of the route, peaking at 3,703 m, with the part already climbed in green and the rest in blue, over 38.86 km." },
                new BlogPostImage { Id = 5, BlogPostId = 1, SortOrder = 4,
                    Url = "/images/blog/fuji-2026-05-damaged-hut.jpg",
                    Alt = "A mountain hut walkway half buried in snow, with broken wooden beams and panels hanging over the railing in the fog." },
                new BlogPostImage { Id = 6, BlogPostId = 1, SortOrder = 5,
                    Url = "/images/blog/fuji-2026-06-summit-torii.jpg",
                    Alt = "A snow-covered path between dark volcanic rocks leading up to a wooden torii gate and a stone guardian lion near the summit, under a blue sky." },
                new BlogPostImage { Id = 7, BlogPostId = 1, SortOrder = 6,
                    Url = "/images/blog/fuji-2026-07-crater.jpg",
                    Alt = "View across the summit crater of Mount Fuji: steep black and rust-red crater walls with patches of snow, and weathered wooden posts in the red gravel in front." },
                new BlogPostImage { Id = 8, BlogPostId = 1, SortOrder = 7,
                    Url = "/images/blog/fuji-2026-08-crater-fog.jpg",
                    Alt = "The snow-covered summit crater with fog drifting through it, and an information sign about Mount Fuji as a volcano in the foreground." },
                new BlogPostImage { Id = 9, BlogPostId = 1, SortOrder = 8,
                    Url = "/images/blog/fuji-2026-09-watch-stats.jpg",
                    Alt = "Garmin watch at the end of the hike showing 42.48 km, 3,043 m of ascent and a time of 15:00 hours." },

                // Post 12: The Hague Marathon.
                new BlogPostImage { Id = 10, BlogPostId = 12, SortOrder = 0,
                    Url = "/images/blog/the-hague-marathon-2026.jpg",
                    Alt = "Black-and-white photo of me running The Hague Marathon with bib number 9396, smiling and waving at the camera." },
                new BlogPostImage { Id = 11, BlogPostId = 12, SortOrder = 1,
                    Url = "/images/blog/the-hague-marathon-2026-strava.jpg",
                    Alt = "Strava screenshot of The Hague Marathon on November 1, 2026: a route map through The Hague and along the coast with personal-record badges, and the stats 42.44 km, average pace 5:05 per km, moving time 3:36:05, 59 m elevation gain, 3,012 calories and average heart rate 159 bpm." });
        });

        // Image files live in client/public/images/projects/. SortOrder = position in the project's gallery.
        modelBuilder.Entity<ProjectImage>(image =>
        {
            image.Property(i => i.Url).HasMaxLength(300).IsRequired();
            image.Property(i => i.Alt).HasMaxLength(300).IsRequired();
        });

        // The leaderboards of the geography quiz, one per map (see Quiz/QuizRules.cs).
        modelBuilder.Entity<QuizScore>(score =>
        {
            score.Property(s => s.Region).HasMaxLength(QuizRules.RegionMaxLength).IsRequired();
            score.Property(s => s.Nickname).HasMaxLength(20).IsRequired();
            score.HasIndex(s => s.Region);
        });

        // My Garmin activities (see Activities/). Deleting an activity deletes its stream, laps and best efforts.
        modelBuilder.Entity<Activity>(activity =>
        {
            activity.Property(a => a.Sport).HasMaxLength(40).IsRequired();
            activity.Property(a => a.SubSport).HasMaxLength(40);
            activity.Property(a => a.Title).HasMaxLength(ActivityRules.MaxTitleLength);
            activity.Property(a => a.Purpose).HasMaxLength(RunTypes.MaxCodeLength).IsUnicode(false);
            activity.Property(a => a.FileHash).HasMaxLength(64).IsFixedLength().IsUnicode(false).IsRequired();
            activity.HasIndex(a => a.FileHash).IsUnique(); // The same file can't be stored twice.
            activity.HasIndex(a => a.StartTime);

            activity.HasOne(a => a.Stream)
                .WithOne()
                .HasForeignKey<ActivityStream>(s => s.ActivityId)
                .OnDelete(DeleteBehavior.Cascade);
            activity.HasMany(a => a.Laps)
                .WithOne()
                .HasForeignKey(l => l.ActivityId)
                .OnDelete(DeleteBehavior.Cascade);
            activity.HasMany(a => a.BestEfforts)
                .WithOne()
                .HasForeignKey(b => b.ActivityId)
                .OnDelete(DeleteBehavior.Cascade);
            // Deleting a plan keeps its runs: they only lose their day.
            activity.HasOne(a => a.PlanDay)
                .WithMany()
                .HasForeignKey(a => a.PlanDayId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<ActivityStream>().HasKey(s => s.ActivityId);
        modelBuilder.Entity<ActivityLap>().HasIndex(l => new { l.ActivityId, l.Index }).IsUnique();
        modelBuilder.Entity<BestEffort>().HasIndex(b => new { b.DistanceM, b.Seconds }); // The records page: fastest per distance.

        // My training plans. Deleting a plan deletes its days; a plan has one day per date at most.
        modelBuilder.Entity<TrainingPlan>(plan =>
        {
            plan.Property(p => p.Name).HasMaxLength(TrainingPlanRules.MaxNameLength).IsRequired();
            plan.HasMany(p => p.Days)
                .WithOne()
                .HasForeignKey(d => d.TrainingPlanId)
                .OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<PlanDay>(day =>
        {
            day.Property(d => d.RunType).HasMaxLength(RunTypes.MaxCodeLength).IsUnicode(false).IsRequired();
            day.Property(d => d.Session).HasMaxLength(TrainingPlanRules.MaxSessionLength);
            day.Property(d => d.Block).HasMaxLength(TrainingPlanRules.MaxBlockLength);
            day.Property(d => d.Note).HasMaxLength(TrainingPlanRules.MaxNoteLength);
            day.HasIndex(d => new { d.TrainingPlanId, d.DayIndex }).IsUnique();
        });

        // My heart rate from a date on: one period per date.
        modelBuilder.Entity<HeartRatePeriod>().HasIndex(p => p.From).IsUnique();

        modelBuilder.Entity<TrainingEvent>(trainingEvent =>
        {
            trainingEvent.Property(e => e.Kind).HasMaxLength(TrainingEventRules.MaxKindLength);
            trainingEvent.Property(e => e.InjuryType).HasMaxLength(TrainingEventRules.MaxInjuryTypeLength);
            trainingEvent.Property(e => e.Note).HasMaxLength(TrainingEventRules.MaxNoteLength);
            trainingEvent.HasIndex(e => e.From);
        });

        // The three roles exist as soon as the migrations have run. Fixed Ids and ConcurrencyStamps,
        // so EF Core doesn't see a "changed" role (and generate a new migration) on every build.
        // NormalizedName is what Identity searches on: the name in upper case.
        modelBuilder.Entity<IdentityRole>().HasData(
            new IdentityRole { Id = "975b0980-845d-4446-a2a5-d469c7a2fa56", Name = RoleNames.Guest, NormalizedName = "GAST",
                ConcurrencyStamp = "9a21748b-a47b-4237-a41f-db07158cae80" },
            new IdentityRole { Id = "2b970617-8546-4694-bd21-26d048053955", Name = RoleNames.Editor, NormalizedName = "EDITOR",
                ConcurrencyStamp = "d5e5b54b-81a2-4883-91de-a50ba69af3f3" },
            new IdentityRole { Id = "745696a0-ceda-4917-964e-0e8900264764", Name = RoleNames.Admin, NormalizedName = "ADMIN",
                ConcurrencyStamp = "b156bbb8-a3db-43de-ab0c-1720572acdd4" });
    }
}
