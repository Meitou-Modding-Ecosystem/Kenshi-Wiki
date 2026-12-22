using System.Numerics;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using Meitou.Settings;
using Meitou.Game;
using Meitou.Game.Host;
using Meitou.Game.Host.Input;
using Meitou.Game.Rendering.Frame;
using Meitou.Game.Settings;

// Writes every row of the game's settings window with its default and choices: meitou-tools <game version> <output.json>
if (args is not [var version, var output])
{
    Console.Error.WriteLine("Usage: meitou-tools <game version> <output.json>");
    return 1;
}

var pages = new List<Page>();
var schema = LauncherSchema.Create();
foreach (var section in schema.Sections)
    pages.Add(new(section.Name == "Display" ? section.Name : "Graphics", section.Name, GraphicsRows.Of(section)));

// The launcher cannot list the computer's own, so its schema leaves these two rows to the game's Display page.
pages[0].Rows.AddRange(
[
    new("Resolution", SettingsMenu.ResolutionHint, "Automatic", ["Automatic", "Each size the monitor offers"]),
    new(SettingsMenu.GpuName, SettingsMenu.GpuHint, "Automatic", ["Automatic", "Each graphics card in the computer"]),
]);

var menu = new MenuRows();
pages.Add(new("Interface", "Interface", menu.Of((g, rows) => g.InterfaceRows(rows))));
pages.Add(new("Controls", "Controls", menu.Of((g, rows) => g.ControlsRows(rows))));
pages.Add(new("Advanced", "Advanced", menu.Of((g, rows) => g.AdvancedRows(rows))));
pages.Add(new("Audio", "Audio", menu.Of((g, rows) => g.AudioRows(rows))));
pages.Add(new("Gameplay", "Gameplay", menu.Of((g, rows) => g.GameplayRows(rows))));
pages.Add(new("Fixes", "Fixes", menu.Of((g, rows) => g.FixesRows(rows))));

var options = new JsonSerializerOptions(JsonSerializerDefaults.Web)
{
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    WriteIndented = true,
    IndentSize = 1,
};
var export = new Export(version, [.. QualityTiers.PresetChoices.SkipLast(1)], QualityTiers.DefaultPreset, pages);
File.WriteAllText(output, JsonSerializer.Serialize(export, options) + "\n");
Console.WriteLine($"{pages.Sum(p => p.Rows.Count)} settings on {pages.Count} pages");
return 0;

/// <summary>
/// The whole export: the game version it was read from, the quality presets' names and every page.
/// </summary>
sealed record Export(string Version, string[] Presets, string DefaultPreset, List<Page> Pages);

/// <summary>
/// One page or Graphics tab of the settings window.
/// </summary>
sealed record Page(string Menu, string Name, List<Row> Rows);

/// <summary>
/// One setting: what the window says about it, its default, what it can be set to, how the original game has it where the window knows,
/// its value at each quality preset when the presets change it, and the setting it only shows under.
/// </summary>
sealed record Row(string Name, string About, string Default, string[]? Choices = null, string[]? Range = null, string? Original = null,
    string[]? Presets = null, string? Under = null, string? Impact = null, bool VulkanOnly = false);

/// <summary>
/// The Display and Graphics rows, from the schema the game writes for its launcher.
/// </summary>
static class GraphicsRows
{
    static readonly int[] Tiers = [.. Enumerable.Range(0, QualityTiers.PresetChoices.Count - 1)];

    public static List<Row> Of(SettingsSection section) => [.. section.Settings.Select(RowOf)];

    static Row RowOf(SettingDescription s)
    {
        float[] tiers = [.. Tiers.Select(t => TierValue(s, t))];
        string[] texts = [.. tiers.Select(v => Text(s, v))];
        bool set = texts.Distinct().Count() > 1;
        bool toggle = s.Kind == SettingKind.Toggle;
        return new(s.Name, s.Description ?? "",
            set ? texts[QualityTiers.HighPreset] : Text(s, s.Shown),
            toggle ? [Text(s, 0), Text(s, 1)] : s.Labels is { Length: > 0 } labels ? labels : null,
            toggle || s.Labels is { Length: > 0 } ? null : [Text(s, s.Min), Text(s, s.Max)],
            Presets: set ? texts : null, Impact: s.Impact, VulkanOnly: s.Renderer == "vulkan");
    }

    /// <summary>
    /// A value as the launcher shows it: the side's or choice's name, the text of a slider's end, or the number with its unit.
    /// </summary>
    static string Text(SettingDescription s, float value)
    {
        if (s.Kind == SettingKind.Toggle) return Side(value > 0 ? s.On : s.Off);
        if (s.Labels is { Length: > 0 } labels) return labels[(int)value];
        if (s.OffBelow is { } off && value <= off) return s.OffText;
        return (value * s.Scale).ToString(s.Format is "0" ? "#,0" : s.Format, System.Globalization.CultureInfo.InvariantCulture)
            + (s.Suffix == " %" ? "%" : s.Suffix);
    }

    /// <summary>
    /// A switch's side: the look's name with what it amounts to in brackets, or just On.
    /// </summary>
    static string Side(string text) => text is "Meitou: on" ? "On" : text.Split(": ", 2) is [var look, var what] ? $"{look} ({what})" : text;

    /// <summary>
    /// A setting's value at a quality preset with the Meitou look, on a card with ray tracing, as the game's settings menu applies it.
    /// </summary>
    static float TierValue(SettingDescription s, int tier)
    {
        if (s.Key.StartsWith(SettingsMenu.SwitchKeyPrefix, StringComparison.Ordinal))
            return SwitchAt(s.Key[SettingsMenu.SwitchKeyPrefix.Length..], s.Shown > 0, tier) ? 1 : 0;

        if (Array.IndexOf(WorldFrame.ChoiceSliders, s.Key) is var choice and >= 0)
        {
            bool first = SwitchAt(WorldFrame.ChoiceDrivenSwitches[choice * 2], true, tier);
            bool second = first && SwitchAt(WorldFrame.ChoiceDrivenSwitches[choice * 2 + 1], false, tier);
            // The sun's choice has one step more, the original's shadows; Low turns the shadow distance to nothing, which is Off.
            return first ? (choice == 0 ? 2 : 1) + (second ? 1 : 0) : 0;
        }

        if (tier == QualityTiers.LowPreset)
        {
            if (s.Key == WorldFrame.ParticleSliders[0]) return 1;
            if (s.Key == WorldFrame.UpscalerSliders[0]) return 0;
            if (s.Key == WorldFrame.UpscalerSliders[1]) return WorldOptions.LowEndRenderScale;
        }

        return QualityTiers.PresetSliders.FirstOrDefault(p => p.Label == s.Key) is { } preset ? SliderAt(preset, s, tier) : s.Shown;
    }

    static bool SwitchAt(string label, bool start, int tier)
    {
        if (tier == QualityTiers.LowPreset && QualityTiers.LowOffSwitches.Concat(QualityTiers.LowOffToggles).Contains(label)) return false;
        return QualityTiers.PresetToggles.FirstOrDefault(p => p.Label == label) is { } preset ? QualityTiers.SwitchTarget(preset, start, tier) : start;
    }

    static float SliderAt(QualityTiers.PresetSlider p, SettingDescription s, int tier)
    {
        if (QualityTiers.TableValue(p, tier) is not { } factor) return s.Shown;
        if (float.IsNegativeInfinity(factor)) return s.Min;
        bool share = tier != QualityTiers.HighPreset && (p.Scale || p.Mode is not null) && !(tier == QualityTiers.LowPreset && p.LowFixed);
        return Math.Clamp(share && factor != p.High ? s.Shown * factor : factor, s.Min, s.Max);
    }
}

/// <summary>
/// The rows the settings window makes itself, on a fresh install's settings, with the rows other settings hide.
/// </summary>
sealed class MenuRows
{
    /// <summary>
    /// The settings that show more rows, each with what shows them; the rows that appear are listed under it.
    /// </summary>
    static readonly (string Name, Action<UserConfig> Show)[] Parents =
    [
        ("Big head mode", c => c.BigHeadMode = true),
        ("Follow camera offset", c => c.FollowCameraOffset = true),
        ("Hardware mouse", c => c.HardwareMouse = true),
        ("Quiet corpse flies", c => c.QuietCorpseFlies = true),
        ("Shift pan boost", c => c.ShiftPanBoost = true),
        ("Hover outline", c => c.HoverOutline = true),
        ("Proximity voice chat", c => c.VoiceChatEnabled = true),
        ("Voice mode", c => c.VoiceChatEnabled = c.VoiceActivation = true),
    ];

    public List<Row> Of(Action<GamePages, List<SettingsMenu.Entry>> fill)
    {
        var rows = Read(fill, _ => { }).Select(e => RowOf(e.Entry, e.Menu)).ToList();
        foreach (var (name, show) in Parents)
        {
            int parent = rows.FindIndex(r => r.Name == name);
            if (parent < 0) continue;

            var known = rows.Select(r => r.Name).ToHashSet();
            var added = Read(fill, show).Where(e => !known.Contains(e.Entry.Label)).Select(e => RowOf(e.Entry, e.Menu) with { Under = name });
            rows.InsertRange(parent + 1, added);
        }

        return rows;
    }

    static List<(SettingsMenu.Entry Entry, SettingsMenu Menu)> Read(Action<GamePages, List<SettingsMenu.Entry>> fill, Action<UserConfig> change)
    {
        var config = new UserConfig();
        change(config);
        var player = new PlayerInterface(new WorldSession(Vector3.Zero, (-100, -100, 100, 100), (_, _) => 0), (_, _) => 0, c => c.Position)
        {
            UiMode = config.UiMode,
            MeitouMainMenu = config.MeitouMainMenu,
        };
        var switches = WorldFrame.LiveSwitches(new WorldOptions(), () => null, () => null, () => null)
            .Select(e => new Toggle(e.Name, () => e.IsMeitou, _ => { }, Remaster: !e.Optional));
        var menu = new SettingsMenu(player, new(null!, "", [], [.. switches]), new InputBindings(), () => { },
            new("Frame limit", 0, 360, () => 150, _ => { }), config) { NoDiskWrites = true };
        var rows = new List<SettingsMenu.Entry>();
        fill(new GamePages(menu), rows);
        // The rows that set a whole page, and the buttons, hold no setting of their own.
        return [.. rows.Where(r => r.Run is null && !r.Label.StartsWith("All ", StringComparison.Ordinal)).Select(r => (r, menu))];
    }

    static Row RowOf(SettingsMenu.Entry e, SettingsMenu menu)
    {
        if (e.Binding is { } action)
            return new(e.Label, e.Hint, menu.Bindings.Format(action) is { Length: > 0 } keys ? keys : "Not set");

        if (e.Slider is { } s)
        {
            string At(float value) => s.Text?.Invoke(value) ?? value.ToString(s.Format, System.Globalization.CultureInfo.InvariantCulture);
            return new(e.Label, e.Hint, s.Display, Range: [At(s.Min), At(s.Max)], Original: s.Faithful is { } game ? At(game) : null);
        }

        if (e.Choice is { } c) return new(e.Label, e.Hint, c.Options()[c.Current()], [.. c.Options()]);

        var t = e.Toggle ?? throw new InvalidOperationException($"{e.Label}: a row of no known kind");
        string on = t.Remaster && !t.OnOff ? "Meitou" : "On", off = t.Remaster && !t.OnOff ? "Faithful" : "Off";
        if (t.Text is { } text) return new(e.Label, e.Hint, text(), Sides(t, text));
        return new(e.Label, e.Hint, t.Get() ? on : off, [off, on], Original: t.Remaster ? off : null);
    }

    /// <summary>
    /// The texts of a switch that names its own sides, off first.
    /// </summary>
    static string[] Sides(Toggle t, Func<string> text)
    {
        bool was = t.Get();
        t.Set(false);
        string off = text();
        t.Set(true);
        string on = text();
        t.Set(was);
        return [off, on];
    }
}
