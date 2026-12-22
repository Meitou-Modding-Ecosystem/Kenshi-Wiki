using System.Collections.Concurrent;
using System.Numerics;
using Meitou.Data.Ogre;
using Meitou.Data.Textures;

namespace KenshiWiki.FcsExport;

/// <summary>
/// A texture as the renderer samples it: levels from at most <see cref="Largest"/> pixels down, repeated, bilinear.
/// </summary>
sealed class Texture
{
    public const int Largest = 1024;
    readonly List<RgbaImage> _levels = [];

    /// <summary>X in alpha and Y in green, as the game's DXT5 normal maps are stored.</summary>
    public bool Swizzled { get; }

    public int Size => Math.Max(_levels[0].Width, _levels[0].Height);

    Texture(RgbaImage top)
    {
        _levels.Add(top);
        while (_levels[^1].Width > 1 && _levels[^1].Height > 1) _levels.Add(Half(_levels[^1]));
        Swizzled = LooksSwizzled(_levels[Math.Min(3, _levels.Count - 1)]);
    }

    /// <summary>The picture nearest under <paramref name="largest"/> pixels, from the file's own smaller copies where it has them.</summary>
    public static RgbaImage Read(string path, int largest)
    {
        var bytes = File.ReadAllBytes(path);
        RgbaImage image;
        if (bytes.Length >= 4 && BitConverter.ToUInt32(bytes, 0) == DdsReader.Magic)
        {
            var dds = DdsReader.Read(bytes);
            int level = 0;
            while (level + 1 < dds.MipCount && Math.Max(dds.Width, dds.Height) >> level > largest) level++;
            image = DdsDecoder.Decode(dds, 0, level);
        }
        else if (path.EndsWith(".tga", StringComparison.OrdinalIgnoreCase)) image = TgaReader.Read(bytes);
        else image = TextureLoader.LoadImage(bytes);
        while (Math.Max(image.Width, image.Height) > largest && Math.Min(image.Width, image.Height) > 1) image = Half(image);
        return image;
    }

    static RgbaImage Half(RgbaImage from)
    {
        var to = new RgbaImage(Math.Max(from.Width / 2, 1), Math.Max(from.Height / 2, 1));
        for (int y = 0; y < to.Height; y++)
            for (int x = 0; x < to.Width; x++)
            {
                int a = (y * 2 * from.Width + x * 2) * 4, b = a + from.Width * 4, t = (y * to.Width + x) * 4;
                for (int c = 0; c < 4; c++)
                    to.Pixels[t + c] = (byte)((from.Pixels[a + c] + from.Pixels[a + 4 + c] + from.Pixels[b + c] + from.Pixels[b + 4 + c] + 2) / 4);
            }
        return to;
    }

    static bool LooksSwizzled(RgbaImage level)
    {
        long blue = 0, alpha = 0;
        for (int i = 0; i < level.Pixels.Length; i += 4) { blue += level.Pixels[i + 2]; alpha += level.Pixels[i + 3]; }
        int n = level.Pixels.Length / 4;
        return blue / n < 170 && alpha / n is > 90 and < 165;
    }

    /// <summary>The colour at <paramref name="uv"/>, 0 to 1; <paramref name="level"/> 0 is the largest copy.</summary>
    public Vector4 Sample(Vector2 uv, int level)
    {
        var image = _levels[Math.Clamp(level, 0, _levels.Count - 1)];
        float x = (uv.X - MathF.Floor(uv.X)) * image.Width - 0.5f, y = (uv.Y - MathF.Floor(uv.Y)) * image.Height - 0.5f;
        int x0 = (int)MathF.Floor(x), y0 = (int)MathF.Floor(y);
        float fx = x - x0, fy = y - y0;
        return Vector4.Lerp(Vector4.Lerp(At(image, x0, y0), At(image, x0 + 1, y0), fx), Vector4.Lerp(At(image, x0, y0 + 1), At(image, x0 + 1, y0 + 1), fx), fy);
    }

    static Vector4 At(RgbaImage image, int x, int y)
    {
        x = (x % image.Width + image.Width) % image.Width;
        y = (y % image.Height + image.Height) % image.Height;
        int i = (y * image.Width + x) * 4;
        var p = image.Pixels;
        return new Vector4(p[i], p[i + 1], p[i + 2], p[i + 3]) * (1 / 255f);
    }

    /// <summary>
    /// The textures in use, a few hundred at most: the oldest go when it grows past that.
    /// </summary>
    public sealed class Cache(AssetLocator assets)
    {
        readonly ConcurrentDictionary<string, Lazy<Texture?>> _held = new(StringComparer.OrdinalIgnoreCase);

        public Texture? Get(string? name)
        {
            if (string.IsNullOrEmpty(name)) return null;
            if (_held.Count > 260) _held.Clear();
            return _held.GetOrAdd(name, n => new Lazy<Texture?>(() => Load(n))).Value;
        }

        Texture? Load(string name)
        {
            if (assets.Find(name) is not { } path) return null;
            try { return new Texture(Read(path, Largest)); }
            catch (Exception e) when (e is InvalidDataException or DdsFormatException or NotSupportedException or IOException)
            {
                Console.WriteLine($"texture {name}: {e.Message}");
                return null;
            }
        }
    }
}
