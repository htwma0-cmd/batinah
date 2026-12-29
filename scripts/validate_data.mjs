// يتحقق من بيانات الباطنة: الحقول والأنواع واللغتان وMCQs والتوازن والمراجع والصور والمعرّفات
// Usage: node scripts/validate_data.mjs   (exit 1 on any error)
import { readJson, exists, sections, read } from './lib_data.mjs';

const errors = [], warns = [];
const err = (m) => errors.push(m);
const secs = sections();
const isLang = v => v && typeof v === 'object' && typeof v.en === 'string' && v.en.trim() && typeof v.ar === 'string' && v.ar.trim();
const nonEmpty = v => Array.isArray(v) ? v.length > 0 : typeof v === 'string' ? v.trim().length > 0 : !!v;
const TAB = ['definition', 'physiology', 'symptoms', 'exam', 'investigations', 'ddx', 'treatment', 'cases', 'mcq'];

if (secs.length !== 13) err('sections.json: expected 13 sections, got ' + secs.length);
if (new Set(secs.map(s => s.id)).size !== secs.length) err('sections.json: duplicate section ids');
const aliases = exists('data/indexes/aliases.json') ? readJson('data/indexes/aliases.json') : { groups: [] };
const knownDup = new Set(); (aliases.groups || []).forEach(g => g.entries.forEach(k => knownDup.add(k)));
const animCache = {};
const animFor = sid => { if (!(sid in animCache)) { const p = 'batinah3d/animations/' + sid + '.json'; animCache[sid] = exists(p) ? readJson(p) : { diseases: {} }; } return animCache[sid]; };

let total = 0, mcq = 0, byId = new Map(), images = 0, imagesFor = new Map();
for (const s of secs) {
  const p = 'data/' + s.id + '.json';
  if (!exists(p)) { err('missing ' + p); continue; }
  const doc = readJson(p);
  if (!doc.section || doc.section.id !== s.id) err(s.id + ': doc.section.id mismatch');
  if (!Array.isArray(doc.diseases)) { err(s.id + ': diseases is not an array'); continue; }
  if (doc.diseases.length !== s.count) err(s.id + ': section count ' + s.count + ' != ' + doc.diseases.length);
  if (doc.diseases.length !== doc.count) err(s.id + ': doc.count != diseases.length');
  const ans = [0, 0, 0, 0], ids = new Set();
  const imDoc = exists('data/images/' + s.id + '.json') ? readJson('data/images/' + s.id + '.json') : null;
  for (const d of doc.diseases) {
    const k = s.id + '/' + d.id; total++;
    if (!d.id || !/^[a-z0-9-]+$/.test(d.id)) err(k + ': bad id');
    if (ids.has(d.id)) err(k + ': duplicate id in section'); ids.add(d.id);
    if (byId.has(d.id)) { byId.get(d.id).push(k); } else byId.set(d.id, [k]);
    for (const f of ['name', 'name_en']) if (!nonEmpty(d[f])) err(k + ': missing ' + f);
    if (d.section !== s.id) err(k + ': section field is ' + d.section);
    if (typeof d.complete !== 'boolean') err(k + ': complete must be boolean');
    if (d.complete) {
      for (const t of TAB) if (!nonEmpty(d[t])) err(k + ': empty tab ' + t);
      if (!isLang(d.definition)) err(k + ': definition must be {en,ar}');
      if (d.physiology && !Array.isArray(d.physiology)) err(k + ': physiology must be array');
      if (d.symptoms && !Array.isArray(d.symptoms)) err(k + ': symptoms must be array');
      for (const f of ['exam', 'investigations', 'treatment']) if (!Array.isArray(d[f]) || !d[f].every(x => isLang(x.title) && isLang(x.text))) err(k + ': ' + f + ' items need {title,text} bilingual');
      if (!Array.isArray(d.ddx) || !d.ddx.every(x => isLang(x.name) && isLang(x.why))) err(k + ': ddx items need {name,why} bilingual');
      if (!Array.isArray(d.cases) || !d.cases.every(c => isLang(c.title) && isLang(c.story) && isLang(c.findings) && isLang(c.dx) && isLang(c.plan))) err(k + ': cases need 5 bilingual fields');
      if (!Array.isArray(d.refs) || !d.refs.length) err(k + ': refs empty');
      if (!Array.isArray(d.mcq) || d.mcq.length < 4) err(k + ': needs at least 4 MCQ (has ' + ((d.mcq || []).length) + ')');
      for (const [qi, m] of (d.mcq || []).entries()) {
        mcq++;
        if (!isLang(m.q)) err(k + ' mcq' + qi + ': q must be {en,ar}');
        if (!Array.isArray(m.options) || m.options.length !== 4) err(k + ' mcq' + qi + ': needs 4 options');
        else if (!m.options.every(isLang)) err(k + ' mcq' + qi + ': options must be {en,ar}');
        if (!Number.isInteger(m.answer) || m.answer < 0 || m.answer > 3) err(k + ' mcq' + qi + ': answer must be 0..3');
        else ans[m.answer]++;
        if (!isLang(m.explain)) err(k + ' mcq' + qi + ': explain must be {en,ar}');
        const seenOpt = new Set((m.options || []).map(o => (o.en || '').toLowerCase()));
        if (seenOpt.size !== 4) err(k + ' mcq' + qi + ': duplicate option text');
      }
    }
    if (d.model3d) {
      const m = /disease=([a-z0-9-]+)/.exec(d.model3d);
      if (m) { const a = animFor(s.id); if (!a.diseases[m[1]]) warns.push(k + ': model3d points to ' + m[1] + ' which has no animation'); else if (!knownDup.size || true) { /* ok */ } }
    }
    const n = imDoc ? (imDoc[d.id] || []).length : 0; images += n; imagesFor.set(k, n);
  }
  const n = doc.diseases.length;
  for (let i = 0; i < 4; i++) if (n && ans[i] / (ans.reduce((a, b) => a + b, 0) || 1) > 0.3501) err(s.id + ': answer slot ' + i + ' is ' + (100 * ans[i] / ans.reduce((a, b) => a + b, 0)).toFixed(1) + '% (>35%)');
  if (imDoc) {
    let bad = 0;
    for (const [did, arr] of Object.entries(imDoc)) {
      if (!ids.has(did)) { err(s.id + ' images: unknown disease ' + did); continue; }
      if (!Array.isArray(arr) || arr.length > 20) { err(s.id + ' images ' + did + ': invalid list'); continue; }
      for (const r of arr) if (!r.thumb || !r.page || !r.caption || !r.license || !r.credit) bad++;
    }
    if (bad) err(s.id + ' images: ' + bad + ' records missing credit/thumb/page/caption/license');
  } else err(s.id + ': data/images/' + s.id + '.json missing');
}
// duplicate ids across sections must be recorded in the aliases index
const dups = [...byId.entries()].filter(([, v]) => v.length > 1);
for (const [id, list] of dups) list.forEach(k => { if (!knownDup.has(k)) err('duplicate id ' + id + ' (' + list.join(', ') + ') not in data/indexes/aliases.json'); });
if (dups.length !== (aliases.duplicate_ids || 0)) warns.push('duplicate-id groups now ' + dups.length + ', index says ' + (aliases.duplicate_ids || 0));
if (total !== 600) err('total diseases ' + total + ' (expected 600)');
// offline shell files referenced by sw.js must exist
const sw = read('sw.js');
for (const m of sw.matchAll(/'(\.[\/][\w./-]+)'/g)) { const u = m[1]; if (u === './' || u.startsWith('./batinah-shell')) continue; if (!exists(u.replace(/^\.\//, ''))) err('sw.js precache: missing ' + u); }

console.log('validate_data: ' + total + ' diseases · ' + mcq + ' MCQ · ' + images + ' images · ' + dups.length + ' duplicate-id groups · ' + errors.length + ' errors · ' + warns.length + ' warnings');
warns.slice(0, 10).forEach(w => console.log('  warn: ' + w));
errors.slice(0, 40).forEach(e => console.log('  ERROR: ' + e));
process.exit(errors.length ? 1 : 0);
