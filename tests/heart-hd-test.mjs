// node tests/heart-hd-test.mjs : the experimental heart (batinah3d/assets/heart-hd.json) against the published one.
// Checks data only. It says nothing about medical correctness.
import fs from 'node:fs';
const R = new URL('../batinah3d/', import.meta.url), J = f => JSON.parse(fs.readFileSync(new URL(f, R), 'utf8')), hd = J('assets/heart-hd.json'), man = J('assets/manifest.json'), pub = man.organs.heart, defs = J('animations/heart.json').diseases;
let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('FAIL', m); } };
const ids = new Set(hd.parts.map(p => p.id)), groups = new Set(hd.parts.map(p => p.of).filter(Boolean)), known = id => ids.has(id) || groups.has(id), line = new Set(hd.parts.filter(p => p.line).map(p => p.id));
t(hd.id === 'heart' && hd.experimental === true && hd.note.ar && hd.note.en, 'marked as experimental in both languages');
t(!JSON.stringify(man).includes('"experimental"'), 'the published manifest does not hold the experimental heart');
t(ids.size === hd.parts.length, 'ids are unique'); t(JSON.stringify(hd.marks) === JSON.stringify(pub.marks), 'same landmarks');
let tris = 0; for (const p of hd.parts) {
  t(p.ar && p.en, p.id + ' has both names'); t(p.src.derived ? p.src.note : p.src.db && p.src.ref, p.id + ' has a source'); t(!p.of || !ids.has(p.of) || pub.parts.some(q => q.id === p.of), p.id + ' belongs to a published structure'); t(!p.follow || ids.has(p.follow), p.id + ' follows a real chamber');
  const v = Buffer.from(p.geo.v, 'base64'), i = Buffer.from(p.geo.i, 'base64'), n = v.length / 6; let max = 0; for (let k = 0; k < i.length; k += 2) max = Math.max(max, i.readUInt16LE(k)); t(Number.isInteger(n) && n < 65536 && max < n && i.length / 6 === p.tris, p.id + ' geometry is whole'); tris += p.tris;
}
t(tris === hd.tris && tris < 65000, 'triangles ' + tris); for (const p of pub.parts) t(known(p.id), 'published structure is present: ' + p.id);
for (const c of hd.credit) t(man.sources[c], 'credit ' + c);
const ref = (r, w) => { if (typeof r !== 'string') return; if (r.startsWith('mark:')) return t(hd.marks[r.slice(5)], w + ' ' + r); const m = r.match(/^(\w+)(~?)(@|:|$)/); t(m && known(m[1]) && (m[3] !== '@' || line.has(m[1])), w + ' ' + r); };
for (const [id, d] of Object.entries(defs)) if (d.organ === 'heart') d.stages.forEach((s, i) => { const w = id + ' ' + (i + 1); for (const [p, c] of Object.entries(s.change || {})) { t(known(p), w + ' changes ' + p); for (const q of c.spots || []) ref(q.at, w); if (c.anchor) ref(c.anchor, w); } for (const r of (s.flow && s.flow.routes) || []) r.route.forEach(q => ref(q, w)); for (const m of s.imaging) { ref(m.mark, w); ref(m.center, w); (m.through || []).forEach(q => ref(q, w)); } if (s.cut) { (s.cut.through || []).forEach(q => ref(q, w)); (s.cut.keep || []).forEach(q => t(known(q), w + ' keeps ' + q)); } });
console.log(`${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
