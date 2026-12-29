using Microsoft.Net.Http.Headers;

namespace PortfolioApi.Localization;

/// <summary>
/// The language of the visitor's site: the React app sends it as Accept-Language ("en" or "nl"), and the API answers
/// its messages in that language. English unless Dutch is asked for first; code outside a request (startup, building
/// the demo) gets English too. Not CultureInfo: the container may run without culture data (invariant globalization),
/// and numbers and dates in the JSON must not change with the language.
/// </summary>
public static class Language
{
    // AsyncLocal: set at the start of a request, it holds for everything that request awaits, also in Task.Run.
    private static readonly AsyncLocal<bool> isDutch = new();

    public static bool IsDutch => isDutch.Value;

    /// <summary>The English or the Dutch text, for the language of this request.</summary>
    public static string Pick(string english, string dutch) => isDutch.Value ? dutch : english;

    /// <summary>For tests and code that runs in one language on purpose.</summary>
    public static void Set(bool dutch) => isDutch.Value = dutch;

    /// <summary>
    /// Dutch when the language with the highest preference in Accept-Language is Dutch ("nl", "nl-NL"). q=0 means
    /// "not this language", so "nl;q=0" is no reason for Dutch.
    /// </summary>
    public static bool PrefersDutch(IList<StringWithQualityHeaderValue> acceptLanguage) =>
        acceptLanguage
            .Where(language => language.Quality is not 0)
            .OrderByDescending(language => language.Quality ?? 1)
            .Select(language => language.Value.Value)
            .FirstOrDefault(value => value is not null && value != "*")
            ?.StartsWith("nl", StringComparison.OrdinalIgnoreCase) == true;

    /// <summary>Reads Accept-Language for every request, before anything can answer.</summary>
    public static IApplicationBuilder UseLanguage(this IApplicationBuilder app) =>
        app.Use(async (context, next) =>
        {
            Set(PrefersDutch(context.Request.GetTypedHeaders().AcceptLanguage));
            await next(context);
        });
}
