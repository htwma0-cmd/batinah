// node tests/heart-geometry-test.mjs
// Geometry and reference test for the 3D heart (Phase A). Data only, no browser, no three.js:
// unique part ids, non-empty geometry, valid bounding box, stages only point at parts and marks that exist.
import fs from 'node:fs';
const R = new URL('../batinah3d/', import.meta.url), J = f => JSON.parse(fs.readFileSync(new URL(f, R), 'utf8'));
const man = J('assets/manifest.json'), anim = J('animations/heart.json'), o = man.organs.heart;
let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('FAIL', m); } };

t(!!o && Array.isArray(o.parts) && o.parts.length > 0, 'heart organ exists with parts');
const ids = new Set(), lines = new Set();
let tris = 0, box = null;
for (const p of o.parts) {
  t(!!p.id && !ids.has(p.id), 'unique part id: ' + p.id); ids.add(p.id); if (p.line) lines.add(p.id);
  t(!!p.ar && !!p.en, 'both names: ' + p.id);
  t(!!p.color && /^#[0-9a-fA-F]{6}$/.test(p.color), 'colour: ' + p.id);
  t(!!p.src && (p.src.derived ? !!p.src.note : !!(p.src.db && p.src.ref)), 'source: ' + p.id);
  t(Array.isArray(p.dims_cm) && p.dims_cm.length === 3 && p.dims_cm.every(v => v > 0), 'dims: ' + p.id);
  t(!!p.geo && typeof p.geo.v === 'string' && typeof p.geo.i === 'string', 'geometry present: ' + p.id);
  const v = Buffer.from(p.geo.v, 'base64'), i = Buffer.from(p.geo.i, 'base64'); const n = v.length / 6, nt = i.length / 6;
  t(v.length > 0 && v.length % 6 === 0 && n >= 3, 'vertex buffer whole: ' + p.id + ' (' + n + ' verts)');
  t(nt > 0 && nt === p.tris, 'triangle count: ' + p.id + ' ' + nt + '/' + p.tris);
  let maxI = 0, min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (let k = 0; k < i.length; k += 2) { const q = i.readUInt16LE(k); if (q > maxI) maxI = q; }
  t(maxI < n, 'indices in range: ' + p.id);
  for (let k = 0; k < v.length; k += 6) for (let a = 0; a < 3; a++) { const x = v.readUInt16LE(k + a * 2) / 65535 * o.extent + o.origin[a]; if (x < min[a]) min[a] = x; if (x > max[a]) max[a] = x; }
  t(max.every((v2, a) => isFinite(v2) && v2 - min[a] > 0.05), 'bounding box valid: ' + p.id);
  if (!box) box = { min, max }; else for (let a = 0; a < 3; a++) { box.min[a] = Math.min(box.min[a], min[a]); box.max[a] = Math.max(box.max[a], max[a]); }
  tris += p.tris;
}
t(tris === o.tris, 'total triangles match manifest: ' + tris + '/' + o.tris);
t(!!o.marks && Object.keys(o.marks).length > 0, 'landmarks present');
for (const [k, m] of Object.entries(o.marks)) t(Array.isArray(m) && m.length === 3 && m.every(Number.isFinite), 'landmark ' + k);
if (box) for (const [k, m] of Object.entries(o.marks)) t(m.every((v, a) => v >= box.min[a] - 1 && v <= box.max[a] + 1), 'landmark inside model: ' + k);
t(o.size_cm.length === 3 && o.size_cm.every(v => v > 0), 'size_cm valid');

const ref = (r, w) => {
  if (Array.isArray(r)) return t(r.length === 3 && r.every(Number.isFinite), w + ' point');
  if (typeof r !== 'string') return t(false, w + ' bad reference');
  if (r.startsWith('mark:')) return t(!!o.marks[r.slice(5)], w + ' ' + r);
  const id = (r.match(/^\w+/) || [''])[0];
  t(ids.has(id), w + ' part ' + id);
  if (r.includes('@')) t(lines.has(id), w + ' line ' + id);
};
const cats = { complete: 1, partial: 1 };
for (const [id, d] of Object.entries(anim.diseases)) {
  if (d.organ !== 'heart') continue;
  t(!!d.name && !!d.name.ar && !!d.name.en, id + ' named');
  t(!!d.classification && !!d.classification.name && !!d.classification.source, id + ' classification');
  t(!!d.representation && !!cats[d.representation.level] && !!d.representation.real && !!d.representation.limits, id + ' representation');
  t(Array.isArray(d.stages) && d.stages.length > 0, id + ' has stages');
  d.stages.forEach((s, si) => {
    const w = id + ' stage ' + (si + 1);
    t(!!s.name && !!s.name.ar && !!s.name.en, w + ' named');
    t(!!s.camera && Number.isFinite(s.camera.yaw) && Number.isFinite(s.camera.pitch) && s.camera.zoom >= .5 && s.camera.zoom <= 6, w + ' camera');
    for (const [pid, c] of Object.entries(s.change || {})) {
      t(ids.has(pid), w + ' changes part ' + pid);
      for (const sp of c.spots || []) { ref(sp.at, w + ' spot'); t(sp.r > 0, w + ' spot radius'); }
      if (c.anchor) ref(c.anchor, w + ' anchor');
    }
    for (const r of (s.flow && s.flow.routes) || []) { t(Array.isArray(r.route) && r.route.length >= 1, w + ' route'); r.route.forEach(q => ref(q, w + ' route')); }
    for (const m of s.imaging || []) { if (m.mark) ref(m.mark, w + ' mark'); if (m.center) ref(m.center, w + ' center'); for (const q of m.through || []) ref(q, w + ' through'); }
    if (s.cut) { for (const q of s.cut.through || []) ref(q, w + ' cut'); for (const q of s.cut.keep || []) t(ids.has(q), w + ' keeps ' + q); }
  });
}
console.log(`${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
