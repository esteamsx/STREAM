// Minimal POSIX tar writer (ustar + PAX long-path records) gzip-compressed, used to build the Heroku source blob.
// Written against Node built-ins only, so no archive library has to be trusted with the admin-uploaded files.
import fs from "fs";
import path from "path";
import zlib from "zlib";

function octal(value, len) { return value.toString(8).padStart(len - 1, "0") + "\0"; }
function field(str, len) { const b = Buffer.alloc(len); Buffer.from(str).copy(b, 0, 0, len); return b; }

function header(name, size, type, mode) {
  const h = Buffer.alloc(512);
  field(name, 100).copy(h, 0);
  Buffer.from(octal(mode, 8)).copy(h, 100);
  Buffer.from(octal(0, 8)).copy(h, 108);
  Buffer.from(octal(0, 8)).copy(h, 116);
  Buffer.from(octal(size, 12)).copy(h, 124);
  Buffer.from(octal(0, 12)).copy(h, 136); // fixed mtime keeps builds reproducible
  h.fill(0x20, 148, 156);
  h[156] = type.charCodeAt(0);
  Buffer.from("ustar\0").copy(h, 257);
  Buffer.from("00").copy(h, 263);
  let sum = 0; for (let i = 0; i < 512; i++) sum += h[i];
  Buffer.from(sum.toString(8).padStart(6, "0") + "\0 ").copy(h, 148);
  return h;
}

function paxRecord(key, value) {
  const body = ` ${key}=${value}\n`;
  let len = Buffer.byteLength(body) + 1;
  while (Buffer.byteLength(String(len) + body) !== len) len = Buffer.byteLength(String(len) + body);
  return Buffer.from(String(len) + body);
}

function pad(buf) { const r = buf.length % 512; return r ? Buffer.concat([buf, Buffer.alloc(512 - r)]) : buf; }

export function tarEntry(relPath, data, { dir = false, mode = 0o644 } = {}) {
  const name = dir && !relPath.endsWith("/") ? `${relPath}/` : relPath;
  const parts = [];
  if (Buffer.byteLength(name) > 99) {
    const pax = paxRecord("path", name);
    parts.push(header("PaxHeader", pax.length, "x", 0o644), pad(pax));
  }
  parts.push(header(Buffer.byteLength(name) > 99 ? name.slice(0, 50) : name, dir ? 0 : data.length, dir ? "5" : "0", dir ? 0o755 : mode));
  if (!dir) parts.push(pad(data));
  return Buffer.concat(parts);
}

/** Packs a directory (no symlinks, regular files only, sorted for reproducibility) into a .tar.gz Buffer. */
export function packDirectoryToTarGz(rootDir) {
  const chunks = [];
  let fileCount = 0, bytes = 0;
  const walk = (rel) => {
    const abs = path.join(rootDir, rel);
    for (const name of fs.readdirSync(abs).sort()) {
      const childRel = rel ? `${rel}/${name}` : name;
      const st = fs.lstatSync(path.join(rootDir, childRel));
      if (st.isSymbolicLink()) throw new Error("Refusing to pack a symbolic link.");
      if (st.isDirectory()) { chunks.push(tarEntry(childRel, null, { dir: true })); walk(childRel); }
      else if (st.isFile()) {
        const data = fs.readFileSync(path.join(rootDir, childRel));
        chunks.push(tarEntry(childRel, data, { mode: st.mode & 0o100 ? 0o755 : 0o644 }));
        fileCount++; bytes += data.length;
      }
    }
  };
  walk("");
  chunks.push(Buffer.alloc(1024));
  return { tarball: zlib.gzipSync(Buffer.concat(chunks), { level: 9 }), fileCount, bytes };
}
