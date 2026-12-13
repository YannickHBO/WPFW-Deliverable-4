using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Dtos;

namespace PortfolioApi.Controllers;

[ApiController]
[Route("api/security")]
[Produces("application/json")]
public class SecurityController(IAntiforgery antiforgery) : ControllerBase
{
    /// <summary>
    /// Returns a CSRF token and sets the cookie that belongs to it. Public, because registering and signing in
    /// need a token too. The token only works for the account that asked for it. Another site can't read it.
    /// </summary>
    [HttpGet("csrf")]
    [ProducesResponseType<CsrfTokenDto>(StatusCodes.Status200OK)]
    public ActionResult<CsrfTokenDto> GetCsrfToken() =>
        Ok(new CsrfTokenDto(antiforgery.GetAndStoreTokens(HttpContext).RequestToken!));
}
