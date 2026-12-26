namespace PortfolioApi.Models;

/// <summary>
/// EF Core entity: a photo uploaded from the blog form or a screenshot from the project form, stored in the database
/// because the containers keep no files. A post or project refers to it by its address (PhotoRules.Address), like any
/// other image. Always a JPEG or PNG without metadata.
/// </summary>
public class Photo
{
    /// <summary>Random, so the addresses can't be counted through.</summary>
    public Guid Id { get; set; }

    /// <summary>The JPEG or PNG file, after PhotoRules.Clean took the metadata (location, camera, date) out.</summary>
    public byte[] Data { get; set; } = [];

    public int Width { get; set; }
    public int Height { get; set; }

    /// <summary>UTC.</summary>
    public DateTime UploadedAt { get; set; }
}
