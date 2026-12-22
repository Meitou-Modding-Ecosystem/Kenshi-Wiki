using System.Numerics;
using Meitou.Content;
using Meitou.Data;
using Meitou.Data.Characters;
using Meitou.Data.Fcs;
using Meitou.Data.Ogre;
using Meitou.Game.Rendering.Characters;
using Meitou.Game.Rendering.Frame;
using Meitou.Game.Rendering.Gpu;
using Meitou.Game.Rendering.Gpu.Core;
using Meitou.Game.Rendering.Post;
using Meitou.Simulation;
using Meitou.Simulation.Population;

namespace KenshiWiki.FcsExport;

/// <summary>
/// Draws people and animals whole, as the game dresses and poses them, on the engine's character stage.
/// </summary>
static class CharacterPictures
{
    /// <summary>One picture: the file's name and the look to draw.</summary>
    sealed record Job(string Id, string Record, string? Faction, string? Race, IReadOnlyList<CharacterPose> Pose);

    const int Size = 640;

    public static void Run(GameInstall install, GameDatabase db, string output, int part, int parts, string? only)
    {
        Directory.CreateDirectory(output);
        var assets = new AssetLocator(install);
        var looks = new GeneratedAppearances(db, install.Root);
        var jobs = Jobs(db).Where(j => only is null || j.Id == only).Where((_, i) => i % parts == part)
            .Where(j => !File.Exists(Path.Combine(output, Names.File(j.Id)))).ToList();

        using var device = VulkanDevice.Create(new VulkanDeviceOptions { Validation = false });
        using var ctx = new GpuContext(device);
        List<CharacterInstance> shown = [];
        using var characters = new CharacterRenderer(ctx, install, db, assets) { LoadBudget = 0 };
        characters.Source = list => { foreach (var c in shown) list.Add(c); };
        characters.Look = PreviewLook.Of(new PostOptions()) with { Enhanced = true, Supersample = 2, Studio = true };

        long key = 1;
        foreach (var job in jobs)
        {
            CharacterAppearance? look = null;
            try { look = Look(looks, job); }
            catch (Exception e) { Console.WriteLine($"no look: {job.Id} {e.Message}"); }
            if (look is null) { Console.WriteLine($"no look: {job.Id}"); continue; }

            key++;
            shown = [new CharacterInstance(key, look, Vector3.Zero, 0, job.Pose) { Hidden = true, FullRateAnimation = true, IsPlayer = true }];
            var picture = Draw(ctx, characters, key);
            if (picture is null) { Console.WriteLine($"empty: {job.Id}"); continue; }
            picture.Save(Path.Combine(output, Names.File(job.Id)));
        }
        Console.WriteLine($"{jobs.Count} characters, part {part}");
    }

    static IEnumerable<Job> Jobs(GameDatabase db)
    {
        CharacterPose[] stand = [new CharacterPose("idle_stand_relax", 0.35f, 1)];
        foreach (var a in db.OfType(FcsRecordType.AnimalCharacter)) yield return new Job(a.StringId, a.StringId, null, null, Idle(db, a));

        // A race of people is shown on a character who wears nothing of their own; an animal's race takes the animal's picture (Pictures).
        var animalRaces = db.OfType(FcsRecordType.AnimalCharacter).SelectMany(a => a.GetReferences("race")).Select(r => r.TargetStringId).ToHashSet();
        foreach (var r in db.OfType(FcsRecordType.Race).Where(r => !animalRaces.Contains(r.StringId)))
            yield return new Job(r.StringId, PlainCharacter, null, r.StringId, stand);

        var factions = Factions(db);
        foreach (var c in db.OfType(FcsRecordType.Character))
            yield return new Job(c.StringId, c.StringId, factions.GetValueOrDefault(c.StringId), null, stand);
    }

    /// <summary>Barefoot and bare-chested in the game's data: a race's body shows.</summary>
    const string PlainCharacter = "20083-Dialogue.mod";

    static CharacterAppearance? Look(GeneratedAppearances looks, Job job)
    {
        int seed = unchecked((int)Rng.StableHash(job.Id));
        if (job.Race is null) return looks.Create(job.Record, job.Faction, seed);

        var options = new SpawnOptions { Female = false, RaceOverrides = [new RaceWeight(job.Race, 1)] };
        return looks.Create(job.Record, null, seed, null, options);
    }

    /// <summary>Each character's faction, whose colours it wears: its own, else that of the first squad template that fields it.</summary>
    static Dictionary<string, string> Factions(GameDatabase db)
    {
        var found = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var c in db.OfType(FcsRecordType.Character))
            if (c.GetReferences("faction") is [var own, ..]) found[c.StringId] = own.TargetStringId;
        foreach (var squad in db.OfType(FcsRecordType.SquadTemplate).OrderBy(s => s.StringId, StringComparer.Ordinal))
        {
            if (squad.GetReferences("faction") is not [var faction, ..]) continue;
            foreach (string list in (string[])["leader", "squad", "squad2", "choosefrom list"])
                foreach (var member in squad.GetReferences(list)) found.TryAdd(member.TargetStringId, faction.TargetStringId);
        }
        return found;
    }

    static CharacterPose[] Idle(GameDatabase db, GameRecord animal)
    {
        var clip = animal.GetReferences("animations").Select(r => db.Find(r.TargetStringId))
            .FirstOrDefault(r => r is not null && r.GetBool("idle"));
        string? name = clip?.GetString("anim name");
        return string.IsNullOrEmpty(name) ? [] : [new CharacterPose(name, 0.35f, 1)];
    }

    static Picture? Draw(GpuContext ctx, CharacterRenderer characters, long key)
    {
        // Wide first, to find how much of the frame the body takes; then again with the camera's lens set to it.
        float distance = 60, field = 0.9f;
        Picture? wide = null;
        for (int attempt = 0; attempt < 4; attempt++)
        {
            wide = Frame(ctx, characters, key, distance, field, 256);
            if (wide.Bounds() is not { } b) return null;
            if (b.X > 1 && b.Y > 1 && b.Right < 255 && b.Bottom < 255) break;
            distance *= 2;
        }
        var box = wide!.Bounds()!.Value;
        // The stage's camera looks at a fixed point: the lens takes in the box's farthest edge from the middle.
        float half = new[] { 128 - box.X, box.Right - 128, 128 - box.Y, box.Bottom - 128 }.Max() / 128f;
        float tight = 2 * MathF.Atan(MathF.Tan(field / 2) * MathF.Min(half * 1.06f, 1));
        return Frame(ctx, characters, key, distance, tight, Size).Trimmed(6);
    }

    static Picture Frame(GpuContext ctx, CharacterRenderer characters, long key, float distance, float field, int size)
    {
        characters.StageRequest = new EditorStageRequest(key, size, size, Yaw: 0.45f, Elevation: 0.1f, distance, Head: false, field, ShiftX: 0);
        for (int frame = 0, ready = 0; frame < 200; frame++)
        {
            ctx.BeginFrame();
            characters.SetView(size, size, field);
            characters.Update(Vector3.Zero);
            characters.DrawStage();
            characters.ResolveStage();
            ctx.Finish();
            if (!characters.ContentPending && ++ready > 1) break;
        }
        var texture = characters.StageTexture!.Value.Texture;
        return Picture.FromBottomUp(ctx.ReadBack(texture, 4), size, size);
    }
}
