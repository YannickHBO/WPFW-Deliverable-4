using PortfolioApi.Photos;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Unit;

/// <summary>PhotoRules.Clean: what an uploaded photo keeps, what it loses, and which files are refused.</summary>
public class PhotoRulesTests
{
    [Fact]
    public void Clean_PhotoFromAPhone_RemovesTheLocationAndTheComment()
    {
        // Arrange
        var file = JpegFiles.Photo();

        // Act
        var photo = PhotoRules.Clean(file, out _);

        // Assert
        Assert.NotNull(photo);
        Assert.True(JpegFiles.Contains(file, JpegFiles.Location)); // The test file really has it.
        Assert.False(JpegFiles.Contains(photo.Data, JpegFiles.Location));
        Assert.False(JpegFiles.Contains(photo.Data, "Exif"));
        Assert.False(JpegFiles.Contains(photo.Data, JpegFiles.Comment));
    }

    [Fact]
    public void Clean_PhotoFromAPhone_KeepsWhatIsNeededToShowIt()
    {
        // Arrange
        var file = JpegFiles.Photo(withIcc: true);

        // Act
        var photo = PhotoRules.Clean(file, out _);

        // Assert: the size, the JFIF header, the colour profile and the image data are all still there.
        Assert.NotNull(photo);
        Assert.Equal((400, 300), (photo.Width, photo.Height));
        Assert.Equal([0xFF, 0xD8], photo.Data[..2]);
        Assert.True(JpegFiles.Contains(photo.Data, "JFIF"));
        Assert.True(JpegFiles.Contains(photo.Data, "ICC_PROFILE"));
        Assert.Equal(JpegFiles.ScanData, photo.Data[^JpegFiles.ScanData.Length..]);
    }

    [Fact]
    public void Clean_PhotoWithoutMetadata_StaysTheSame()
    {
        // Arrange
        var file = JpegFiles.Photo(withMetadata: false);

        // Act
        var photo = PhotoRules.Clean(file, out _);

        // Assert
        Assert.NotNull(photo);
        Assert.Equal(file, photo.Data);
    }

    [Fact]
    public void Clean_NotAJpeg_IsRefused()
    {
        // Arrange: the start of a PNG.
        byte[] file = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

        // Act
        var photo = PhotoRules.Clean(file, out var reason);

        // Assert
        Assert.Null(photo);
        Assert.Equal("Choose a JPEG photo.", reason);
    }

    [Fact]
    public void Clean_CutOffHalfway_IsRefused()
    {
        // Arrange: stops in the middle of the segments, before the image data.
        var file = JpegFiles.Photo()[..40];

        // Act
        var photo = PhotoRules.Clean(file, out var reason);

        // Assert
        Assert.Null(photo);
        Assert.Equal("This photo is damaged or incomplete.", reason);
    }

    [Fact]
    public void Clean_LargerThanTheMaximum_IsRefused()
    {
        // Arrange
        var file = JpegFiles.Photo(width: PhotoRules.MaxSide + 1);

        // Act
        var photo = PhotoRules.Clean(file, out var reason);

        // Assert
        Assert.Null(photo);
        Assert.Contains($"{PhotoRules.MaxSide} pixels", reason);
    }
}
