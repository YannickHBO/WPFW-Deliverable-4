using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;
using PortfolioApi.Localization;

namespace PortfolioApi.Dtos;

/// <summary>
/// Business rules for the images of a project (screenshots) or a blog post (photos): at most 10, each address on this
/// site ("/images/...") or a full https address, and no image twice. "//" or "/\" at the start is refused: the browser
/// would read it as another site. The form in the frontend checks the same (client/src/imageFields.js).
/// </summary>
public static partial class ImageRules
{
    public const int MaxImages = 10;

    // The nouns of the messages in Dutch, with the article the sentence needs.
    private static readonly Dictionary<string, string> Dutch = new()
    {
        ["photo"] = "foto", ["screenshot"] = "screenshot", ["post"] = "de blogpost", ["project"] = "het project"
    };

    [GeneratedRegex(@"^(/|https://)[^\s/\\]\S*$")]
    private static partial Regex AllowedUrl();

    /// <summary>An address on this site ("/...") or a full https address, without spaces. Also used for other links.</summary>
    public static bool IsAllowedAddress(string url) => AllowedUrl().IsMatch(url);

    /// <param name="urls">The addresses in the order of the request; null when the request has no images.</param>
    /// <param name="noun">What an image is called in the messages, such as "photo" (Dutch: see Dutch).</param>
    /// <param name="container">What the images belong to, such as "post".</param>
    /// <returns>Messages under the name "Images[i].Url", which the frontend shows at that input.</returns>
    public static IEnumerable<ValidationResult> Validate(IEnumerable<string?>? urls, string noun, string container)
    {
        if (urls is null) yield break;

        var seen = new HashSet<string>(StringComparer.Ordinal);
        var index = 0;
        foreach (var url in urls)
        {
            string[] member = [$"Images[{index++}].Url"];
            if (string.IsNullOrEmpty(url)) continue; // [Required] on the image DTO reports this one.

            if (!IsAllowedAddress(url))
                yield return new ValidationResult(AddressMessage, member);
            else if (!seen.Add(url))
                yield return new ValidationResult(Language.Pick($"This {noun} is already in the {container}.",
                    $"Deze {Dutch.GetValueOrDefault(noun, noun)} staat al in {Dutch.GetValueOrDefault(container, container)}."), member);
        }
    }

    /// <summary>For an address that is neither on this site nor https.</summary>
    public static string AddressMessage => Language.Pick("The address must start with / or https:// and contain no spaces.",
        "Het adres moet met / of https:// beginnen en mag geen spaties bevatten.");

    /// <summary>
    /// Before/after pairs of project screenshots: an after screenshot belongs to the one before it, so it can't be the
    /// first, and that one can't be an after screenshot itself.
    /// </summary>
    /// <param name="isAfter">Per image, in the order of the request; null when the request has no images.</param>
    /// <returns>Messages under the name "Images[i].IsAfter".</returns>
    public static IEnumerable<ValidationResult> ValidatePairs(IEnumerable<bool>? isAfter)
    {
        if (isAfter is null) yield break;

        var previousIsAfter = true; // Nothing before the first screenshot to pair with.
        var index = 0;
        foreach (var after in isAfter)
        {
            if (after && previousIsAfter)
                yield return new ValidationResult(Language.Pick("An after screenshot needs a before screenshot right above it.",
                        "Een screenshot na heeft een screenshot voor direct erboven nodig."),
                    [$"Images[{index}].IsAfter"]);
            previousIsAfter = after;
            index++;
        }
    }
}
