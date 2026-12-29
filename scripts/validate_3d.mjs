// Validates the 3D animation files against the manifest: parts, marks, routes, structure, coverage.
// Usage: node scripts/validate_3d.mjs (exit 1 on any error)
import { readJson, exists, sections } from './lib_data.mjs';

const man = readJson('batinah3d/assets/manifest.json');
const errors = [], warns = [];
const secs = sections();
let totalAnim = 0, totalStages = 0, covA = 0, covT = 0;
const cover = [];
for (const s of secs) {
  const p = 'batinah3d/animations/' + s.id + '.json';
  const docS = readJson('data/' + s.id + '.json');
  covT += docS.diseases.length;
  if (!exists(p)) { cover.push(s.id + ': 0/' + docS.diseases.length); continue; }
  const a = readJson(p);
  const ids = new Set(docS.diseases.map(d => d.id));
  let n = 0;
  for (const [did, d] of Object.entries(a.diseases)) {
    n++; totalAnim++;
    if (!ids.has(did)) { warns.push(s.id + '/' + did + ': animation entry not linked to a disease in data/' + s.id + '.json'); continue; }
    const org = man.organs[d.organ];
    if (!org) { errors.push(s.id + '/' + did + ': unknown organ ' + d.organ); continue; }
    const parts = new Map(org.parts.map(x => [x.id, x])), marks = org.marks || {};
    const chk = (ref, where) => {
      if (Array.isArray(ref)) { if (ref.length !== 3 || !ref.every(x => typeof x === 'number')) errors.push(s.id + '/' + did + ' ' + where + ': bad coord ' + JSON.stringify(ref)); return; }
      if (typeof ref !== 'string') { errors.push(s.id + '/' + did + ' ' + where + ': bad ref'); return; }
      if (ref.startsWith('mark:')) { if (!(ref.slice(5) in marks)) errors.push(s.id + '/' + did + ' ' + where + ': unknown mark ' + ref); return; }
      const m = /^([A-Za-z0-9_]+)(~)?(?:@([0-9.]+)-([0-9.]+))?$/.exec(ref);
      const base = m ? m[1] : ref.split('@')[0].split(':')[0];
      if (!parts.has(base)) { errors.push(s.id + '/' + did + ' ' + where + ': unknown part ' + ref); return; }
      if (ref.includes('@') && !parts.get(base).line) errors.push(s.id + '/' + did + ' ' + where + ': part has no line ' + ref);
    };
    if (!Array.isArray(d.stages) || d.stages.length < 2 || d.stages.length > 6) errors.push(s.id + '/' + did + ': needs 2-6 stages (has ' + ((d.stages || []).length) + ')');
    for (const [si, st] of (d.stages || []).entries()) {
      totalStages++;
      for (const k of ['name', 'change', 'flow', 'signs', 'imaging', 'captions', 'camera']) if (!(k in st)) errors.push(s.id + '/' + did + ' stage ' + si + ': missing ' + k);
      if (!st.change || !Object.keys(st.change).length) errors.push(s.id + '/' + did + ' stage ' + si + ': empty change');
      for (const [pid, c] of Object.entries(st.change || {})) {
        if (!parts.has(pid)) { errors.push(s.id + '/' + did + ' stage ' + si + ': change part ' + pid); continue; }
        for (const sp of (c.spots || [])) { if (!('id' in sp && 'at' in sp && 'r' in sp)) errors.push(s.id + '/' + did + ' stage ' + si + ': spot keys'); chk(sp.at, 'stage ' + si + ' spot'); }
        if (c.anchor !== undefined) chk(c.anchor, 'stage ' + si + ' anchor');
      }
      const f = st.flow || {};
      if (!Array.isArray(f.routes) || f.routes.length > 4) errors.push(s.id + '/' + did + ' stage ' + si + ': routes');
      for (const r of (f.routes || [])) { if (!Array.isArray(r.route) || r.route.length < 2) errors.push(s.id + '/' + did + ' stage ' + si + ': route too short'); (r.route || []).forEach(x => chk(x, 'stage ' + si + ' route')); }
      for (const sg of (st.signs || [])) { if (sg.site !== 'skin' && !(sg.site in (man.body.sites || {}))) errors.push(s.id + '/' + did + ' stage ' + si + ': sign site ' + sg.site); }
      for (const im of (st.imaging || [])) { if (!['XRAY', 'CT', 'MRI', 'US', 'ECG'].includes(im.type)) errors.push(s.id + '/' + did + ' stage ' + si + ': image type ' + im.type); }
      if (!st.captions || !st.captions.length) errors.push(s.id + '/' + did + ' stage ' + si + ': captions');
    }
  }
  covA += n;
  cover.push(s.id + ': ' + n + '/' + docS.diseases.length);
}
console.log('validate_3d: ' + totalAnim + ' animated diseases · ' + totalStages + ' stages · coverage ' + covA + '/' + covT + ' · ' + errors.length + ' errors');
console.log('  ' + cover.filter(x => x.indexOf(': 0/') !== 0).join(' | '));
warns.slice(0, 10).forEach(w => console.log('  warn: ' + w));
errors.slice(0, 30).forEach(e => console.log('  ERROR: ' + e));
process.exit(errors.length ? 1 : 0);
