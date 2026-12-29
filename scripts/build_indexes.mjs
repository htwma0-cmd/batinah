// Builds data/indexes/{diseases,search-index,aliases}.json (--check: verify committed files match)
import fs from 'node:fs';
import { readJson, writeJson, exists, sections, norm, ROOT } from './lib_data.mjs';
import path from 'node:path';

const args = process.argv.slice(2), CHECK = args.includes('--check');
const secs = sections();
const generated = '2026-12-29';
const STOP = new Set(('the and for with from that this into your have been were was are not but its can may also more most than then when they them their there which while what who whom will would should could about after before over under between during other such only same very much many some any each both few own too then once here all any both').split(' '));
const words = s => (String(s || '').match(/[A-Za-z][A-Za-z0-9+.-]{2,}|[\u0621-\u064A]{3,}/g) || []);

const items = [], entries = [], dupMap = new Map();
let imgCounts = {};
for (const s of secs) {
  const ip = 'data/images/' + s.id + '.json';
  if (exists(ip)) { const im = readJson(ip); imgCounts[s.id] = {}; for (const [k, v] of Object.entries(im)) imgCounts[s.id][k] = Array.isArray(v) ? v.length : 0; }
  const an = exists('batinah3d/animations/' + s.id + '.json') ? readJson('batinah3d/animations/' + s.id + '.json') : { diseases: {} };
  const has3d = id => { const x = an.diseases[id]; return !!(x && x.organ && Array.isArray(x.stages) && x.stages.length); };
  const doc = readJson('data/' + s.id + '.json');
  for (const d of doc.diseases) {
    const key = s.id + '/' + d.id;
    if (dupMap.has(d.id)) dupMap.get(d.id).push(key); else dupMap.set(d.id, [key]);
    const nameEn = d.name_en || '', nameAr = d.name || '';
    const nimg = (imgCounts[s.id] || {})[d.id] || 0;
    items.push({ s: s.id, i: d.id, e: nameEn, a: nameAr, t: has3d(d.id) ? 1 : 0, m: (d.mcq || []).length, g: nimg, c: d.complete ? 1 : 0 });
    // keywords: distinctive tokens from the whole record, both languages
    const all = [];
    const walk = v => { if (v == null) return; if (typeof v === 'string') all.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (typeof v === 'object') Object.values(v).forEach(walk); };
    walk(d.definition); walk(d.symptoms); walk(d.physiology); walk(d.ddx); walk(d.exam); walk(d.investigations); walk(d.treatment);
    const tok = new Map();
    for (const w of words(all.join(' '))) {
      const lw = w.toLowerCase(); if (lw.length < 4 || STOP.has(lw)) continue;
      tok.set(lw, (tok.get(lw) || 0) + 1);
    }
    // eponyms and abbreviations first (mid-sentence capitals like Killip, ABCD2), then the rest
    const special = [];
    for (const w of (all.join(" ").match(/\b[A-Z][a-z]{3,}\b|\b[A-Z]{2,6}\b/g) || [])) { const lw = w.toLowerCase(); if (lw.length >= 4 && !STOP.has(lw) && !special.includes(lw)) special.push(lw); }
    const rest = [...tok.keys()].filter(w => !norm(nameEn).includes(w) && !norm(nameAr).includes(w) && !special.includes(w));
    const kw = special.concat(rest).slice(0, 48).join(" ");
    const snip = String((d.definition && (d.definition.en || d.definition.ar)) || '').replace(/\s+/g, ' ').slice(0, 180);
    entries.push({ s: s.id, i: d.id, e: nameEn, a: nameAr, k: kw, x: snip });
  }
}
const groups = [];
for (const [id, list] of dupMap) if (list.length > 1) groups.push({ id, canonical: list[0], entries: list, aliases: list.slice(1) });
const diseases = { generated, count: items.length, items };
const searchIndex = { generated, count: entries.length, entries };
const aliases = { generated, duplicate_ids: groups.length, groups };
const files = { 'data/indexes/diseases.json': diseases, 'data/indexes/search-index.json': searchIndex, 'data/indexes/aliases.json': aliases };
if (CHECK) {
  let diff = 0;
  for (const [p, o] of Object.entries(files)) {
    const want = JSON.stringify(o);
    const have = fs.existsSync(path.join(ROOT, p)) ? fs.readFileSync(path.join(ROOT, p), 'utf8').trim() : '';
    if (have !== want) { console.error('out of date: ' + p); diff++; }
  }
  console.log(diff ? 'indexes: ' + diff + ' file(s) need rebuilding' : 'indexes: up to date (' + items.length + ' diseases)');
  process.exit(diff ? 1 : 0);
} else {
  for (const [p, o] of Object.entries(files)) writeJson(p, o);
  console.log('indexes written: ' + items.length + ' diseases · ' + groups.length + ' duplicate-id groups');
}
