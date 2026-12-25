using KenshiWiki.FcsExport;
using Meitou.Content;
using Meitou.Data;

// --mod "<name>": load the base game and that one mod (as if mods.cfg listed only it) and draw only the records the mod defines or changes.
var mod = args.SkipWhile(a => a != "--mod").Skip(1).FirstOrDefault();
args = [.. args.Where((a, i) => a != "--mod" && (i == 0 || args[i - 1] != "--mod"))];
if (args.Length < 2) { Console.Error.WriteLine("meitou-tools <characters|heads|objects|records> <folder> [part/parts] [id] [--mod <name>]"); return 2; }
var install = GameInstall.Locate() ?? throw new InvalidOperationException("No Kenshi install found.");
if (mod is not null) Scope.UseMod(mod);
var db = GameDatabase.Load(mod is null ? LoadOrder.BaseGame(install) : LoadOrder.FromInstall(install));
if (mod is not null && !db.Records.Values.Any(Scope.Wanted)) { Console.Error.WriteLine($"No records from {mod}.mod: is it installed?"); return 1; }
var split = args.Length > 2 ? args[2].Contains('/') ? args[2].Split('/').Select(int.Parse).ToArray() : [0, 1] : [0, 1];
switch (args[0])
{
    case "records": RecordData.Run(db, args[1]); break;
    case "objects": ObjectPictures.Run(install, db, args[1], split[0], split[1], args.Length > 3 ? args[3] : null); break;
    case "characters": CharacterPictures.Run(install, db, args[1], split[0], split[1], args.Length > 3 ? args[3] : null); break;
    case "heads": HeadPictures.Run(install, db, args[1], args.Length > 2 ? args[2] : null); break;
}
return 0;
