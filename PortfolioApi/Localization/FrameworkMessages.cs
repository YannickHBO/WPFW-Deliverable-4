using System.ComponentModel.DataAnnotations;
using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.ModelBinding.Metadata;
using Microsoft.Extensions.Localization;

namespace PortfolioApi.Localization;

/// <summary>
/// The messages ASP.NET Core writes itself, in Dutch for a Dutch request: the validation attributes ([Required],
/// [StringLength], ...), model binding ("The value 'x' is not valid") and the titles of its problem answers ("Not
/// Found"). The API's own messages pick their language where they are written (Language.Pick). In English everything
/// stays as ASP.NET Core writes it.
/// </summary>
public static class FrameworkMessages
{
    // The default messages of the validation attributes, word for word, with their Dutch version. In Dutch without the
    // field's name: the React app shows the message next to the field, and the name is the C# one ("Title").
    private const string Required = "The {0} field is required.";
    private const string StringLength = "The field {0} must be a string with a maximum length of {1}.";
    private const string StringLengthRange = "The field {0} must be a string with a minimum length of {2} and a maximum length of {1}.";
    private const string MaxLength = "The field {0} must be a string or array type with a maximum length of '{1}'.";
    private const string MinLength = "The field {0} must be a string or array type with a minimum length of '{1}'.";
    private const string Range = "The field {0} must be between {1} and {2}.";
    private const string Email = "The {0} field is not a valid e-mail address.";
    private const string Url = "The {0} field is not a valid fully-qualified http, https, or ftp URL.";
    private const string Regex = "The field {0} must match the regular expression '{1}'.";

    private static readonly Dictionary<string, string> Dutch = new()
    {
        [Required] = "Dit veld is verplicht.",
        [StringLength] = "Hoogstens {1} tekens.",
        [StringLengthRange] = "Tussen {2} en {1} tekens.",
        [MaxLength] = "Te lang: hoogstens {1}.",
        [MinLength] = "Te kort: minstens {1}.",
        [Range] = "Een waarde van {1} tot en met {2}.",
        [Email] = "Dit is geen geldig e-mailadres.",
        [Url] = "Dit is geen geldig webadres (http of https).",
        [Regex] = "Dit heeft niet de juiste vorm.",
        // The API's own ErrorMessages on attributes (ContactDtos, QuizDtos).
        ["The name contains characters that are not allowed."] = "De naam bevat tekens die niet zijn toegestaan.",
        ["Enter a valid e-mail address."] = "Vul een geldig e-mailadres in.",
        ["Use exactly 3 letters (A to Z) or digits."] = "Gebruik precies 3 letters (A tot Z) of cijfers."
    };

    // The titles ASP.NET Core gives its problem answers (ApiBehaviorOptions.ClientErrorMapping, ValidationProblemDetails).
    private static readonly Dictionary<string, string> DutchTitles = new()
    {
        ["One or more validation errors occurred."] = "Niet alle velden zijn goed ingevuld.",
        ["Bad Request"] = "Ongeldig verzoek",
        ["Unauthorized"] = "Niet ingelogd",
        ["Forbidden"] = "Geen toegang",
        ["Not Found"] = "Niet gevonden",
        ["Method Not Allowed"] = "Methode niet toegestaan",
        ["Not Acceptable"] = "Niet aanvaardbaar",
        ["Conflict"] = "Conflict",
        ["Precondition Failed"] = "Voorwaarde niet vervuld",
        ["Unsupported Media Type"] = "Bestandstype niet ondersteund",
        ["Unprocessable Entity"] = "Niet te verwerken",
        ["An error occurred while processing your request."] = "Er ging iets mis bij het verwerken van je verzoek."
    };

    /// <summary>Registers the Dutch messages with MVC. Call on the MVC builder (AddControllersWithViews).</summary>
    public static IMvcBuilder AddDutchFrameworkMessages(this IMvcBuilder mvc)
    {
        // The attributes are only localized when they have an ErrorMessage of their own (DataAnnotationsModelValidator).
        mvc.Services.AddLocalization();
        mvc.AddDataAnnotationsLocalization(options =>
            options.DataAnnotationLocalizerProvider = (_, _) => ValidationLocalizer.Instance);

        mvc.Services.Configure<MvcOptions>(options =>
        {
            options.ModelMetadataDetailsProviders.Add(new DefaultErrorMessages());
            options.Filters.Add(new DutchProblemTitles());
            TranslateModelBinding(options);
        });
        return mvc;
    }

    /// <summary>The validation attribute's message in the language of the request.</summary>
    private static string Translate(string message) =>
        Language.IsDutch && Dutch.TryGetValue(message, out var dutch) ? dutch : message;

    /// <summary>
    /// Gives every validation attribute without a message of its own its default message as ErrorMessage, so that it
    /// goes through ValidationLocalizer. Runs after ASP.NET Core's own providers: it also catches the [Required] that
    /// non-nullable properties get implicitly.
    /// </summary>
    private sealed class DefaultErrorMessages : IValidationMetadataProvider
    {
        public void CreateValidationMetadata(ValidationMetadataProviderContext context)
        {
            foreach (var attribute in context.ValidationMetadata.ValidatorMetadata.OfType<ValidationAttribute>())
            {
                if (!string.IsNullOrEmpty(attribute.ErrorMessage) || attribute.ErrorMessageResourceType is not null) continue;
                var message = DefaultMessage(attribute);
                if (message is not null) attribute.ErrorMessage = message;
            }
        }

        private static string? DefaultMessage(ValidationAttribute attribute) => attribute switch
        {
            RequiredAttribute => Required,
            StringLengthAttribute { MinimumLength: > 0 } => StringLengthRange,
            StringLengthAttribute => StringLength,
            MaxLengthAttribute => MaxLength,
            MinLengthAttribute => MinLength,
            RangeAttribute { MinimumIsExclusive: false, MaximumIsExclusive: false } => Range,
            EmailAddressAttribute => Email,
            UrlAttribute => Url,
            RegularExpressionAttribute => Regex,
            _ => null // Another attribute keeps its own (English) message.
        };
    }

    /// <summary>The attributes' messages: the format in the language of the request, filled in like ASP.NET Core does.</summary>
    private sealed class ValidationLocalizer : IStringLocalizer
    {
        public static readonly ValidationLocalizer Instance = new();

        public LocalizedString this[string name] => new(name, Translate(name));

        public LocalizedString this[string name, params object[] arguments] =>
            new(name, string.Format(CultureInfo.CurrentCulture, Translate(name), arguments));

        public IEnumerable<LocalizedString> GetAllStrings(bool includeParentCultures) => [];
    }

    /// <summary>Model binding's messages (a number that isn't one, an empty body): Dutch, or ASP.NET Core's own.</summary>
    private static void TranslateModelBinding(MvcOptions options)
    {
        var messages = options.ModelBindingMessageProvider;
        var missingBindRequired = messages.MissingBindRequiredValueAccessor;
        var missingKeyOrValue = messages.MissingKeyOrValueAccessor;
        var missingBody = messages.MissingRequestBodyRequiredValueAccessor;
        var mustNotBeNull = messages.ValueMustNotBeNullAccessor;
        var attemptedInvalid = messages.AttemptedValueIsInvalidAccessor;
        var nonPropertyAttemptedInvalid = messages.NonPropertyAttemptedValueIsInvalidAccessor;
        var unknownInvalid = messages.UnknownValueIsInvalidAccessor;
        var nonPropertyUnknownInvalid = messages.NonPropertyUnknownValueIsInvalidAccessor;
        var valueInvalid = messages.ValueIsInvalidAccessor;
        var mustBeNumber = messages.ValueMustBeANumberAccessor;
        var nonPropertyMustBeNumber = messages.NonPropertyValueMustBeANumberAccessor;

        messages.SetMissingBindRequiredValueAccessor(name => Language.IsDutch ? "Deze waarde ontbreekt." : missingBindRequired(name));
        messages.SetMissingKeyOrValueAccessor(() => Language.IsDutch ? "Een waarde is verplicht." : missingKeyOrValue());
        messages.SetMissingRequestBodyRequiredValueAccessor(() => Language.IsDutch ? "Het verzoek is leeg." : missingBody());
        messages.SetValueMustNotBeNullAccessor(value => Language.IsDutch ? "Dit veld is verplicht." : mustNotBeNull(value));
        messages.SetAttemptedValueIsInvalidAccessor((value, name) =>
            Language.IsDutch ? $"De waarde '{value}' is niet geldig." : attemptedInvalid(value, name));
        messages.SetNonPropertyAttemptedValueIsInvalidAccessor(value =>
            Language.IsDutch ? $"De waarde '{value}' is niet geldig." : nonPropertyAttemptedInvalid(value));
        messages.SetUnknownValueIsInvalidAccessor(name => Language.IsDutch ? "Deze waarde is niet geldig." : unknownInvalid(name));
        messages.SetNonPropertyUnknownValueIsInvalidAccessor(() => Language.IsDutch ? "Deze waarde is niet geldig." : nonPropertyUnknownInvalid());
        messages.SetValueIsInvalidAccessor(value => Language.IsDutch ? $"De waarde '{value}' is niet geldig." : valueInvalid(value));
        messages.SetValueMustBeANumberAccessor(name => Language.IsDutch ? "Dit moet een getal zijn." : mustBeNumber(name));
        messages.SetNonPropertyValueMustBeANumberAccessor(() => Language.IsDutch ? "Dit moet een getal zijn." : nonPropertyMustBeNumber());
    }

    /// <summary>
    /// The titles ASP.NET Core puts on its problem answers, in Dutch. Runs after ClientErrorResultFilter (order -2000),
    /// which turns NotFound() and the like into a problem with a title.
    /// </summary>
    private sealed class DutchProblemTitles : IAlwaysRunResultFilter
    {
        public void OnResultExecuting(ResultExecutingContext context)
        {
            if (Language.IsDutch && context.Result is ObjectResult { Value: ProblemDetails { Title: { } title } problem }
                && DutchTitles.TryGetValue(title, out var dutch))
                problem.Title = dutch;
        }

        public void OnResultExecuted(ResultExecutedContext context) { }
    }
}
