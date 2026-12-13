using System.ComponentModel.DataAnnotations;

namespace PortfolioApi.Dtos;

/// <summary>
/// Request body for POST /api/contact. Name ends up in the subject of the mail, so it can't contain line breaks.
/// LeaveEmpty is a trap: visitors don't see that field, so only a spam bot fills it in.
/// </summary>
public record ContactMessageDto(
    [Required, StringLength(80, MinimumLength = 2), RegularExpression(@"\P{Cc}*", ErrorMessage = "The name contains characters that are not allowed.")]
    string Name,
    [Required, StringLength(254), RegularExpression(@"[^\s@,;<>""]+@[^\s@,;<>""]+\.[^\s@,;<>""]+", ErrorMessage = "Enter a valid e-mail address.")]
    string Email,
    [Required, StringLength(1000, MinimumLength = 2)] string Message,
    string? LeaveEmpty = null);
