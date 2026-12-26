using PortfolioApi.Photos;
using PortfolioApi.Tests.Support;

namespace PortfolioApi.Tests.Unit;

/// <summary>PhotoRules.Clean: what an uploaded photo or screenshot keeps, what it loses, and which files are refused.</summary>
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
    public void Clean_NotAJpegOrPng_IsRefused()
    {
        // Arrange: the start of a GIF.
        var file = "GIF89a\u0001\0\u0001\0"u8.ToArray();

        // Act
        var photo = PhotoRules.Clean(file, out var reason);

        // Assert
        Assert.Null(photo);
        Assert.Equal("Choose a JPEG or PNG image.", reason);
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
        Assert.Equal("This image is damaged or incomplete.", reason);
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

    [Fact]
    public void Clean_Screenshot_RemovesTextExifAndTime_AndKeepsThePixels()
    {
        // Arrange
        var file = PngFiles.Screenshot();

        // Act
        var screenshot = PhotoRules.Clean(file, out _);

        // Assert: what is needed to show it is still there, byte for byte; the metadata is gone.
        Assert.NotNull(screenshot);
        Assert.Equal((64, 32), (screenshot.Width, screenshot.Height));
        Assert.True(JpegFiles.Contains(file, PngFiles.Location)); // The test file really has it.
        Assert.False(JpegFiles.Contains(screenshot.Data, PngFiles.Location));
        Assert.All(["tEXt", "iTXt", "eXIf", "tIME"], type => Assert.False(PngFiles.HasChunk(screenshot.Data, type)));
        Assert.Equal(PngFiles.Screenshot(withMetadata: false), screenshot.Data);
        Assert.Equal("image/png", PhotoRules.ContentType(screenshot.Data));
    }

    [Fact]
    public void Clean_ScreenshotWithSomethingAfterTheEnd_DropsIt()
    {
        // Arrange
        var file = PngFiles.Screenshot(withMetadata: false);

        // Act
        var screenshot = PhotoRules.Clean([.. file, .. "hidden"u8], out _);

        // Assert
        Assert.NotNull(screenshot);
        Assert.Equal(file, screenshot.Data);
    }

    [Theory]
    [InlineData(40)] // In the middle of a chunk.
    [InlineData(-12)] // Without the end chunk.
    public void Clean_ScreenshotCutOff_IsRefused(int cut)
    {
        // Arrange
        var file = PngFiles.Screenshot();
        file = cut > 0 ? file[..cut] : file[..^-cut];

        // Act
        var screenshot = PhotoRules.Clean(file, out var reason);

        // Assert
        Assert.Null(screenshot);
        Assert.Equal("This image is damaged or incomplete.", reason);
    }

    [Fact]
    public void Clean_ScreenshotLargerThanTheMaximum_IsRefused()
    {
        // Arrange
        var file = PngFiles.Screenshot(height: PhotoRules.MaxSide + 1);

        // Act
        var screenshot = PhotoRules.Clean(file, out var reason);

        // Assert
        Assert.Null(screenshot);
        Assert.Contains($"{PhotoRules.MaxSide} pixels", reason);
    }
}
