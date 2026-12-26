using System.Text;

namespace PortfolioApi.Tests.Support;

/// <summary>
/// Made-up JPEG files, built segment by segment: enough structure for PhotoRules, not a picture anyone can see. The
/// metadata a phone adds (EXIF with GPS, a comment) can be put in, to check that it comes out.
/// </summary>
public static class JpegFiles
{
    /// <summary>Text in the EXIF segment and the comment, so a test can search for it in the result.</summary>
    public const string Location = "GPS 52.0000N 4.0000E";
    public const string Comment = "Taken at home";

    /// <summary>The bytes after the scan header, standing in for the image data.</summary>
    public static readonly byte[] ScanData = [0x12, 0x34, 0x56, 0xFF, 0x00, 0x78, 0xFF, 0xD9];

    public static byte[] Photo(int width = 400, int height = 300, bool withMetadata = true, bool withIcc = false)
    {
        var file = new List<byte> { 0xFF, 0xD8 };
        Segment(file, 0xE0, [.. "JFIF\0"u8, 1, 2, 0, 0, 1, 0, 1, 0, 0]);
        if (withMetadata) Segment(file, 0xE1, [.. "Exif\0\0"u8, .. Encoding.ASCII.GetBytes(Location)]);
        if (withIcc) Segment(file, 0xE2, [.. "ICC_PROFILE\0"u8, 1, 1, 0xAA, 0xBB]);
        if (withMetadata) Segment(file, 0xFE, Encoding.ASCII.GetBytes(Comment));
        Segment(file, 0xDB, [0x00, .. new byte[64]]); // Quantisation table.
        Segment(file, 0xC0, [8, (byte)(height >> 8), (byte)height, (byte)(width >> 8), (byte)width, 1, 1, 0x11, 0]);
        Segment(file, 0xDA, [1, 1, 0, 0, 0x3F, 0]); // Scan header for one component.
        file.AddRange(ScanData);
        return [.. file];
    }

    private static void Segment(List<byte> file, byte marker, byte[] body)
    {
        var length = body.Length + 2;
        file.AddRange([0xFF, marker, (byte)(length >> 8), (byte)length]);
        file.AddRange(body);
    }

    /// <summary>Whether the text occurs anywhere in the file.</summary>
    public static bool Contains(byte[] file, string text) =>
        file.AsSpan().IndexOf(Encoding.ASCII.GetBytes(text)) >= 0;
}
