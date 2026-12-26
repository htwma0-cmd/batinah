// Human Organ Atlas reader (OME-Zarr v3, sharded, blosc+zstd). Data only, nothing is executed.
// node hoa.mjs <level> [size|get]   -> src-hoa/L<level>.raw uint16 little endian, order x,y,z with z fastest
import fs from 'node:fs'; import zlib from 'node:zlib'; import { ROOT } from './lib.mjs';
export const BASE = 'https://storage.googleapis.com/ucl-hip-ct-35a68e99feaae8932b1d44da0358940b/LADAF-2021-17/heart/8.01um_complete-organ_bm18.ome.zarr/', DIR = ROOT + 'src-hoa/';
export function blosc(b) {
  const fl = b[2], ts = b[3], n = b.readUInt32LE(4), bs = b.readUInt32LE(8), cb = b.readUInt32LE(12); if (n > 1 << 24 || cb > b.length) throw new Error('blosc size'); const out = Buffer.alloc(n); if (!n) return out;
  if (fl & 2) { b.copy(out, 0, 16, 16 + n); return out; } if (fl >> 5 !== 4) throw new Error('codec ' + (fl >> 5));
  const nb = Math.ceil(n / bs); for (let k = 0; k < nb; k++) { const len = Math.min(bs, n - k * bs), sp = !(fl & 16) && ts <= 16 && len === bs ? ts : 1, one = len / sp; let p = b.readInt32LE(16 + 4 * k); const t = Buffer.alloc(len);
    for (let j = 0; j < sp; j++) { const c = b.readInt32LE(p); p += 4; if (c === one) b.copy(t, j * one, p, p + c); else zlib.zstdDecompressSync(b.subarray(p, p + c)).copy(t, j * one); p += c; }
    if ((fl & 1) && ts > 1) { const m = Math.floor(len / ts); for (let j = 0; j < ts; j++) for (let i = 0; i < m; i++) out[k * bs + i * ts + j] = t[j * m + i]; t.copy(out, k * bs + m * ts, m * ts); } else if (fl & 4) throw new Error('bitshuffle'); else t.copy(out, k * bs); }
  return out;
}
export async function meta(l) { const r = await fetch(BASE + l + '/zarr.json'); if (!r.ok) throw new Error('meta ' + r.status); const m = await r.json(); return { shape: m.shape, shard: m.chunk_grid.configuration.chunk_shape, chunk: m.codecs[0].configuration.chunk_shape }; }
export const keys = m => { const g = m.shape.map((s, i) => Math.ceil(s / m.shard[i])), K = []; for (let z = 0; z < g[2]; z++) for (let x = 0; x < g[0]; x++) for (let y = 0; y < g[1]; y++) K.push([x, y, z]); return K; };
export async function shard(l, m, k, put) {
  let r; for (let a = 0; ; a++) { try { r = await fetch(BASE + l + '/c/' + k.join('/')); if (r.status === 404) return 0; if (!r.ok) throw new Error(r.status); r = Buffer.from(await r.arrayBuffer()); break; } catch (e) { if (a > 3) throw e; await new Promise(q => setTimeout(q, 1000 << a)); } }
  const g = m.shard.map((s, i) => s / m.chunk[i]), N = g[0] * g[1] * g[2], at = r.length - 4 - 16 * N; let i = 0;
  for (let x = 0; x < g[0]; x++) for (let y = 0; y < g[1]; y++) for (let z = 0; z < g[2]; z++, i++) { const o = r.readBigUInt64LE(at + 16 * i), n = r.readBigUInt64LE(at + 16 * i + 8); if (o === 0xffffffffffffffffn) continue; const d = blosc(r.subarray(Number(o), Number(o + n))); put(new Uint16Array(d.buffer, d.byteOffset, d.length / 2), [k[0] * m.shard[0] + x * m.chunk[0], k[1] * m.shard[1] + y * m.chunk[1], k[2] * m.shard[2] + z * m.chunk[2]]); }
  return r.length;
}
if (process.argv[1].endsWith('hoa.mjs')) {
  const l = process.argv[2], m = await meta(l), K = keys(m); console.log(JSON.stringify(m), K.length, 'shards');
  if (process.argv[3] !== 'get') { let s = 0; for (let i = 0; i < K.length; i += 16) s += (await Promise.all(K.slice(i, i + 16).map(async k => +((await fetch(BASE + l + '/c/' + k.join('/'), { method: 'HEAD' })).headers.get('content-length') || 0)))).reduce((a, b) => a + b); console.log((s / 1048576).toFixed(0), 'MB to fetch'); }
  else { const [X, Y, Z] = m.shape, V = new Uint16Array(X * Y * Z), [a, b, c] = m.chunk; let s = 0; const put = (d, o) => { for (let x = 0; x < a && o[0] + x < X; x++) for (let y = 0; y < b && o[1] + y < Y; y++) { const n = Math.min(c, Z - o[2]); V.set(d.subarray((x * b + y) * c, (x * b + y) * c + n), ((o[0] + x) * Y + o[1] + y) * Z + o[2]); } };
    for (let i = 0; i < K.length; i += 4) for (const n of await Promise.all(K.slice(i, i + 4).map(k => shard(l, m, k, put)))) s += n;
    fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(`${DIR}L${l}.raw`, Buffer.from(V.buffer)); fs.writeFileSync(`${DIR}L${l}.json`, JSON.stringify(m)); const h = new Array(17).fill(0); for (let i = 0; i < V.length; i += 97) h[Math.min(16, V[i] >> 12)]++; console.log((s / 1048576).toFixed(0), 'MB', h.join(' ')); }
}
