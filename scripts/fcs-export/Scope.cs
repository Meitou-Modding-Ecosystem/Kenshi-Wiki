using Meitou.Content;
using Meitou.Data;

namespace KenshiWiki.FcsExport;

/// <summary>Which records get pictures: all of the base game, or with <c>--mod</c> only those a mod defines or changes.</summary>
static class Scope
{
    /// <summary>The mod's file name, or null for the base game.</summary>
    static string? s_modFile;

    /// <summary>Whether <paramref name="record"/> is drawn.</summary>
    public static bool Wanted(GameRecord record) => s_modFile is null || record.DefinedBy == s_modFile || record.ModifiedBy.Contains(s_modFile);

    /// <summary>Loads <paramref name="mod"/> after the base game, and nothing else, by a mods.cfg that lists only it (asset lookup reads it too).</summary>
    public static void UseMod(string mod)
    {
        string cfg = Path.Combine(Path.GetTempPath(), "kenshi-wiki-mods.cfg");
        File.WriteAllText(cfg, mod + ".mod\n"); // mods.cfg names files: a line without ".mod" is skipped
        ModList.UseModsCfg(cfg);
        s_modFile = mod + ".mod";
    }
}
