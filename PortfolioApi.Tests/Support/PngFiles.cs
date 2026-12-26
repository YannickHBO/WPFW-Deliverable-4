using System.Buffers.Binary;
using System.IO.Compression;
using System.Text;

namespace PortfolioApi.Tests.Support;

/// <summary>
/// Made-up PNG files, built chunk by chunk with real checksums: a small grey screenshot. Text (with a location, as XMP
/// can hold), EXIF and a time can be put in, to check that they come out.
/// </summary>
public static class PngFiles
{
    /// <summary>Text in the tEXt, iTXt and eXIf chunks, so a test can search for it in the result.</summary>
    public const string Location = "GPS 52.0000N 4.0000E";

    public static byte[] Screenshot(int width = 64, int height = 32, bool withMetadata = true)
    {
        var file = new List<byte> { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
        var header = new byte[13];
        BinaryPrimitives.WriteUInt32BigEndian(header, (uint)width);
        BinaryPrimitives.WriteUInt32BigEndian(header.AsSpan(4), (uint)height);
        header[8] = 8; // Bits per sample; colour type 0 (grey), the rest 0.
        Chunk(file, "IHDR", header);
        Chunk(file, "sRGB", [0]);
        if (withMetadata)
        {
            Chunk(file, "tEXt", [.. "Comment\0"u8, .. Encoding.ASCII.GetBytes(Location)]);
            Chunk(file, "eXIf", [.. "MM\0*"u8, .. Encoding.ASCII.GetBytes(Location)]);
            Chunk(file, "tIME", [0x07, 0xEA, 12, 27, 10, 0, 0]);
        }
        Chunk(file, "IDAT", ImageData(width, height));
        if (withMetadata) Chunk(file, "iTXt", [.. "XML:com.adobe.xmp\0\0\0\0\0"u8, .. Encoding.ASCII.GetBytes(Location)]);
        Chunk(file, "IEND", []);
        return [.. file];
    }

    /// <summary>Whether a chunk of this type is in the file.</summary>
    public static bool HasChunk(byte[] file, string type) => file.AsSpan().IndexOf(Encoding.ASCII.GetBytes(type)) >= 0;

    private static byte[] ImageData(int width, int height)
    {
        using var compressed = new MemoryStream();
        using (var zlib = new ZLibStream(compressed, CompressionLevel.Fastest))
        {
            var row = new byte[width + 1]; // Filter 0, then one grey byte per pixel.
            Array.Fill(row, (byte)0x80, 1, width);
            for (var y = 0; y < height; y++) zlib.Write(row);
        }
        return compressed.ToArray();
    }

    private static void Chunk(List<byte> file, string type, byte[] data)
    {
        var length = new byte[4];
        BinaryPrimitives.WriteUInt32BigEndian(length, (uint)data.Length);
        byte[] typeAndData = [.. Encoding.ASCII.GetBytes(type), .. data];
        var crc = new byte[4];
        BinaryPrimitives.WriteUInt32BigEndian(crc, Crc32(typeAndData));
        file.AddRange([.. length, .. typeAndData, .. crc]);
    }

    private static uint Crc32(byte[] bytes)
    {
        var crc = 0xFFFFFFFFu;
        foreach (var b in bytes)
        {
            crc ^= b;
            for (var bit = 0; bit < 8; bit++) crc = (crc & 1) != 0 ? (crc >> 1) ^ 0xEDB88320u : crc >> 1;
        }
        return crc ^ 0xFFFFFFFFu;
    }
}
