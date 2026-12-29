// Applies the data patches (4th MCQ for 80 diseases + chest 3D expansion). Idempotent.
import { readJson, writeJson, exists, readPatch } from './lib_data.mjs';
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
console.log(changed.length ? 'applied: ' + changed.join(' · ') : 'nothing to apply');
