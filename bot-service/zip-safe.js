// Dependency-free, defensive ZIP reader used for admin-uploaded bot source archives.
// It validates the whole central directory BEFORE anything is written to disk and refuses
// anything unusual: absolute paths, "..", backslashes, drive letters, NUL bytes, symlinks,
// encrypted entries, unknown compression methods, duplicate names, huge expansion ratios.
import zlib from "zlib";

export class ZipError extends Error {
  constructor(message, code = "invalid_archive") { super(message); this.name = "ZipError"; this.code = code; }
}

export const ZIP_LIMITS = Object.freeze({
  maxEntries: 20000,
  maxUnpackedBytes: 300 * 1024 * 1024,
  maxEntryBytes: 100 * 1024 * 1024,
  maxRatio: 200,          // uncompressed / compressed, per entry
  maxPathBytes: 240,
  maxDepth: 24,
});

const EOCD_SIG = 0x06054b50, CEN_SIG = 0x02014b50, LOC_SIG = 0x04034b50;
const S_IFMT = 0o170000, S_IFLNK = 0o120000, S_IFREG = 0o100000, S_IFDIR = 0o040000;

/** Returns a clean relative POSIX path, or throws ZipError for anything unsafe. */
export function sanitizeEntryPath(raw, limits = ZIP_LIMITS) {
  let name = String(raw);
  if (!name || name.includes("\0")) throw new ZipError("The archive contains an invalid file name.", "unsafe_path");
  if (name.includes("\\")) throw new ZipError("The archive uses backslashes in a file path, which is not allowed.", "unsafe_path");
  if (name.startsWith("/") || /^[A-Za-z]:/.test(name)) throw new ZipError("The archive contains an absolute file path.", "unsafe_path");
  const isDir = name.endsWith("/");
  const parts = name.split("/").filter((p, i, a) => !(p === "" && i === a.length - 1));
  if (!parts.length) throw new ZipError("The archive contains an empty file path.", "unsafe_path");
  for (const part of parts) {
    if (part === "" || part === "." || part === "..") throw new ZipError("The archive contains a path that escapes its folder (path traversal).", "unsafe_path");
    if (/[\u0000-\u001f\u007f]/.test(part)) throw new ZipError("The archive contains a control character in a file name.", "unsafe_path");
    if (part.length > 200) throw new ZipError("The archive contains a file name that is too long.", "unsafe_path");
  }
  if (parts.length > limits.maxDepth) throw new ZipError("The archive nests folders too deeply.", "unsafe_path");
  const clean = parts.join("/");
  if (Buffer.byteLength(clean) > limits.maxPathBytes) throw new ZipError("The archive contains a file path that is too long.", "unsafe_path");
  return { path: clean, isDir };
}

/**
 * Parses and validates the archive. Returns { entries: [{path,isDir,method,compressedSize,size,offset,crc}], unpacked }.
 * Nothing is inflated here.
 */
export function readZipIndex(buf, limits = ZIP_LIMITS) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) throw new ZipError("That file is not a valid ZIP archive.");
  if (buf.readUInt32LE(0) !== LOC_SIG && buf.readUInt32LE(0) !== EOCD_SIG) throw new ZipError("That file is not a ZIP archive.");
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === EOCD_SIG) { eocd = i; break; }
  }
  if (eocd < 0) throw new ZipError("That file is not a valid ZIP archive (no end-of-archive record).");
  const total = buf.readUInt16LE(eocd + 10);
  const cdSize = buf.readUInt32LE(eocd + 12);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  if (total === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) throw new ZipError("ZIP64 archives are not supported. Re-create the archive without ZIP64.", "unsupported");
  if (total > limits.maxEntries) throw new ZipError("The archive contains too many files.", "too_many_files");
  if (cdOffset + cdSize > eocd) throw new ZipError("The ZIP central directory is corrupt.");

  const entries = [];
  const seen = new Set();
  const seenLower = new Set();
  let pos = cdOffset, unpacked = 0;
  for (let n = 0; n < total; n++) {
    if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== CEN_SIG) throw new ZipError("The ZIP central directory is corrupt.");
    const madeBy = buf.readUInt16LE(pos + 4);
    const flags = buf.readUInt16LE(pos + 8);
    const method = buf.readUInt16LE(pos + 10);
    const crc = buf.readUInt32LE(pos + 16);
    const compressedSize = buf.readUInt32LE(pos + 20);
    const size = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28), extraLen = buf.readUInt16LE(pos + 30), commentLen = buf.readUInt16LE(pos + 32);
    const extAttr = buf.readUInt32LE(pos + 38);
    const offset = buf.readUInt32LE(pos + 42);
    const nameEnd = pos + 46 + nameLen;
    if (nameEnd + extraLen + commentLen > buf.length) throw new ZipError("The ZIP central directory is corrupt.");
    const rawName = buf.subarray(pos + 46, nameEnd).toString("utf8");
    pos = nameEnd + extraLen + commentLen;

    if (flags & 0x1) throw new ZipError("Encrypted ZIP entries are not supported.", "unsupported");
    const unixMode = (madeBy >> 8) === 3 ? (extAttr >>> 16) : 0; // 3 = Unix
    const fileType = unixMode & S_IFMT;
    if (fileType === S_IFLNK) throw new ZipError("The archive contains a symbolic link, which is not allowed.", "unsafe_entry");
    if (fileType && fileType !== S_IFREG && fileType !== S_IFDIR) throw new ZipError("The archive contains a special file (device/socket), which is not allowed.", "unsafe_entry");
    if (method !== 0 && method !== 8) throw new ZipError("The archive uses an unsupported compression method.", "unsupported");

    const { path: clean, isDir } = sanitizeEntryPath(rawName, limits);
    const key = clean.toLowerCase();
    if (seen.has(clean) || seenLower.has(key)) throw new ZipError("The archive contains duplicate file names.", "duplicate");
    seen.add(clean); seenLower.add(key);

    if (!isDir) {
      if (size > limits.maxEntryBytes) throw new ZipError("The archive contains a file that is too large.", "too_large");
      if (compressedSize > 0 && size / compressedSize > limits.maxRatio && size > 1024 * 1024) throw new ZipError("The archive looks like a decompression bomb.", "bomb");
      unpacked += size;
      if (unpacked > limits.maxUnpackedBytes) throw new ZipError("The archive is too large once unpacked.", "too_large");
    }
    entries.push({ path: clean, isDir, method, compressedSize, size, offset, crc });
  }
  // A file and a directory may not share a name, and no file may sit "inside" another file.
  const files = new Set(entries.filter((e) => !e.isDir).map((e) => e.path));
  for (const e of entries) {
    const parts = e.path.split("/");
    for (let i = 1; i < parts.length; i++) if (files.has(parts.slice(0, i).join("/"))) throw new ZipError("The archive has a file that is also used as a folder.", "unsafe_entry");
    if (e.isDir && files.has(e.path)) throw new ZipError("The archive has a file that is also used as a folder.", "unsafe_entry");
  }
  return { entries, unpacked };
}

/** Inflates one validated entry, enforcing the declared size and the CRC. */
export function readZipEntry(buf, entry) {
  const o = entry.offset;
  if (o + 30 > buf.length || buf.readUInt32LE(o) !== LOC_SIG) throw new ZipError("The ZIP file is corrupt.");
  const nameLen = buf.readUInt16LE(o + 26), extraLen = buf.readUInt16LE(o + 28);
  const start = o + 30 + nameLen + extraLen;
  const end = start + entry.compressedSize;
  if (end > buf.length) throw new ZipError("The ZIP file is truncated.");
  const raw = buf.subarray(start, end);
  let data;
  if (entry.method === 0) data = Buffer.from(raw);
  else {
    try { data = zlib.inflateRawSync(raw, { maxOutputLength: entry.size + 1 }); }
    catch { throw new ZipError("A file in the archive could not be decompressed."); }
  }
  if (data.length !== entry.size) throw new ZipError("A file in the archive does not match its declared size.");
  if (crc32(data) !== entry.crc) throw new ZipError("A file in the archive is corrupt (checksum mismatch).");
  return data;
}

let CRC_TABLE = null;
export function crc32(buf) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC_TABLE[n] = c >>> 0; }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
