using KenshiWiki.FcsExport;
using Meitou.Content;
using Meitou.Data;

// --mod "<name>" (repeatable): load the base game and those mods (as if mods.cfg listed only them) and draw only the records they define or change.
// --under "<name>" (repeatable): a mod they are built on, loaded before them but not drawn.
string[] Values(string flag) => [.. args.Where((a, i) => i > 0 && args[i - 1] == flag)];
var mods = Values("--mod");
var under = Values("--under");
args = [.. args.Where((a, i) => a is not ("--mod" or "--under") && (i == 0 || args[i - 1] is not ("--mod" or "--under")))];
if (args.Length < 2) { Console.Error.WriteLine("meitou-tools <characters|heads|objects|records|weapons> <folder> [part/parts] [id] [--under <name>]... [--mod <name>]..."); return 2; }
var install = GameInstall.Locate() ?? throw new InvalidOperationException("No Kenshi install found.");
if (mods.Length > 0) Scope.UseMods(mods, under);
var db = GameDatabase.Load(mods.Length == 0 ? LoadOrder.BaseGame(install) : LoadOrder.FromInstall(install));
if (mods.Length > 0 && !db.Records.Values.Any(Scope.Wanted)) { Console.Error.WriteLine($"No records from {string.Join(", ", mods)}: are they installed?"); return 1; }
var split = args.Length > 2 ? args[2].Contains('/') ? args[2].Split('/').Select(int.Parse).ToArray() : [0, 1] : [0, 1];
switch (args[0])
{
    case "records": RecordData.Run(db, args[1]); break;
    case "objects": ObjectPictures.Run(install, db, args[1], split[0], split[1], args.Length > 3 ? args[3] : null); break;
    case "characters": CharacterPictures.Run(install, db, args[1], split[0], split[1], args.Length > 3 ? args[3] : null); break;
    case "heads": HeadPictures.Run(install, db, args[1], args.Length > 2 ? args[2] : null); break;
    case "weapons": WeaponPictures.Run(install, db, args[1], args.Length > 2 ? args[2] : null); break;
}
return 0;
