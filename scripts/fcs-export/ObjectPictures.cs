using System.Collections.Concurrent;
using System.Numerics;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Meitou.Content;
using Meitou.Data;
using Meitou.Data.Fcs;
using Meitou.Data.Ogre;
using Meitou.Data.World;
using Meitou.Game.Rendering.Objects;

namespace KenshiWiki.FcsExport;

/// <summary>
/// Pictures of every record with a model or a texture: a building whole, any other model in the record's own material, and each texture file. The
/// same model in the same material is drawn once. <c>pictures.json</c> lists each record's pictures by the field they come from.
/// </summary>
sealed class ObjectPictures
{
    const int Size = 480, TextureSize = 256;

    /// <summary>Fields that name a model or a picture nobody sees: collision and ragdoll shapes.</summary>
    static readonly HashSet<string> Unseen = new(StringComparer.Ordinal) { "collision", "xml collision", "destroyed collision", "physics file", "destroyed boundary", "distant mesh" };

    static readonly string[] ImageTypes = [".dds", ".png", ".tga", ".jpg"];

    /// <summary>One picture of a record: the field it comes from and its file.</summary>
    sealed record Entry(string Field, string File);

    readonly GameDatabase _db;
    /// <summary>What a building without a material of its own is built of: the usual town's.</summary>
    readonly GameRecord? _town;
    readonly AssetLocator _assets;
    readonly MeshPart.Cache _meshes;
    readonly Looks _looks;
    readonly SceneRenderer _renderer;
    readonly ConcurrentDictionary<string, Action<string>> _work = new(StringComparer.Ordinal);
    readonly SortedDictionary<string, List<Entry>> _entries = new(StringComparer.Ordinal);

    ObjectPictures(GameInstall install, GameDatabase db)
    {
        _db = db;
        _town = WorldObjectLayout.ResolveCollection(db, db.Find(WorldObjectLayout.DefaultTownMaterial), "wiki");
        _assets = new AssetLocator(install);
        _meshes = new(_assets);
        _looks = new(db, _assets);
        _renderer = new(new Texture.Cache(_assets));
    }

    public static void Run(GameInstall install, GameDatabase db, string output, int part, int parts, string? only)
    {
        Directory.CreateDirectory(output);
        var pictures = new ObjectPictures(install, db);
        foreach (var record in db.Records.Values.OrderBy(r => r.StringId, StringComparer.Ordinal))
            if ((only is null || record.StringId == only || record.Type.ToString() == only) && Scope.Wanted(record)) pictures.Plan(record);

        var todo = pictures._work.OrderBy(w => w.Key, StringComparer.Ordinal).Where((_, i) => i % parts == part)
            .Where(w => !File.Exists(Path.Combine(output, w.Key))).ToList();
        Parallel.ForEach(todo, new ParallelOptions { MaxDegreeOfParallelism = 4 }, w => w.Value(Path.Combine(output, w.Key)));

        if (only is not null)
        {
            foreach (var (id, list) in pictures._entries) Console.WriteLine($"{id} {db.Find(id)!.Name}: {string.Join(' ', list.Select(e => e.Field + '=' + e.File))}");
        }
        else
        {
            var made = pictures._entries.ToDictionary(e => e.Key, e => e.Value.Where(p => File.Exists(Path.Combine(output, p.File))).ToList())
                .Where(e => e.Value.Count > 0).ToDictionary();
            File.WriteAllText(Path.Combine(output, "pictures.json"), JsonSerializer.Serialize(made, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase }));
        }
        Console.WriteLine($"{todo.Count} drawn of {pictures._work.Count} pictures for {pictures._entries.Count} records");
    }

    void Plan(GameRecord record)
    {
        var entries = new List<Entry>();
        if (record.Type == FcsRecordType.Building) AddBuilding(record, entries);

        // A race's own files are its bare body, its skin and its shape limits: its picture is drawn as a character (CharacterPictures).
        if (record.Type != FcsRecordType.Race)
        {
            foreach (var (field, value) in record.Filenames.OrderBy(f => f.Key, StringComparer.Ordinal))
            {
                if (value.Length == 0 || Unseen.Contains(field)) continue;
                if (value.EndsWith(".mesh", StringComparison.OrdinalIgnoreCase)) AddMesh(record, field, value, entries);
                else if (ImageTypes.Contains(Path.GetExtension(value).ToLowerInvariant())) AddTexture(record, field, value, entries);
            }
        }
        if (entries.Count > 0) _entries[record.StringId] = entries;
    }

    void Add(List<Entry> entries, string field, string key, string prefix, Action<string> draw)
    {
        string file = prefix + Convert.ToHexStringLower(SHA1.HashData(Encoding.UTF8.GetBytes(key)))[..12] + ".png";
        entries.Add(new Entry(field, file));
        _work.TryAdd(file, draw);
    }

    void AddBuilding(GameRecord building, List<Entry> entries)
    {
        List<PlacedMesh> laid;
        try { laid = WorldObjectLayout.Building(_db, building, "wiki:" + building.StringId, Vector3.Zero, Quaternion.Identity, new BuildingState(TownMaterial: _town)); }
        catch (Exception e) { Console.WriteLine($"building {building.StringId}: {e.Message}"); return; }

        var shown = laid.Where(p => !p.Interior).ToList();
        if (shown.Count == 0) shown = laid;
        shown = [.. shown.Where(p => p.MeshPath.EndsWith(".mesh", StringComparison.OrdinalIgnoreCase))];
        if (shown.Count == 0) return;

        string key = "building|" + string.Join('|', shown.Select(p => $"{p.MeshPath}@{p.Transform}#{p.Material?.StringId}"));
        Add(entries, "", key, "m", path => Draw(path, () => [.. shown.SelectMany(p => Place(p.MeshPath, p.Transform, sub => _looks.Placed(p, sub)))], AngleOf.Building));
    }

    void AddMesh(GameRecord record, string field, string mesh, List<Entry> entries)
    {
        // A plant's leaves are drawn on it.
        if (record.Type == FcsRecordType.FoliageMesh && field == "leaves mesh" && record.GetPath("mesh").Length > 0) return;
        var looks = _looks.Of(record, field);
        string key = $"mesh|{mesh.ToLowerInvariant()}|{looks}|{AngleOf.Kind(record.Type)}";
        string? leaves = record.Type == FcsRecordType.FoliageMesh ? record.GetPath("leaves mesh") : null;
        if (leaves is { Length: > 0 }) key += "|" + leaves + _looks.Of(record, "leaves mesh");
        Add(entries, field, key, "m", path => Draw(path, () =>
        {
            var scene = Place(mesh, Matrix4x4.Identity, sub => _looks.Own(record, field, mesh, sub)).ToList();
            if (leaves is { Length: > 0 }) scene.AddRange(Place(leaves, Matrix4x4.Identity, sub => _looks.Own(record, "leaves mesh", leaves, sub)));
            return scene;
        }, AngleOf.Kind(record.Type)));
    }

    void AddTexture(GameRecord record, string field, string name, List<Entry> entries)
    {
        if ((record.Type == FcsRecordType.Item || field is "icon" or "GUI" ? _assets.FindInGroup(name, "Icons") : null) is not { } path && (path = _assets.Find(name)!) is null) return;

        // A texture's alpha is its gloss or a mask, but a sprite's or an icon's is its shape.
        bool shaped = field is "icon" or "GUI" or "grass sprite" or "leaves texture" || record.Type == FcsRecordType.WildlifeBirds;
        Add(entries, field, $"texture|{_assets.Relative(path).ToLowerInvariant()}|{shaped}", "t", to =>
        {
            try
            {
                var image = Texture.Read(path, TextureSize);
                if (!shaped) for (int i = 3; i < image.Pixels.Length; i += 4) image.Pixels[i] = 255;
                new Picture(image.Pixels, image.Width, image.Height).Save(to);
            }
            catch (Exception e) { Console.WriteLine($"texture {name}: {e.Message}"); }
        });
    }

    IEnumerable<Placed> Place(string mesh, Matrix4x4 transform, Func<OgreSubMesh, SurfaceMaterial?> look) =>
        _meshes.Get(mesh).Select(part => new Placed(part, transform, look(part.Source)));

    void Draw(string path, Func<List<Placed>> scene, AngleKind kind)
    {
        try
        {
            var placed = scene();
            if (placed.Count > 0) _renderer.Draw(placed, Size, AngleOf.Scene(kind, placed))?.Save(path);
        }
        catch (Exception e) { Console.WriteLine($"{Path.GetFileName(path)}: {e}"); }
    }

    /// <summary>
    /// The engine's own material choice. Its steps for one record are private there, so they are called by name.
    /// </summary>
    sealed class Looks(GameDatabase db, AssetLocator assets)
    {
        readonly MaterialResolver _resolver = new(db, assets.Materials, assets);
        readonly MethodInfo _fromRecord = Method("FromRecord"), _leaf = Method("Leaf"), _fromScript = Method("FromScript");
        readonly ConcurrentDictionary<(string, string), SurfaceMaterial?> _known = new();

        static MethodInfo Method(string name) => typeof(MaterialResolver).GetMethod(name, BindingFlags.NonPublic | BindingFlags.Instance)
            ?? throw new MissingMethodException(nameof(MaterialResolver), name);

        SurfaceMaterial? First(MethodInfo method, params object[] arguments) =>
            ((IEnumerable<SurfaceMaterial>)method.Invoke(_resolver, arguments)!).FirstOrDefault(m => m.Diffuse is not null && assets.Find(m.Diffuse) is not null);

        /// <summary>The record's first look for the model its field names; null: it gives none.</summary>
        public SurfaceMaterial? Of(GameRecord record, string field) =>
            _known.GetOrAdd((record.StringId, field), _ => record.Type == FcsRecordType.FarmPart ? Farm(record) : First(_fromRecord, record, field) is { } m ? m with { Description = "" } : null);

        /// <summary>A crop's: its material with the leaves cut out, which its record does not say.</summary>
        SurfaceMaterial? Farm(GameRecord plant) => plant.GetReferences("material").Select(r => db.Find(r.TargetStringId))
            .Where(r => r?.Type == FcsRecordType.MaterialSpec).Select(r => BuildingMaterial.FromFarmSpec(r!) with { Description = "" }).FirstOrDefault();

        /// <summary>The record's own look, else the model's script material, else any record's that uses the model.</summary>
        public SurfaceMaterial? Own(GameRecord record, string field, string mesh, OgreSubMesh sub) =>
            Of(record, field) ?? Script(sub) ?? _resolver.Candidates(mesh, sub).FirstOrDefault();

        SurfaceMaterial? Script(OgreSubMesh sub) => (SurfaceMaterial?)_fromScript.Invoke(_resolver, [sub.MaterialName]);

        /// <summary>A building piece's look: the material the building gives it, else its own.</summary>
        public SurfaceMaterial? Placed(PlacedMesh piece, OgreSubMesh sub) =>
            (piece.Material is { } spec ? First(_leaf, spec) : null) ?? Own(piece.Source, "phs or mesh", piece.MeshPath, sub);
    }
}

enum AngleKind { Building, Thing, Worn, Flat }

/// <summary>
/// Which side of a thing is shown.
/// </summary>
static class AngleOf
{
    public const AngleKind Building = AngleKind.Building;

    public static AngleKind Kind(FcsRecordType type) => type switch
    {
        FcsRecordType.Armour or FcsRecordType.Attachment or FcsRecordType.CharacterPhysicsAttachment or FcsRecordType.LimbReplacement => AngleKind.Worn,
        FcsRecordType.Weapon or FcsRecordType.Crossbow or FcsRecordType.GunData => AngleKind.Flat,
        FcsRecordType.Item or FcsRecordType.Container or FcsRecordType.NestItem or FcsRecordType.MapItem => AngleKind.Thing,
        _ => AngleKind.Building,
    };

    public static Angle Scene(AngleKind kind, IReadOnlyList<Placed> scene)
    {
        if (kind == AngleKind.Worn) return new Angle(25, 6);

        var min = new Vector3(float.MaxValue);
        var max = new Vector3(float.MinValue);
        foreach (var p in scene)
            foreach (var v in p.Part.Positions)
            {
                var w = Vector3.Transform(v, p.Transform);
                (min, max) = (Vector3.Min(min, w), Vector3.Max(max, w));
            }
        var size = max - min;
        if (kind == AngleKind.Flat)
        {
            // Its broad side.
            if (size.X <= size.Y && size.X <= size.Z) return new Angle(78, 8);
            return size.Y <= size.Z ? new Angle(12, 74) : new Angle(12, 8);
        }

        float yaw = size.X >= size.Z ? 30 : 60;
        bool low = size.Y < 0.2f * MathF.Max(size.X, size.Z);
        return new Angle(yaw, low ? 42 : kind == AngleKind.Thing ? 26 : 20);
    }
}
