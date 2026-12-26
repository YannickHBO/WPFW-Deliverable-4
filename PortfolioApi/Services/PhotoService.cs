using Microsoft.EntityFrameworkCore;
using PortfolioApi.Data;
using PortfolioApi.Dtos;
using PortfolioApi.Models;
using PortfolioApi.Photos;

namespace PortfolioApi.Services;

public class PhotoService(PortfolioDbContext db, TimeProvider time) : IPhotoService
{
    public async Task<(PhotoDto? Photo, string Reason)> UploadAsync(byte[] file)
    {
        // Only what PhotoRules keeps is stored: never the location or other metadata of the original.
        var clean = PhotoRules.Clean(file, out var reason);
        if (clean is null) return (null, reason);

        var photo = new Photo
        {
            Id = Guid.NewGuid(),
            Data = clean.Data,
            Width = clean.Width,
            Height = clean.Height,
            UploadedAt = time.GetUtcNow().UtcDateTime
        };
        db.Photos.Add(photo);
        await db.SaveChangesAsync();

        return (new PhotoDto(PhotoRules.Address(photo.Id), photo.Width, photo.Height), string.Empty);
    }

    public Task<byte[]?> GetAsync(Guid id) =>
        db.Photos.AsNoTracking().Where(p => p.Id == id).Select(p => p.Data).SingleOrDefaultAsync();
}
