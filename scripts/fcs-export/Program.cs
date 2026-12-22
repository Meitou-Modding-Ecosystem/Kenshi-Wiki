using KenshiWiki.FcsExport;
using Meitou.Content;
using Meitou.Data;

if (args.Length < 2) { Console.Error.WriteLine("meitou-tools <characters|heads|objects|records> <folder> [part/parts] [id]"); return 2; }
var install = GameInstall.Locate() ?? throw new InvalidOperationException("No Kenshi install found.");
var db = GameDatabase.Load(LoadOrder.BaseGame(install));
var split = args.Length > 2 ? args[2].Contains('/') ? args[2].Split('/').Select(int.Parse).ToArray() : [0, 1] : [0, 1];
switch (args[0])
{
    case "records": RecordData.Run(db, args[1]); break;
    case "objects": ObjectPictures.Run(install, db, args[1], split[0], split[1], args.Length > 3 ? args[3] : null); break;
    case "characters": CharacterPictures.Run(install, db, args[1], split[0], split[1], args.Length > 3 ? args[3] : null); break;
    case "heads": HeadPictures.Run(install, db, args[1], args.Length > 2 ? args[2] : null); break;
}
return 0;
