using Meitou.Data.Textures;

namespace KenshiWiki.FcsExport;

/// <summary>
/// An RGBA picture, rows top first, alpha straight.
/// </summary>
sealed class Picture(byte[] pixels, int width, int height)
{
    public byte[] Pixels => pixels;
    public int Width => width;
    public int Height => height;

    public static Picture FromBottomUp(byte[] source, int width, int height)
    {
        var flipped = new byte[source.Length];
        int row = width * 4;
        for (int y = 0; y < height; y++) source.AsSpan((height - 1 - y) * row, row).CopyTo(flipped.AsSpan(y * row));
        return new Picture(flipped, width, height);
    }

    /// <summary>The box of what is not transparent; null when nothing is drawn.</summary>
    public (int X, int Y, int Right, int Bottom)? Bounds()
    {
        int x0 = width, y0 = height, x1 = -1, y1 = -1;
        for (int y = 0; y < height; y++)
            for (int x = 0; x < width; x++)
                if (pixels[(y * width + x) * 4 + 3] > 8)
                    (x0, y0, x1, y1) = (Math.Min(x0, x), Math.Min(y0, y), Math.Max(x1, x), Math.Max(y1, y));
        return x1 < 0 ? null : (x0, y0, x1 + 1, y1 + 1);
    }

    /// <summary>The picture's first rows.</summary>
    public Picture Top(int rows) => new(pixels[..(rows * width * 4)], width, rows);

    public Picture Trimmed(int margin)
    {
        if (Bounds() is not { } b) return this;
        int x0 = Math.Max(b.X - margin, 0), y0 = Math.Max(b.Y - margin, 0);
        int w = Math.Min(b.Right + margin, width) - x0, h = Math.Min(b.Bottom + margin, height) - y0;
        var cut = new byte[w * h * 4];
        for (int y = 0; y < h; y++) pixels.AsSpan(((y + y0) * width + x0) * 4, w * 4).CopyTo(cut.AsSpan(y * w * 4));
        return new Picture(cut, w, h);
    }

    public void Save(string path) => PngWriter.Write(path, width, height, pixels);
}
