using System.Collections.Concurrent;
using System.Numerics;
using Meitou.Data.Ogre;

namespace KenshiWiki.FcsExport;

/// <summary>
/// One material's triangles of a mesh file.
/// </summary>
sealed class MeshPart
{
    public required OgreSubMesh Source { get; init; }
    public required Vector3[] Positions { get; init; }
    public required Vector3[] Normals { get; init; }
    public required Vector2[] Uvs { get; init; }
    /// <summary>Red, green, blue, alpha; null without vertex colours.</summary>
    public required Vector4[]? Colours { get; init; }
    public required uint[] Indices { get; init; }

    public static IReadOnlyList<MeshPart> Read(string path)
    {
        var mesh = OgreMeshReader.ReadFile(path);
        var parts = new List<MeshPart>();
        foreach (var sub in mesh.SubMeshes)
        {
            if ((sub.UseSharedVertices ? mesh.SharedVertexData : sub.VertexData) is not { } data) continue;
            if (data.ReadPositions() is not { } positions || sub.Operation != OgreOperationType.TriangleList) continue;
            var indices = sub.Indices.Indices.Length > 0 ? sub.Indices.Indices : [.. Enumerable.Range(0, positions.Length).Select(i => (uint)i)];
            parts.Add(new MeshPart
            {
                Source = sub,
                Positions = positions,
                Normals = Normals3(data, positions, indices),
                Uvs = Uv(data, positions.Length),
                Colours = Colour(data, positions.Length),
                Indices = indices,
            });
        }
        return parts;
    }

    static Vector3[] Normals3(OgreVertexData data, Vector3[] positions, uint[] indices)
    {
        if (data.Find(OgreVertexSemantic.Normal) is { Type: OgreVertexElementType.Float3 } e)
        {
            var f = data.ReadFloats(e);
            return [.. Enumerable.Range(0, positions.Length).Select(i => new Vector3(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]))];
        }
        var sum = new Vector3[positions.Length];
        for (int i = 0; i + 2 < indices.Length; i += 3)
        {
            var (a, b, c) = (indices[i], indices[i + 1], indices[i + 2]);
            var n = Vector3.Cross(positions[b] - positions[a], positions[c] - positions[a]);
            sum[a] += n; sum[b] += n; sum[c] += n;
        }
        return sum;
    }

    static Vector2[] Uv(OgreVertexData data, int count)
    {
        var uv = new Vector2[count];
        if (data.Find(OgreVertexSemantic.TextureCoordinates) is not { } e || e.Type is < OgreVertexElementType.Float2 or > OgreVertexElementType.Float4) return uv;
        var f = data.ReadFloats(e);
        int n = f.Length / Math.Max(count, 1);
        for (int i = 0; i < count; i++) uv[i] = new Vector2(f[i * n], f[i * n + 1]);
        return uv;
    }

    static Vector4[]? Colour(OgreVertexData data, int count)
    {
        if (data.Find(OgreVertexSemantic.Diffuse) is not { } e) return null;
        var f = data.ReadFloats(e);
        if (f.Length != count * 4) return null;
        bool floats = e.Type == OgreVertexElementType.Float4, rgba = floats || e.Type == OgreVertexElementType.ColourAbgr;
        var colours = new Vector4[count];
        for (int i = 0; i < count; i++)
        {
            var c = new Vector4(f[i * 4], f[i * 4 + 1], f[i * 4 + 2], f[i * 4 + 3]) / (floats ? 1 : 255);
            colours[i] = rgba ? c : new Vector4(c.Z, c.Y, c.X, c.W);
        }
        return colours;
    }

    /// <summary>The mesh files read so far.</summary>
    public sealed class Cache(AssetLocator assets)
    {
        readonly ConcurrentDictionary<string, Lazy<IReadOnlyList<MeshPart>>> _held = new(StringComparer.OrdinalIgnoreCase);

        public IReadOnlyList<MeshPart> Get(string name)
        {
            if (_held.Count > 400) _held.Clear();
            return _held.GetOrAdd(name, n => new Lazy<IReadOnlyList<MeshPart>>(() =>
            {
                if ((assets.FindMesh(n) ?? assets.Find(n)) is not { } path) { Console.WriteLine($"mesh not found: {n}"); return []; }
                try { return Read(path); }
                catch (Exception e) when (e is OgreFormatException or NotSupportedException or IOException)
                {
                    Console.WriteLine($"mesh {n}: {e.Message}");
                    return [];
                }
            })).Value;
        }
    }
}
