using System.Text.Json;
using Meitou.Content;
using Meitou.Data;
using Meitou.Data.Fcs;
using Meitou.Data.Gameplay;
using Meitou.Data.Ogre;
using Meitou.Data.Textures;
using Meitou.Game.Rendering.Characters;
using Meitou.Game.Rendering.Gpu;
using Meitou.Game.Rendering.Gpu.Core;

namespace KenshiWiki.FcsExport;

/// <summary>
/// <c>meitou-tools weapons &lt;folder&gt; [id]</c>: each wanted weapon with a blade model, out of its sheath, drawn as the game draws its inventory
/// icon, with the blade of <see cref="DefaultMaker"/>'s <see cref="DefaultModel"/>. A weapon's finish comes from whoever makes it, so one finish
/// for all keeps them comparable; each variant is marked <c>assumed</c> and the viewer says whose finish it is. Writes the PNGs and
/// <c>icons.json</c> in the format of MeitouClient's <c>icons</c> command.
/// </summary>
static class WeaponPictures
{
    /// <summary>The finish every weapon is shown with: the base game's mid-grade blade, Ancient's Mid-Grade Salvage.</summary>
    public const string DefaultMaker = "917-gamedata.base", DefaultModel = "Mid-Grade Salvage";

    /// <summary>Frames without a new icon after which the run stops waiting (the renderer gives up on missing textures after 300).</summary>
    const int StallFrames = 400;

    sealed record Variant(string Manufacturer, string Model, string ModelName, string File, bool Complete, bool Assumed);
    sealed record Entry(string StringId, string Name, string Type, string? File, bool Complete, IReadOnlyList<Variant>? Variants);
    sealed record Wanted(IconKey Key, string Manufacturer, bool Assumed);

    public static void Run(GameInstall install, GameDatabase db, string output, string? only)
    {
        Directory.CreateDirectory(output);
        var weapons = db.OfType(FcsRecordType.Weapon)
            .Where(r => Scope.Wanted(r) && (only is null || r.StringId == only) && ItemIcons.Renders(r) && ItemIconStyle.MeshOf(r).Length > 0)
            .OrderBy(r => r.StringId, StringComparer.Ordinal).ToList();
        var fallback = DefaultModelOf(db);
        var wanted = weapons.ToDictionary(r => r.StringId, r => WantedOf(db, r, fallback));
        var assets = new AssetLocator(install);
        var complete = Draw(install, db, assets, [.. wanted.Values.SelectMany(w => w).Select(w => w.Key).Distinct()], output);

        var entries = new List<Entry>();
        foreach (var weapon in weapons)
        {
            var variants = wanted[weapon.StringId].Where(w => File.Exists(Path.Combine(output, FileName(w.Key))))
                .Select(w => new Variant(w.Manufacturer, w.Key.Material, db.Find(w.Key.Material)?.Name ?? "", FileName(w.Key), complete.Contains(w.Key), w.Assumed)).ToList();
            entries.Add(new(weapon.StringId, weapon.Name, weapon.Type.ToString(), variants.FirstOrDefault()?.File, variants.FirstOrDefault()?.Complete ?? false,
                variants.Count > 0 ? variants : null));
        }
        var options = new JsonSerializerOptions { WriteIndented = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase };
        File.WriteAllText(Path.Combine(output, "icons.json"), JsonSerializer.Serialize(entries, options));
        if (fallback is null) throw new InvalidOperationException($"No {DefaultModel} model listed by {DefaultMaker}.");
        Console.WriteLine($"{entries.Count(e => e.File is not null)} of {entries.Count} weapons drawn.");
        foreach (var e in entries.Where(e => e.File is null)) Console.WriteLine($"  not drawn: {e.StringId} {e.Name}");
    }

    /// <summary>The default model's MATERIAL_SPECS_WEAPON as the default manufacturer lists it.</summary>
    static (string Maker, string Model)? DefaultModelOf(GameDatabase db)
    {
        if (db.Find(DefaultMaker) is not { } maker) return null;
        foreach (var model in maker.GetReferences("weapon models"))
            if (db.Find(model.TargetStringId) is { Type: FcsRecordType.MaterialSpecsWeapon } spec && spec.Name == DefaultModel) return (maker.Name, spec.StringId);
        return null;
    }

    /// <summary>The weapon in the default model: every weapon is shown with the same finish, so pictures compare and none is a scabbard.</summary>
    static List<Wanted> WantedOf(GameDatabase db, GameRecord weapon, (string Maker, string Model)? fallback) =>
        fallback is { } f ? [new(new IconKey(weapon.StringId, f.Model), f.Maker, true)] : [];
    /// <summary>The game's name for a saved picture of <paramref name="key"/>.</summary>
    static string FileName(IconKey key) => string.Join('.', new[] { key.Record, key.Material, key.Colour }.Where(part => part.Length > 0)) + ".png";

    /// <summary>Draws the icons headless, writing each once complete; after <see cref="StallFrames"/> frames with none new, writes what is shown.</summary>
    static HashSet<IconKey> Draw(GameInstall install, GameDatabase db, AssetLocator assets, IReadOnlyList<IconKey> keys, string output)
    {
        using var device = VulkanDevice.Create(new VulkanDeviceOptions { Validation = false });
        using var ctx = new GpuContext(device);
        using var characters = new CharacterRenderer(ctx, install, db, assets) { LoadBudget = 0, EnhancedIcons = true };
        var written = new HashSet<IconKey>();
        for (int stalled = 0; written.Count < keys.Count && stalled < StallFrames;)
        {
            ctx.BeginFrame();
            foreach (var key in keys) characters.TryGetIcon(key, out _);
            characters.Update(default);
            characters.DrawIcons();
            ctx.Finish();
            int before = written.Count;
            Write(ctx, characters, keys.Where(characters.IconComplete), written, output);
            stalled = written.Count > before ? 0 : stalled + 1;
        }
        Write(ctx, characters, keys, written, output);
        Console.Error.WriteLine($"{written.Count}/{keys.Count} weapon icons");
        return [.. keys.Where(characters.IconComplete)];
    }

    static void Write(GpuContext ctx, CharacterRenderer characters, IEnumerable<IconKey> keys, HashSet<IconKey> written, string output)
    {
        foreach (var key in keys)
        {
            if (written.Contains(key) || !characters.TryGetIcon(key, out var icon)) continue;
            var (w, h) = (icon.Texture.Desc.Width, icon.Texture.Desc.Height);
            var pixels = ctx.ReadBack(icon.Texture, 4);
            // The renderer's targets hold rows bottom first; a PNG top first.
            var flipped = new byte[pixels.Length];
            int row = w * 4;
            for (int y = 0; y < h; y++) pixels.AsSpan((h - 1 - y) * row, row).CopyTo(flipped.AsSpan(y * row));
            PngWriter.Write(Path.Combine(output, FileName(key)), w, h, flipped);
            written.Add(key);
        }
    }
}
