namespace KenshiWiki.FcsExport;

static class Names
{
    /// <summary>A record id as a file name: anything but letters, digits, dot, dash and underscore becomes an underscore.</summary>
    public static string File(string id) => string.Concat(id.Select(c => char.IsAsciiLetterOrDigit(c) || c is '.' or '-' or '_' ? c : '_')) + ".png";
}
