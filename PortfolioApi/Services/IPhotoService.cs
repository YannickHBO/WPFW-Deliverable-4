using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

/// <summary>Photos uploaded from the blog form, stored in the database (see Models/Photo.cs).</summary>
public interface IPhotoService
{
    /// <returns>The stored photo, or null with the reason why the file was refused.</returns>
    Task<(PhotoDto? Photo, string Reason)> UploadAsync(byte[] file);

    /// <returns>The JPEG, or null when there is no photo with this id.</returns>
    Task<byte[]?> GetAsync(Guid id);
}
