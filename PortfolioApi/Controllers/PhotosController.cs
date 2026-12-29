using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PortfolioApi.Auth;
using PortfolioApi.Dtos;
using PortfolioApi.Localization;
using PortfolioApi.Photos;
using PortfolioApi.Services;

namespace PortfolioApi.Controllers;

/// <summary>
/// Photos for blog posts and screenshots for projects, uploaded from the forms (also from a phone). Uploading requires
/// the policy CanEditContent (Editor or Admin); looking at one is public, like the post or project it is in.
/// </summary>
[ApiController]
[Route("api/photos")]
public class PhotosController(IPhotoService photoService) : ControllerBase
{
    /// <summary>
    /// One JPEG or PNG in the form field "file". Its metadata, such as where it was taken, is removed before storing.
    /// </summary>
    [HttpPost]
    [Authorize(Policy = Policies.CanEditContent)]
    [RequestSizeLimit(PhotoRules.MaxBytes + 64 * 1024)] // The file plus the rest of the form.
    [Produces("application/json")]
    [ProducesResponseType<PhotoDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status413PayloadTooLarge)]
    public async Task<ActionResult<PhotoDto>> Upload(IFormFile? file)
    {
        if (file is null || file.Length == 0)
        {
            ModelState.AddModelError(nameof(file), Language.Pick("Choose an image.", "Kies een afbeelding."));
            return ValidationProblem();
        }
        if (file.Length > PhotoRules.MaxBytes)
            return Problem(statusCode: StatusCodes.Status413PayloadTooLarge,
                title: Language.Pick($"An image may be at most {PhotoRules.MaxBytes / (1024 * 1024)} MB.",
                    $"Een afbeelding mag hoogstens {PhotoRules.MaxBytes / (1024 * 1024)} MB zijn."));

        using var memory = new MemoryStream((int)file.Length);
        await file.CopyToAsync(memory);

        var (photo, reason) = await photoService.UploadAsync(memory.ToArray());
        return photo is null
            ? Problem(statusCode: StatusCodes.Status400BadRequest, title: reason)
            : Created(photo.Url, photo);
    }

    /// <summary>The image itself. An address never gets other content, so browsers may keep it for a year.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id)
    {
        var data = await photoService.GetAsync(id);
        if (data is null) return NotFound();

        Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        return File(data, PhotoRules.ContentType(data));
    }
}
