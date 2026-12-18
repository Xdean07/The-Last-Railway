// Minimal ZIP reader / writer (store + deflate, no ZIP64) built on node:zlib. No dependencies.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { crc32 } from './crc32.mjs';

/** List and extract entries of a zip file. Returns [{ name, isDir, read(): Buffer }] */
export function readZip(file) {
  const fd = fs.openSync(file, 'r'), size = fs.fstatSync(fd).size;
  const tailLen = Math.min(size, 65557), tail = Buffer.alloc(tailLen);
  fs.readSync(fd, tail, 0, tailLen, size - tailLen);
  let e = -1;
  for (let i = tailLen - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('not a zip file: ' + file);
  const count = tail.readUInt16LE(e + 10), cdSize = tail.readUInt32LE(e + 12), cdOff = tail.readUInt32LE(e + 16);
  if (cdOff === 0xffffffff || count === 0xffff) throw new Error('ZIP64 archives are not supported');
  const cd = Buffer.alloc(cdSize); fs.readSync(fd, cd, 0, cdSize, cdOff);
  const out = [];
  for (let o = 0, i = 0; i < count; i++) {
    if (cd.readUInt32LE(o) !== 0x02014b50) throw new Error('bad central directory');
    const method = cd.readUInt16LE(o + 10), csize = cd.readUInt32LE(o + 20), usize = cd.readUInt32LE(o + 24);
    const nlen = cd.readUInt16LE(o + 28), xlen = cd.readUInt16LE(o + 30), clen = cd.readUInt16LE(o + 32), loff = cd.readUInt32LE(o + 42);
    const crc = cd.readUInt32LE(o + 16);
    const name = cd.toString('utf8', o + 46, o + 46 + nlen);
    o += 46 + nlen + xlen + clen;
    out.push({
      name, isDir: name.endsWith('/'), size: usize,
      read() {
        const lh = Buffer.alloc(30); fs.readSync(fd, lh, 0, 30, loff);
        const start = loff + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28);
        const data = Buffer.alloc(csize); fs.readSync(fd, data, 0, csize, start);
        const buf = method === 0 ? data : method === 8 ? zlib.inflateRawSync(data) : null;
        if (!buf) throw new Error(`unsupported compression ${method} for ${name}`);
        if (buf.length !== usize || crc32(buf) !== crc) throw new Error('corrupt entry ' + name);
        return buf;
      },
    });
  }
  out.close = () => fs.closeSync(fd);
  return out;
}

/** Streaming zip writer. add(name, buffer), addDir(name), then close(). */
export class ZipWriter {
  constructor(file) { this.fd = fs.openSync(file, 'w'); this.off = 0; this.cd = []; }
  _write(b) { fs.writeSync(this.fd, b); this.off += b.length; }
  _dos(d = new Date()) {
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return { time, date };
  }
  add(name, data, { level = 9, date } = {}) {
    const isDir = name.endsWith('/');
    const crc = isDir ? 0 : crc32(data);
    let method = 0, comp = data;
    if (!isDir && data.length > 0) { const d = zlib.deflateRawSync(data, { level }); if (d.length < data.length) { method = 8; comp = d; } }
    if (comp.length >= 0xffffffff || data.length >= 0xffffffff || this.off >= 0xffffffff) throw new Error('archive too large (ZIP64 not supported)');
    const nm = Buffer.from(name, 'utf8'), { time, date: dd } = this._dos(date), off = this.off;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(time, 10); lh.writeUInt16LE(dd, 12); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nm.length, 26); lh.writeUInt16LE(0, 28);
    this._write(lh); this._write(nm); if (comp.length) this._write(comp);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(time, 12); ch.writeUInt16LE(dd, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(isDir ? 0x10 : 0x20, 38); ch.writeUInt32LE(off, 42);
    this.cd.push(Buffer.concat([ch, nm]));
  }
  addDir(name) { this.add(name.endsWith('/') ? name : name + '/', Buffer.alloc(0)); }
  close() {
    const start = this.off, cd = Buffer.concat(this.cd); this._write(cd);
    const e = Buffer.alloc(22);
    e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(this.cd.length, 8); e.writeUInt16LE(this.cd.length, 10);
    e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(start, 16);
    this._write(e); fs.closeSync(this.fd);
  }
}
