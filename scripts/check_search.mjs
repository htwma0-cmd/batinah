// node scripts/check_search.mjs — the fast index answers Killip (Arabic UI, English term) and Arabic terms without loading any section file.
import fs from 'node:fs';
const idx = JSON.parse(fs.readFileSync('data/indexes/search-index.json', 'utf8'));
const aliases = JSON.parse(fs.readFileSync('data/indexes/aliases.json', 'utf8'));
const norm = s => String(s || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase().trim();
const search = q => { const nq = norm(q), hits = []; for (const e of idx.entries) { const nameHit = norm(e.e).includes(nq) || norm(e.a).includes(nq); const bodyHit = !nameHit && norm(e.k || '').includes(nq); if (nameHit || bodyHit) hits.push({ sid: e.s, did: e.i, where: nameHit ? 'name' : 'content' }); } return hits; };
let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('FAIL ' + m); } };
t(Array.isArray(idx.entries) && idx.entries.length === 600, 'search index has 600 entries: ' + idx.entries.length);
t(Array.isArray(aliases.groups) && aliases.groups.length > 0, 'aliases has duplicate-id groups: ' + aliases.groups.length);
const k = search('Killip');
t(k.length >= 1 && k.some(h => h.did === 'acute-coronary-syndrome'), 'Killip -> ACS (hits ' + k.length + ')');
const a = search('تامور');
t(a.length >= 1, 'Arabic term تامور matches (hits ' + a.length + ')');
const acs = aliases.groups.find(g => g.entries.indexOf('heart/acute-coronary-syndrome') >= 0);
t(!!acs, 'ACS is in a duplicate-id group');
const cost = fs.statSync('data/indexes/search-index.json').size;
t(cost < 700000, 'search index small: ' + Math.round(cost / 1024) + ' KB (vs 17.3 MB of sections)');
console.log('search index ' + Math.round(cost / 1024) + ' KB · Killip -> ' + k.map(x => x.did).join(', ') + ' · تامور hits: ' + a.length + ' · alias groups: ' + aliases.groups.length);
console.log(ok + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
