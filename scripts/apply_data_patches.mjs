// Applies the data patches (4th MCQ + chest 3D expansion) and repairs single-point flow routes. Idempotent.
import { readJson, writeJson, exists, readPatch, read } from './lib_data.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib_data.mjs';
let changed = [];
const mp0 = readPatch('data/patches/mcq4-2026-12-29.json');
const mp = mp0 && mp0.items && mp0.items.length ? mp0 : null;
if (mp) {
  let added = 0, skipped = 0;
  const bySec = new Map();
  for (const it of mp.items) { if (!bySec.has(it.section)) bySec.set(it.section, []); bySec.get(it.section).push(it); }
  for (const [sid, items] of bySec) {
    const doc = readJson('data/' + sid + '.json');
    let n = 0;
    for (const it of items) {
      const d = doc.diseases.find(x => x.id === it.id);
      if (!d) { console.warn('patch: disease not found', sid + '/' + it.id); continue; }
      if ((d.mcq || []).some(m => JSON.stringify(m.q) === JSON.stringify(it.mcq.q))) { skipped++; continue; }
      if (!Array.isArray(d.mcq)) d.mcq = [];
      if (d.mcq.length >= 4) { skipped++; continue; }
      d.mcq.push(it.mcq); n++; added++;
    }
    if (n) writeJson('data/' + sid + '.json', doc);
  }
  changed.push('mcq4: +' + added + ' questions (' + skipped + ' already present)');
}
const tp = readPatch('data/patches/chest3d-2026-12-29.json');
if (tp && exists('batinah3d/animations/chest.json')) {
  const anim = readJson('batinah3d/animations/chest.json');
  let added = 0;
  for (const [id, d] of Object.entries(tp.diseases)) { if (!anim.diseases[id]) { anim.diseases[id] = d; added++; } }
  if (tp.aliases) anim.aliases = Object.assign({}, anim.aliases || {}, tp.aliases);
  if (added) { anim.version = tp.version || anim.version; writeJson('batinah3d/animations/chest.json', anim); }
  changed.push('chest3d: +' + added + ' diseases (total ' + Object.keys(anim.diseases).length + ')');
}
// Repair flow routes with fewer than 2 points (the engine needs at least two) by repeating the single point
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
