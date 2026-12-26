// 3D data and app-link tests, no libraries: node tests/viewer3d-test.mjs
// Every animation id must lead to a disease record, and the app shows a 3D button only for an animation that can be opened.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8'), readJson = p => JSON.parse(read(p));
let pass = 0; const failed = [];
const ok = (c, m) => { if (c) pass++; else { failed.push(m); console.log('  FAIL ' + m); } };
const dupKeys = (text, from) => { // JSON.parse hides repeated keys, so the ids of the diseases are read from the text
  const seen = new Set(), dup = []; for (const m of text.slice(text.indexOf(from)).matchAll(/"([\w-]+)":\{"name":\{"ar"/g)) { if (seen.has(m[1])) dup.push(m[1]); seen.add(m[1]); } return dup;
};

console.log('1) ids and links');
const sections = readJson('data/sections.json').sections, man = readJson('batinah3d/assets/manifest.json');
const files = fs.readdirSync(path.join(ROOT, 'batinah3d/animations')).map(f => f.replace('.json', ''));
ok(files.every(f => man.sections.includes(f)) && man.sections.every(s => files.includes(s)), 'the manifest lists exactly the sections that have an animation file');
const coverage = {};
for (const s of sections) {
  const recs = readJson(`data/${s.id}.json`).diseases, ids = new Set(recs.map(d => d.id));
  ok(ids.size === recs.length, `${s.id}: disease ids are unique`);
  for (const d of recs) if (d.model3d) { const q = new URLSearchParams(d.model3d.split('?')[1]); ok(d.model3d.startsWith('batinah3d/viewer.html?') && q.get('section') === s.id && q.get('disease') === d.id, `${s.id}/${d.id}: model3d points to its own page`); }
  if (!files.includes(s.id)) continue;
  const text = read(`batinah3d/animations/${s.id}.json`), A = JSON.parse(text), keys = Object.keys(A.diseases);
  ok(A.section === s.id, `${s.id}: section name in the file`); ok(!dupKeys(text, '"diseases":{').length, `${s.id}: no repeated animation ids`);
  for (const k of keys) {
    const a = A.diseases[k], organ = man.organs[a.organ], w = `${s.id}/${k}`;
    ok(ids.has(k) ? !a.record : ids.has(a.record), `${w}: is a disease record, or names the record that covers it`);
    ok(!!organ, `${w}: organ ${a.organ} is in the manifest`); ok(Array.isArray(a.stages) && a.stages.length > 0, `${w}: has stages`); ok(!!(a.name.ar && a.name.en && a.classification.source), `${w}: names and source`);
    if (!organ) continue; const parts = new Set(organ.parts.map(p => p.id));
    for (const [i, st] of a.stages.entries()) {
      ok(Object.keys(st.change).length > 0 && Object.keys(st.change).every(p => parts.has(p)), `${w}[${i}]: changes real parts of the organ`);
      ok(st.captions.length > 0 && st.captions.every(c => c.ar && c.en) && !!(st.name.ar && st.name.en), `${w}[${i}]: Arabic and English text`);
      ok(st.signs.every(g => g.site === 'skin' || man.body.sites[g.site]), `${w}[${i}]: signs are on known body sites`);
      if (i) ok(JSON.stringify(st.change) !== JSON.stringify(a.stages[i - 1].change), `${w}[${i}]: differs from the stage before`);
    }
    if (a.representation) { ok(['complete', 'partial'].includes(a.representation.level) && a.representation.real.en && a.representation.limits.en, `${w}: says what is real and what is not`); ok((a.refs || []).length > 0, `${w}: has references`); }
  }
  for (const [old, now] of Object.entries(A.aliases || {})) ok(!ids.has(old) && !A.diseases[old] && !!A.diseases[now], `${s.id}: alias ${old} leads to ${now}`);
  coverage[s.id] = { records: recs.length, with3d: recs.filter(d => A.diseases[d.id]).length, extra: keys.filter(k => !ids.has(k)), missing: recs.filter(d => !A.diseases[d.id]).map(d => d.id) };
}

console.log('2) the 3D button of the app');
function app(seed = {}, broken = () => null) {
  const el = { innerHTML: '' }, store = new Map(Object.entries(seed)), on = {}, asked = [];
  const document = { readyState: 'complete', title: '', documentElement: { setAttribute() {} }, body: { appendChild() {} }, createElement: () => ({}), getElementById: id => (id === 'app' ? el : null), addEventListener() {} };
  const fetch = async u => { const p = String(u).replace(/^\.\//, ''); asked.push(p); const b = broken(p); if (b === 'offline') throw new TypeError('offline'); if (b) return { ok: true, status: 200, json: async () => b }; const f = path.join(ROOT, p); return fs.existsSync(f) ? { ok: true, status: 200, json: async () => readJson(p) } : { ok: false, status: 404 }; };
  const window = { addEventListener: (e, f) => { on[e] = f; }, scrollTo() {}, matchMedia: () => ({ matches: false }) }, location = { hash: '' };
  const ctx = { window, document, location, fetch, localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) }, navigator: {}, console, setTimeout, clearTimeout, Promise, URL, encodeURIComponent, decodeURIComponent, Date };
  vm.createContext(ctx); vm.runInContext(read('app.js'), ctx);
  const wait = () => new Promise(r => setTimeout(r, 60));
  return { store, on, asked, wait, B: window.Batinah, async open(h) { location.hash = h; on.hashchange(); await wait(); await wait(); const m = el.innerHTML.match(/class="btn-3d" href="([^"]+)"/); return m ? m[1].replace(/&amp;/g, '&') : null; } };
}
const a = app(); await a.wait(); await a.wait();
for (const s of files) { const c = coverage[s], A = readJson(`batinah3d/animations/${s}.json`);
  for (const id of [...readJson(`data/${s}.json`).diseases.map(d => d.id)]) { const h = await a.open(`#/d/${s}/${id}`), has = !!A.diseases[id]; if (has !== !!h) ok(false, `${s}/${id}: button ${h ? 'shown without' : 'missing with'} an animation`); else pass++; if (h) { const q = new URLSearchParams(h.split('?')[1]); ok(q.get('disease') === id && q.get('section') === s && q.get('from') === `${s}/${id}/definition`, `${s}/${id}: link carries the way back`); } } }
const t1 = await a.open('#/d/heart/atrial-fibrillation/treatment'); ok(new URLSearchParams(t1.split('?')[1]).get('from') === 'heart/atrial-fibrillation/treatment', 'the open tab is part of the way back');
a.B.setLang('ar'); const t2 = await a.open('#/d/heart/atrial-fibrillation'); ok(new URLSearchParams(t2.split('?')[1]).get('lang') === 'ar', 'the language is part of the link');
a.store.set('batinah_lang', 'en'); a.on.pageshow({ persisted: true }); ok(a.B.getLang() === 'en', 'a language changed in the viewer is taken over on return');
const real = readJson('batinah3d/animations/heart.json'), empty = { diseases: { ...real.diseases, 'atrial-fibrillation': { ...real.diseases['atrial-fibrillation'], stages: [] } } };
const b = app({}, p => (p === 'batinah3d/animations/heart.json' ? empty : null)); await b.wait(); ok(!await b.open('#/d/heart/atrial-fibrillation'), 'model3d with an empty animation shows no button'); ok(!!await b.open('#/d/heart/vsd'), 'the other diseases keep theirs');
let off = true; const c = app({}, p => (off && p.startsWith('batinah3d/') ? 'offline' : null)); await c.wait(); ok(!await c.open('#/d/heart/vsd'), 'no button while the animation file cannot be read'); ok(c.asked.filter(p => p.startsWith('batinah3d/')).length <= 3, 'a failed read is not repeated in a loop'); off = false; ok(!!await c.open('#/d/heart/atrial-fibrillation'), 'the button comes back with the connection');

for (const [s, v] of Object.entries(coverage)) console.log(`${s}: ${v.with3d} of ${v.records} records have 3D${v.extra.length ? '; extra definitions: ' + v.extra.join(', ') : ''}${v.missing.length ? '; without 3D: ' + v.missing.length : ''}`);
console.log(`\n${pass} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
