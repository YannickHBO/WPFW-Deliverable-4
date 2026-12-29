using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Dtos;
using PortfolioApi.Localization;
using PortfolioApi.Services;

namespace PortfolioApi.Controllers;

/// <summary>The contact form. Public: a visitor needs no account to send me a message.</summary>
[ApiController]
[Route("api/contact")]
[Produces("application/json")]
public class ContactController(IContactService contactService) : ControllerBase
{
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> Send(ContactMessageDto dto) => await contactService.SendAsync(dto) switch
    {
        ContactResult.Sent => NoContent(),
        ContactResult.TooManyMessages => Problem(statusCode: StatusCodes.Status429TooManyRequests, title: Language.Pick("Too many messages. Try again later.", "Te veel berichten. Probeer het later opnieuw.")),
        _ => Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: Language.Pick("The message could not be sent.", "Het bericht kon niet worden verstuurd."))
    };
}
