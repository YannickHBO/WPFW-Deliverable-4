using System.Buffers.Binary;
using System.Text;
using PortfolioApi.Localization;

namespace PortfolioApi.Photos;

/// <summary>An image that passed PhotoRules.Clean: the JPEG or PNG without its metadata, and its size in pixels.</summary>
public sealed record CleanPhoto(byte[] Data, int Width, int Height);

/// <summary>
/// The rules for an uploaded image: a JPEG (a photo for a blog post) or a PNG (a project screenshot, kept lossless so
/// its text stays sharp). The browser already shrinks it and saves it again (client/src/photoUpload.js), which drops
/// the metadata; the API doesn't count on that and removes it itself. A photo from a phone carries where it was taken
/// (GPS), and that must never end up on the site.
/// </summary>
public static class PhotoRules
{
    /// <summary>The browser sends about 0.3 to 1 MB; a photo straight from a camera may be larger.</summary>
    public const int MaxBytes = 4 * 1024 * 1024;

    /// <summary>The browser sends at most 2000 pixels; this leaves room for a photo sent without the site.</summary>
    public const int MaxSide = 4096;

    private static readonly byte[] PngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

    /// <summary>
    /// The PNG chunks needed to show the image: the header, the palette, the image data, the end, and how the colours
    /// and transparency look. Text (tEXt, zTXt, iTXt, which can hold XMP with a location), EXIF (eXIf), the time and
    /// every chunk not on this list go.
    /// </summary>
    private static readonly HashSet<string> KeptPngChunks =
        ["IHDR", "PLTE", "IDAT", "IEND", "tRNS", "gAMA", "cHRM", "sRGB", "iCCP", "sBIT", "pHYs"];

    /// <summary>Where a stored image can be seen; a blog post or project uses this address like any other.</summary>
    public static string Address(Guid id) => $"/api/photos/{id}";

    /// <summary>The media type of a stored image, from its first bytes: Clean only lets JPEG and PNG through.</summary>
    public static string ContentType(byte[] data) => data.AsSpan().StartsWith(PngSignature) ? "image/png" : "image/jpeg";

    /// <summary>A JPEG or PNG without its metadata, checked to be whole and at most MaxSide pixels.</summary>
    /// <returns>The cleaned image, or null with the reason in <paramref name="reason"/>.</returns>
    public static CleanPhoto? Clean(byte[] file, out string reason)
    {
        if (file.AsSpan().StartsWith(PngSignature)) return CleanPng(file, out reason);
        if (file.Length >= 2 && file[0] == 0xFF && file[1] == 0xD8) return CleanJpeg(file, out reason);
        reason = Language.Pick("Choose a JPEG or PNG image.", "Kies een JPEG- of PNG-afbeelding.");
        return null;
    }

    /// <summary>
    /// Reads the JPEG's segments up to the image data and keeps only what is needed to show the photo:
    /// the quantisation and Huffman tables, the frame, the JFIF header, the colour profile (ICC) and Adobe's colour
    /// marker. Everything else goes: EXIF and XMP (APP1, with the location, camera and date), IPTC (APP13), the other
    /// APP segments and comments. The image data after the scan header is copied as it is.
    /// </summary>
    private static CleanPhoto? CleanJpeg(byte[] file, out string reason)
    {
        using var output = new MemoryStream(file.Length);
        output.Write([0xFF, 0xD8]);
        int? width = null, height = null;
        var i = 2;

        while (true)
        {
            reason = Damaged;
            if (i >= file.Length || file[i] != 0xFF) return null;
            while (i < file.Length && file[i] == 0xFF) i++; // Fill bytes before a marker are allowed.
            if (i >= file.Length) return null;
            var marker = file[i++];

            // End of the image before any image data: there is nothing to show.
            if (marker == 0xD9) return null;
            // Markers without a length (restart markers, TEM) don't belong before the scan, but are harmless.
            if (marker is >= 0xD0 and <= 0xD7 or 0x01)
            {
                output.Write([0xFF, marker]);
                continue;
            }

            if (i + 2 > file.Length) return null;
            var length = (file[i] << 8) | file[i + 1]; // Includes the two length bytes themselves.
            if (length < 2 || i + length > file.Length) return null;

            if (IsFrame(marker))
            {
                if (length < 8) return null;
                height = (file[i + 3] << 8) | file[i + 4];
                width = (file[i + 5] << 8) | file[i + 6];
            }

            if (Keep(marker, file.AsSpan(i + 2, length - 2)))
            {
                output.Write([0xFF, marker]);
                output.Write(file, i, length);
            }
            i += length;

            if (marker != 0xDA) continue;

            // Start of scan: the image data follows, up to the end. A scan without a frame before it can't be shown.
            if (width is not > 0 || height is not > 0) return null;
            if (width > MaxSide || height > MaxSide)
            {
                reason = TooLarge;
                return null;
            }
            output.Write(file, i, file.Length - i);
            reason = string.Empty;
            return new CleanPhoto(output.ToArray(), width.Value, height.Value);
        }
    }

    // Properties, not constants: the language is the request's.
    private static string Damaged => Language.Pick("This image is damaged or incomplete.", "Deze afbeelding is beschadigd of onvolledig.");
    private static string TooLarge => Language.Pick($"An image may be at most {MaxSide} pixels wide and high.",
        $"Een afbeelding mag hoogstens {MaxSide} pixels breed en hoog zijn.");

    /// <summary>
    /// Copies the PNG's chunks that are needed to show it (KeptPngChunks), as they are, up to the end chunk (IEND).
    /// The header (IHDR) must come first, and there must be image data (IDAT); anything after the end is dropped.
    /// </summary>
    private static CleanPhoto? CleanPng(byte[] file, out string reason)
    {
        reason = Damaged;
        using var output = new MemoryStream(file.Length);
        output.Write(PngSignature);
        int width = 0, height = 0;
        var hasData = false;
        var i = PngSignature.Length;

        // A chunk: its length (4 bytes), its type (4), the data and a checksum (4).
        while (i + 12 <= file.Length)
        {
            var length = BinaryPrimitives.ReadUInt32BigEndian(file.AsSpan(i));
            if (length > (uint)(file.Length - i - 12)) return null;
            var type = Encoding.ASCII.GetString(file, i + 4, 4);

            if (i == PngSignature.Length)
            {
                if (type != "IHDR" || length != 13) return null;
                var w = BinaryPrimitives.ReadUInt32BigEndian(file.AsSpan(i + 8));
                var h = BinaryPrimitives.ReadUInt32BigEndian(file.AsSpan(i + 12));
                if (w == 0 || h == 0) return null;
                if (w > MaxSide || h > MaxSide)
                {
                    reason = TooLarge;
                    return null;
                }
                (width, height) = ((int)w, (int)h);
            }
            if (type == "IDAT") hasData = true;

            var size = 12 + (int)length;
            if (KeptPngChunks.Contains(type)) output.Write(file, i, size);
            i += size;

            if (type != "IEND") continue;
            if (!hasData) return null;
            reason = string.Empty;
            return new CleanPhoto(output.ToArray(), width, height);
        }
        return null; // Ended without IEND: cut off.
    }

    /// <summary>The start-of-frame markers, which hold the size. C4 (Huffman), C8 and CC (arithmetic) are not frames.</summary>
    private static bool IsFrame(byte marker) => marker is >= 0xC0 and <= 0xCF and not 0xC4 and not 0xC8 and not 0xCC;

    private static bool Keep(byte marker, ReadOnlySpan<byte> body) => marker switch
    {
        0xE0 => true, // JFIF: version and pixel density.
        0xE2 => body.StartsWith("ICC_PROFILE\0"u8), // The colour profile; APP2 can hold other things too.
        0xEE => body.StartsWith("Adobe"u8), // Says how the colours are stored; without it some photos look wrong.
        >= 0xE1 and <= 0xEF => false, // EXIF, XMP, IPTC and other metadata.
        0xFE => false, // Comments.
        _ => true // Tables, frame, scan header and the rest the decoder needs.
    };
}
