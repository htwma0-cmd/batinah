// Applies the data patches (4th MCQ + chest 3D expansion) and repairs single-point flow routes. Idempotent.
import { readJson, writeJson, exists, readPatch, read, ROOT } from './lib_data.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const changed = [];

function b64Text(file) {
  const s = read(file).replace(/^B64\s*\n/, '').replace(/\s+/g, '');
  return JSON.parse(zlib.gunzipSync(Buffer.from(s, 'base64')).toString('utf8'));
}

// 1) 4th MCQ patch: independent chunks data/patches/mcq4-k01.b64.txt … k08
const items = [];
for (let i = 1; i <= 12; i++) {
  const f = 'data/patches/mcq4-k' + String(i).padStart(2, '0') + '.b64.txt';
  if (!exists(f)) continue;
  try { const p = b64Text(f); (p.items || []).forEach(x => items.push(x)); }
  catch (e) { console.warn('mcq4 chunk unreadable', f, e.message); }
}
if (items.length) {
  let added = 0, skipped = 0, bad = 0, missing = 0;
  const bySec = new Map();
  for (const it of items) {
    const m = it.mcq || {};
    const ok = m.q && m.q.ar && m.q.en && Array.isArray(m.options) && m.options.length === 4 && m.options.every(o => o.ar && o.en) && Number.isInteger(m.answer) && m.answer >= 0 && m.answer < 4 && m.explain && m.explain.ar && m.explain.en;
    if (!ok) { bad++; continue; }
    if (!bySec.has(it.section)) bySec.set(it.section, []);
    bySec.get(it.section).push(it);
  }
  for (const [sid, list] of bySec) {
    const doc = readJson('data/' + sid + '.json');
    let n = 0;
    for (const it of list) {
      const d = doc.diseases.find(x => x.id === it.id);
      if (!d) { missing++; console.warn('patch: disease not found', sid + '/' + it.id); continue; }
      if (!Array.isArray(d.mcq)) d.mcq = [];
      if (d.mcq.some(m => (m.q && m.q.ar === it.mcq.q.ar) || (m.q && m.q.en === it.mcq.q.en))) { skipped++; continue; }
      if (d.mcq.length >= 4) { skipped++; continue; }
      d.mcq.push(it.mcq); n++; added++;
    }
    if (n) writeJson('data/' + sid + '.json', doc);
  }
  changed.push('mcq4: +' + added + ' questions (' + skipped + ' already present, ' + bad + ' invalid, ' + missing + ' missing disease)');
}

// 2) chest 3D expansion
const tp = readPatch('data/patches/chest3d-2026-12-29.json');
if (tp && tp.diseases && exists('batinah3d/animations/chest.json')) {
  const anim = readJson('batinah3d/animations/chest.json');
  let added = 0;
  for (const [id, d] of Object.entries(tp.diseases)) { if (!anim.diseases[id]) { anim.diseases[id] = d; added++; } }
  if (tp.aliases) anim.aliases = Object.assign({}, anim.aliases || {}, tp.aliases);
  if (added) { anim.version = tp.version || anim.version; writeJson('batinah3d/animations/chest.json', anim); }
  changed.push('chest3d: +' + added + ' diseases (total ' + Object.keys(anim.diseases).length + ')');
}

// 2b) link a ready heart animation to its disease page (rename orphan key, keep the old id as alias)
if (exists('batinah3d/animations/heart.json')) {
  const la = readJson('batinah3d/animations/heart.json');
  const moves = [['pericardial-effusion', 'cardiac-tamponade']];
  const moved = [];
  for (const [from, to] of moves) {
    if (la.diseases[from] && !la.diseases[to]) {
      la.diseases[to] = la.diseases[from]; delete la.diseases[from];
      la.aliases = Object.assign({}, la.aliases || {}, { [from]: to });
      moved.push(from + '->' + to);
    }
  }
  if (moved.length) { writeJson('batinah3d/animations/heart.json', la); changed.push('heart links: ' + moved.join(', ')); }
}

// 3) repair flow routes with fewer than 2 points (the engine needs at least two)
let fixed = 0;
const adir = path.join(ROOT, 'batinah3d/animations');
if (fs.existsSync(adir)) {
  for (const f of fs.readdirSync(adir).filter(x => x.endsWith('.json'))) {
    const p = 'batinah3d/animations/' + f, a = readJson(p); let dirty = false;
    for (const d of Object.values(a.diseases || {})) {
      for (const st of (d.stages || [])) {
        for (const r of ((st.flow && st.flow.routes) || [])) {
          if (!Array.isArray(r.route)) { r.route = [r.route, r.route]; dirty = true; fixed++; }
          else if (r.route.length === 1) { r.route = [r.route[0], r.route[0]]; dirty = true; fixed++; }
        }
      }
    }
    if (dirty) writeJson(p, a);
  }
  if (fixed) changed.push('routes repaired: ' + fixed);
}
console.log(changed.length ? 'applied: ' + changed.join(' · ') : 'nothing to apply');
