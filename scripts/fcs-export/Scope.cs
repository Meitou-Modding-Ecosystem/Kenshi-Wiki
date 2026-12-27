using Meitou.Content;
using Meitou.Data;

namespace KenshiWiki.FcsExport;

/// <summary>Which records get pictures: all of the base game, or with <c>--mod</c> only those the named mods define or change.</summary>
static class Scope
{
    /// <summary>The drawn mods' file names, or null for the base game.</summary>
    static HashSet<string>? s_modFiles;

    /// <summary>Whether <paramref name="record"/> is drawn.</summary>
    public static bool Wanted(GameRecord record) =>
        s_modFiles is null || s_modFiles.Contains(record.DefinedBy) || record.ModifiedBy.Any(s_modFiles.Contains);

    /// <summary>Whether only some mods are drawn (<c>--mod</c>).</summary>
    public static bool Drawing => s_modFiles is not null;

    /// <summary>Whether <paramref name="record"/> is made in a drawn mod, not only changed by it.</summary>
    public static bool Own(GameRecord record) => s_modFiles is not null && s_modFiles.Contains(record.DefinedBy);

    /// <summary>
    /// Loads <paramref name="under"/> and then <paramref name="mods"/> after the base game, and nothing else, by a mods.cfg that lists only them (asset
    /// lookup reads it too). Only what <paramref name="mods"/> define or change is drawn.
    /// </summary>
    public static void UseMods(IReadOnlyList<string> mods, IReadOnlyList<string> under)
    {
        string cfg = Path.Combine(Path.GetTempPath(), "kenshi-wiki-mods.cfg");
        File.WriteAllLines(cfg, [.. under.Concat(mods).Select(mod => mod + ".mod")]); // mods.cfg names files: a line without ".mod" is skipped
        ModList.UseModsCfg(cfg);
        s_modFiles = [.. mods.Select(mod => mod + ".mod")];
    }
}
