// Tiny ZIP writer for tests only. Lets tests craft hostile archives (traversal, symlinks, bombs) that normal tools refuse to make.
import zlib from "zlib";
import { crc32 } from "../../zip-safe.js";

export function makeZip(entries) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name);
    const raw = Buffer.from(e.data ?? "");
    const method = e.store ? 0 : 8;
    const body = method === 0 ? raw : zlib.deflateRawSync(raw);
    const crc = e.badCrc ? 1 : crc32(raw);
    const flags = e.encrypted ? 1 : 0;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(flags, 6); lh.writeUInt16LE(method, 8);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(body.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(name.length, 26);
    const local = Buffer.concat([lh, name, body]);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(((e.unix ? 3 : 0) << 8) | 20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(flags, 8); ch.writeUInt16LE(method, 10);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(body.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(name.length, 28);
    ch.writeUInt32LE(e.unix ? (e.mode << 16) >>> 0 : 0, 38); ch.writeUInt32LE(offset, 42);
    centrals.push(Buffer.concat([ch, name]));
    locals.push(local);
    offset += local.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}
export const botFiles = (extra = []) => [
  { name: "package.json", data: JSON.stringify({ name: "demo-bot", scripts: { start: "node index.js" } }) },
  { name: "index.js", data: "console.log('hi')" },
  { name: "Procfile", data: "web: node index.js\n" },
  ...extra,
];
