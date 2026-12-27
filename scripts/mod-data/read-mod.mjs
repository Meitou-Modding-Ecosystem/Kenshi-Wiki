// Reads a Kenshi .mod or .level file (FCS file types 15, 16 and 17) into its records. Layout: MeitouClient docs/formats/fcs-mod.md.
import {typeName} from './record-types.mjs';

/** A reference whose three values are all int.MaxValue removes its target from the list. */
export const removes = values => values.every(value => value === 2147483647);

/** The records of a .mod file's bytes by string id, a record that repeats in the file merged into the first as the game merges files. */
export function readMod(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), text = new TextDecoder('utf-8');
  let at = 0;
  const int = () => { const v = view.getInt32(at, true); at += 4; return v; };
  const uint = () => { const v = view.getUint32(at, true); at += 4; return v; };
  // A float32 as the shortest decimal that reads back as the same float32.
  const float = () => { const v = view.getFloat32(at, true); at += 4; return Number.isFinite(v) ? shortest(v) : null; };
  const string = () => { const n = int(); const v = text.decode(bytes.subarray(at, at + n)); at += n; return v; };
  const map = (target, read) => { for (let n = int(); n > 0; n--) { const key = string(); target[key] = read(); } };

  const fileType = int();
  if (fileType === 17) { const length = uint(); at += length; }
  else if (fileType === 15) { /* a level file: no metadata */ }
  else if (fileType === 16) { int(); string(); string(); string(); string(); }
  else throw Error('Unknown .mod file type ' + fileType);
  int();

  const records = new Map();
  for (let count = int(); count > 0; count--) {
    uint();
    const type = int();
    int();
    const record = {type: typeName.get(type) ?? String(type), name: string(), id: string(), flags: uint(), fields: {}, paths: {}, references: {}, instances: []};
    map(record.fields, () => bytes[at++] !== 0);
    map(record.fields, float);
    map(record.fields, int);
    map(record.fields, () => [float(), float(), float()]);
    map(record.fields, () => [float(), float(), float(), float()]);
    map(record.fields, string);
    map(record.paths, string);
    for (let lists = int(); lists > 0; lists--) {
      const list = string(), entries = record.references[list] ??= [];
      for (let n = int(); n > 0; n--) entries.push([string(), int(), int(), int()]);
    }
    for (let n = int(); n > 0; n--) {
      const id = string(), target = string(), position = [float(), float(), float()];
      at += 16;
      const states = [];
      for (let s = int(); s > 0; s--) states.push(string());
      record.instances.push({id, target, position});
    }
    const earlier = records.get(record.id);
    if (earlier) merge(earlier, record); else records.set(record.id, record);
  }
  return records;
}

function shortest(value) {
  for (let digits = 6; digits <= 9; digits++) {
    const candidate = Number(value.toPrecision(digits));
    if (Math.fround(candidate) === value) return candidate;
  }
  return value;
}

/** A later copy of a record changes the values it has, replaces or removes the references it names, and renames it when flagged so. */
export function merge(earlier, later) {
  Object.assign(earlier.fields, later.fields);
  Object.assign(earlier.paths, later.paths);
  for (const [list, entries] of Object.entries(later.references)) {
    const current = earlier.references[list] ??= [];
    for (const entry of entries) {
      const at = current.findIndex(([target]) => target === entry[0]);
      if (removes(entry.slice(1))) { if (at >= 0) current.splice(at, 1); }
      else if (at >= 0) current[at] = entry;
      else current.push(entry);
    }
  }
  // A later instance replaces an earlier one of its id; an empty target deletes it (MeitouClient docs/formats/zones.md).
  for (const instance of later.instances) {
    const at = earlier.instances.findIndex(e => e.id === instance.id);
    if (at >= 0) earlier.instances.splice(at, 1);
    if (instance.target) earlier.instances.push(instance);
  }
  if (later.flags & 2) earlier.name = later.name;
}
