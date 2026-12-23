// The data viewer's pictures are published several to a file, a pack (docs/fcs-viewer.md). A pack is the number of its pictures and the size of each, as
// 32-bit little-endian numbers, then the pictures themselves. A picture in a pack is named <pack>.<its place in it>, one with a file of its own by that file.

/** The pack and the place in it that a picture's name stands for, or null for a picture with a file of its own. */
export function placeInPack(name) {
  const [pack, place] = name.split('.');
  return place === undefined ? null : [pack, Number(place)];
}

/** The bytes of a pack that holds these pictures. */
export function writePack(pictures) {
  const start = 4 * (pictures.length + 1), pack = new Uint8Array(pictures.reduce((size, picture) => size + picture.length, start)), header = new DataView(pack.buffer);
  header.setUint32(0, pictures.length, true);
  let at = start;
  pictures.forEach((picture, i) => {
    header.setUint32(4 * (i + 1), picture.length, true);
    pack.set(picture, at);
    at += picture.length;
  });
  return pack;
}

/** The pictures in a pack's bytes (an ArrayBuffer), in their order. */
export function readPack(buffer) {
  const header = new DataView(buffer), count = header.getUint32(0, true);
  let at = 4 * (count + 1);
  return Array.from({length: count}, (_, i) => {
    const size = header.getUint32(4 * (i + 1), true);
    at += size;
    return new Uint8Array(buffer, at - size, size);
  });
}
