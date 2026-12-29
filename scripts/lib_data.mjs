// Shared helpers for the Batinah data scripts (Node, no dependencies).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
export const readJson = p => JSON.parse(read(p));
export const writeJson = (p, o) => { fs.mkdirSync(path.dirname(path.join(ROOT, p)), { recursive: true }); fs.writeFileSync(path.join(ROOT, p), JSON.stringify(o) + '\n'); };
export const exists = p => fs.existsSync(path.join(ROOT, p));

// A patch is either plain .json or gzip+base64 text (.json.gz.b64), used for the large 3D patch.
export function readPatch(base) {
  if (exists(base)) return readJson(base);
  if (exists(base + '.gz.b64')) return JSON.parse(zlib.gunzipSync(Buffer.from(read(base + '.gz.b64').replace(/\s+/g, ''), 'base64')).toString('utf8'));
  if (exists(base + '.gz.b64.p1')) {
    let b = '';
    for (let i = 1; i <= 9; i++) { const f = base + '.gz.b64.p' + i; if (!exists(f)) break; b += read(f); }
    return JSON.parse(zlib.gunzipSync(Buffer.from(b.replace(/\s+/g, ''), 'base64')).toString('utf8'));
  }
  return null;
}
export const normAr = s => String(s || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064a').replace(/\u0629/g, '\u0647').toLowerCase();
export const norm = s => normAr(s).replace(/[\u0660-\u0669]/g, d => '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.indexOf(d)).trim();
export function sections() { return readJson('data/sections.json').sections; }
export function sectionDoc(sid) { return readJson('data/' + sid + '.json'); }
export function animDoc(sid) { const p = 'batinah3d/animations/' + sid + '.json'; return exists(p) ? readJson(p) : null; }
