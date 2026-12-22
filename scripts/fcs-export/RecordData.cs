using System.Numerics;
using System.Text.Encodings.Web;
using System.Text.Json;
using Meitou.Data;
using Meitou.Data.Fcs;

namespace KenshiWiki.FcsExport;

/// <summary>
/// Writes every record of the base game with all its fields, one JSON object a line, for <c>build-data.mjs</c>. The spoken lines of dialogues, and the
/// conditions and effects that belong to a line, are left out.
/// </summary>
static class RecordData
{
    /// <summary>The types whose records are, or only mean something with, a spoken line.</summary>
    static readonly HashSet<FcsRecordType> Spoken = [FcsRecordType.DialogueLine, FcsRecordType.DialogAction, FcsRecordType.WordSwaps];

    static readonly JsonWriterOptions Options = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    public static void Run(GameDatabase db, string file)
    {
        using var output = File.Create(file);
        var spoken = LinkedFromLines(db);
        int written = 0;
        foreach (var record in db.Records.Values.OrderBy(r => r.Type.ToString(), StringComparer.Ordinal).ThenBy(r => r.StringId, StringComparer.Ordinal))
        {
            if (Spoken.Contains(record.Type)) continue;

            using (var json = new Utf8JsonWriter(output, Options)) Write(json, db, record, spoken.GetValueOrDefault(record.StringId));
            output.WriteByte((byte)'\n');
            written++;
        }

        Console.WriteLine($"{written} records written");
    }

    /// <summary>For each record, how many of the left-out lines link to it, by the list they do it in.</summary>
    static Dictionary<string, SortedDictionary<string, int>> LinkedFromLines(GameDatabase db)
    {
        var links = new Dictionary<string, SortedDictionary<string, int>>();
        foreach (var line in db.Records.Values.Where(r => Spoken.Contains(r.Type)))
        foreach (string list in line.ReferenceLists)
        foreach (var reference in line.GetReferences(list))
        {
            if (!links.TryGetValue(reference.TargetStringId, out var lists)) links[reference.TargetStringId] = lists = new(StringComparer.Ordinal);
            lists[list] = lists.GetValueOrDefault(list) + 1;
        }

        return links;
    }

    static void Write(Utf8JsonWriter json, GameDatabase db, GameRecord record, SortedDictionary<string, int>? spoken)
    {
        json.WriteStartObject();
        json.WriteString("id", record.StringId);
        json.WriteString("name", record.Name);
        json.WriteString("type", record.Type.ToString());
        json.WriteStartArray("files");
        foreach (var file in record.ModifiedBy.Prepend(record.DefinedBy).Distinct()) json.WriteStringValue(file);
        json.WriteEndArray();

        json.WriteStartObject("fields");
        WriteFields(json, record);
        json.WriteEndObject();

        json.WriteStartObject("paths");
        foreach (var (key, path) in Sorted(record.Filenames)) if (path.Length > 0) json.WriteString(key, path.Replace('\\', '/'));
        json.WriteEndObject();

        json.WriteStartObject("references");
        foreach (string list in record.ReferenceLists.Order(StringComparer.Ordinal)) WriteReferences(json, db, record, list);
        json.WriteEndObject();

        json.WriteStartObject("spoken");
        foreach (var (list, count) in spoken ?? []) json.WriteNumber(list, count);
        json.WriteEndObject();

        json.WriteStartArray("instances");
        foreach (var instance in record.Instances.Values.Where(i => !i.IsCleared)) WriteInstance(json, instance);
        json.WriteEndArray();
        json.WriteEndObject();
    }

    static void WriteFields(Utf8JsonWriter json, GameRecord record)
    {
        foreach (var (key, value) in Sorted(record.Bools)) json.WriteBoolean(key, value);
        foreach (var (key, value) in Sorted(record.Ints)) json.WriteNumber(key, value);
        foreach (var (key, value) in Sorted(record.Floats))
        {
            json.WritePropertyName(key);
            WriteFloat(json, value);
        }

        foreach (var (key, value) in Sorted(record.Strings)) json.WriteString(key, value);
        foreach (var (key, value) in Sorted(record.Vector3S)) WriteFloats(json, key, value.X, value.Y, value.Z);
        foreach (var (key, value) in Sorted(record.Vector4S)) WriteFloats(json, key, value.X, value.Y, value.Z, value.W);
    }

    /// <summary>A list's entries as [id, value, value, value]. A list of lines is only counted.</summary>
    static void WriteReferences(Utf8JsonWriter json, GameDatabase db, GameRecord record, string list)
    {
        var references = record.GetReferences(list);
        var lines = references.Count(r => db.Find(r.TargetStringId) is { } target && Spoken.Contains(target.Type));
        if (references.Count == 0) return;

        json.WriteStartArray(list);
        if (lines > 0) json.WriteNumberValue(lines);
        foreach (var reference in references)
        {
            if (db.Find(reference.TargetStringId) is { } target && Spoken.Contains(target.Type)) continue;

            json.WriteStartArray();
            json.WriteStringValue(reference.TargetStringId);
            json.WriteNumberValue(reference.Values.Value0);
            json.WriteNumberValue(reference.Values.Value1);
            json.WriteNumberValue(reference.Values.Value2);
            json.WriteEndArray();
        }

        json.WriteEndArray();
    }

    /// <summary>A placement as [id of what is placed, x, y, z, turn in degrees, its states].</summary>
    static void WriteInstance(Utf8JsonWriter json, GameInstance instance)
    {
        json.WriteStartArray();
        json.WriteStringValue(instance.Target);
        WriteFloat(json, instance.Position.X);
        WriteFloat(json, instance.Position.Y);
        WriteFloat(json, instance.Position.Z);
        var forward = Vector3.Transform(Vector3.UnitZ, instance.Rotation);
        json.WriteNumberValue(Math.Round(MathF.Atan2(forward.X, forward.Z) * 180 / MathF.PI));
        foreach (string state in instance.States) json.WriteStringValue(state);
        json.WriteEndArray();
    }

    static void WriteFloats(Utf8JsonWriter json, string key, params ReadOnlySpan<float> values)
    {
        json.WriteStartArray(key);
        foreach (float value in values) WriteFloat(json, value);
        json.WriteEndArray();
    }

    /// <summary>JSON has no word for infinity, so a value that is none is written as text.</summary>
    static void WriteFloat(Utf8JsonWriter json, float value)
    {
        if (float.IsFinite(value)) json.WriteNumberValue(value);
        else json.WriteStringValue(value.ToString(System.Globalization.CultureInfo.InvariantCulture));
    }

    static IEnumerable<KeyValuePair<string, T>> Sorted<T>(IReadOnlyDictionary<string, T> values) => values.OrderBy(v => v.Key, StringComparer.Ordinal);
}
