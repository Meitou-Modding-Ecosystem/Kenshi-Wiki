using Meitou.Content;
using Meitou.Data;
using Meitou.Data.Characters;
using Meitou.Data.Fcs;
using Meitou.Data.Ogre;
using Meitou.Game.Rendering.Characters;
using Meitou.Game.Rendering.Frame;
using Meitou.Simulation;
using Meitou.Simulation.Population;

namespace KenshiWiki.FcsExport;

/// <summary>
/// Draws people and animals whole, as the game dresses and poses them, on the engine's character stage.
/// </summary>
static class CharacterPictures
{
    /// <summary>One picture: the file's name and the look to draw.</summary>
    sealed record Job(string Id, string Record, string? Faction, string? Race, IReadOnlyList<CharacterPose> Pose, string? Wearer = null);

    public static void Run(GameInstall install, GameDatabase db, string output, int part, int parts, string? only)
    {
        Directory.CreateDirectory(output);
        var assets = new AssetLocator(install);
        var looks = new GeneratedAppearances(db, install.Root);
        var jobs = Jobs(db).Where(j => (only is null || j.Id == only) && db.Find(j.Id) is { } r && Scope.Wanted(r)).Where((_, i) => i % parts == part)
            .Where(j => !File.Exists(Path.Combine(output, Names.File(j.Id)))).ToList();

        using var stage = new CharacterStage(install, db, assets);
        foreach (var job in jobs)
        {
            CharacterAppearance? look = null;
            try { look = Look(looks, job); }
            catch (Exception e) { Console.WriteLine($"no look: {job.Id} {e.Message}"); }
            if (look is null) { Console.WriteLine($"no look: {job.Id}"); continue; }

            var picture = stage.Whole(look, job.Pose);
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
        // A race the plain character cannot be (a robot body with women only, say) is shown on the first character of that race instead.
        var wearers = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var c in db.OfType(FcsRecordType.Character).OrderBy(c => c.StringId, StringComparer.Ordinal))
            foreach (var race in c.GetReferences("race")) wearers.TryAdd(race.TargetStringId, c.StringId);
        // A race nothing is born as takes a character or animal whose race has the same body model.
        var byBody = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var c in db.OfType(FcsRecordType.Character).Concat(db.OfType(FcsRecordType.AnimalCharacter)).OrderBy(c => c.StringId, StringComparer.Ordinal))
            foreach (var race in c.GetReferences("race"))
                if (db.Find(race.TargetStringId) is { } r && r.GetPath("male mesh") is { Length: > 0 } body) byBody.TryAdd(body, c.StringId);
        foreach (var r in db.OfType(FcsRecordType.Race))
            if (!wearers.ContainsKey(r.StringId) && r.GetPath("male mesh") is { Length: > 0 } body && byBody.TryGetValue(body, out var who)) wearers[r.StringId] = who;
        foreach (var r in db.OfType(FcsRecordType.Race).Where(r => !animalRaces.Contains(r.StringId)))
            yield return new Job(r.StringId, PlainCharacter, null, r.StringId, stand, wearers.GetValueOrDefault(r.StringId));

        // A mod's own animal race (a colour, a tame kind) is often one of several an animal may be born as: it is drawn as the first animal that lists
        // it, in that race, as the base game's animal picture shows only one of them.
        if (Scope.Drawing)
        {
            var drawn = new HashSet<string>(StringComparer.Ordinal);
            foreach (var a in db.OfType(FcsRecordType.AnimalCharacter).OrderBy(a => a.StringId, StringComparer.Ordinal))
                foreach (var race in a.GetReferences("race").Select(r => r.TargetStringId))
                    if (db.Find(race) is { } r && Scope.Own(r) && drawn.Add(race)) yield return new Job(race, a.StringId, null, race, Idle(db, a));
        }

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

        // Shown as a man; a race with women only (single gender) as a woman; else on a character of that race, dressed as the game dresses it.
        CharacterAppearance? Of(string record, bool female)
        {
            try { return looks.Create(record, null, seed, null, new SpawnOptions { Female = female, RaceOverrides = [new RaceWeight(job.Race, 1)] }); }
            catch (Exception) { return null; }
        }
        return Of(job.Record, false) ?? Of(job.Record, true) ?? (job.Wearer is { } w ? Of(w, false) ?? Of(w, true) ?? looks.Create(w, null, seed) : null);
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
}
