using System.Numerics;
using System.Reflection;
using System.Text.Json;
using Meitou.Content;
using Meitou.Data;
using Meitou.Data.Characters;
using Meitou.Data.Fcs;
using Meitou.Data.Ogre;
using Meitou.Game.Rendering.Characters;
using Meitou.Game.Rendering.Frame;

namespace KenshiWiki.FcsExport;

/// <summary>
/// Draws each head on a bare body of the races that have it: a HEAD record is only textures, the model is the body's.
/// <c>heads.json</c> lists each head's pictures.
/// </summary>
static class HeadPictures
{
    /// <summary>A body a head is drawn on.</summary>
    sealed record Wearer(GameRecord Race, bool Female);

    public static void Run(GameInstall install, GameDatabase db, string output, string? only)
    {
        Directory.CreateDirectory(output);
        CharacterPose[] stand = [new CharacterPose("idle_stand_relax", 0.35f, 1)];
        using var stage = new CharacterStage(install, db, new AssetLocator(install));

        var made = new SortedDictionary<string, List<object>>(StringComparer.Ordinal);
        foreach (var head in db.OfType(FcsRecordType.Head).Where(h => h.GetPath("texture map").Length > 0 && (only is null || h.StringId == only) && Scope.Wanted(h)))
        {
            var wearers = Wearers(db, head);
            var pictures = made[head.StringId] = [];
            foreach (var wearer in wearers)
            {
                var drawn = stage.Head(Look(install, db, head, wearer), stand, 0.5f, MathF.PI / 2);
                foreach (var (picture, side) in drawn.Zip(["", ", from the side"]))
                {
                    if (picture.Bounds() is null) { Console.WriteLine($"empty: {head.StringId} {wearer.Race.Name}"); continue; }
                    string file = Names.File($"{head.StringId}-{pictures.Count}");
                    picture.Save(Path.Combine(output, file));
                    pictures.Add(new { field = $"Head of a {wearer.Race.Name.Trim()}{side}", file });
                }
            }
            Console.WriteLine($"{head.Name}: {string.Join(", ", wearers.Select(w => w.Race.Name))}");
        }
        File.WriteAllText(Path.Combine(output, "heads.json"), JsonSerializer.Serialize(made));
    }

    /// <summary>
    /// The bodies to draw a head on: one for each different body model among the races that list it, the race most entries link to first. A head no race
    /// lists goes on the body of the listed one whose name is most like its own (HumanFemale03nth: HumanFemale03's).
    /// </summary>
    static List<Wearer> Wearers(GameDatabase db, GameRecord head)
    {
        var links = db.Records.Values.SelectMany(r => r.GetReferences("race")).GroupBy(r => r.TargetStringId).ToDictionary(g => g.Key, g => g.Count());
        List<Wearer> found = [];
        foreach (var race in db.OfType(FcsRecordType.Race).Where(r => HasHead(db, r)).OrderByDescending(r => links.GetValueOrDefault(r.StringId)).ThenBy(r => r.StringId, StringComparer.Ordinal))
            foreach (bool female in (bool[])[false, true])
                if (race.GetReferences(female ? "heads female" : "heads male").Any(r => r.TargetStringId == head.StringId)) found.Add(new Wearer(race, female));

        if (found.Count == 0)
        {
            var listed = db.Records.Values.Where(r => r.Type == FcsRecordType.Race).SelectMany(r => r.GetReferences("heads male").Concat(r.GetReferences("heads female")))
                .Select(r => db.Find(r.TargetStringId)).OfType<GameRecord>().Distinct();
            var kin = listed.OrderByDescending(h => h.Name.Zip(head.Name).TakeWhile(c => c.First == c.Second).Count()).ThenBy(h => h.StringId, StringComparer.Ordinal).First();
            return Wearers(db, kin)[..1];
        }
        return [.. found.DistinctBy(w => w.Race.GetPath(w.Female && !w.Race.GetBool("single gender") ? "female mesh" : "male mesh").ToLowerInvariant())];
    }

    /// <summary>The No-Head skeletons list a head, but have none.</summary>
    static bool HasHead(GameDatabase db, GameRecord race) => race.GetReferences("combat anatomy").Any(p => db.Find(p.TargetStringId)?.Name.Contains("Head") == true);

    /// <summary>The race's body with no clothes and no hair, its face not shaped, the middle of its skin colours and the head's textures.</summary>
    static CharacterAppearance Look(GameInstall install, GameDatabase db, GameRecord head, Wearer wearer)
    {
        var look = CharacterAppearance.Build(db, install.Root, wearer.Race.StringId, new CharacterOptions { Female = wearer.Female, Naked = true, Shaved = true });
        Set(nameof(CharacterAppearance.Head), head);
        string limits = Path.Combine(install.Root, wearer.Race.GetPath("editor limits").Replace('\\', '/'));
        if (File.Exists(limits) && AppearanceLimits.Read(limits, look.Female, 0)?.Colours.FirstOrDefault(c => c.Name == "Skin Tone") is { } skin)
            Set(nameof(CharacterAppearance.SkinToneParameter), Vector3.One - skin.ColourAt(skin.Mid));
        return look;

        void Set(string property, object value) => typeof(CharacterAppearance).GetProperty(property, BindingFlags.Public | BindingFlags.Instance)!.SetValue(look, value);
    }
}
