// sw v1.7.1 precaches the shell + search indexes only (sections cached on open or with the download button).
// Update dom-test's old assertion that data/heart.json is in the SW shell.
import fs from 'node:fs';
const f = 'tests/dom-test.mjs';
let s = fs.readFileSync(f, 'utf8');
const old = `ok(shellList.some(u => u === './data/heart.json'), 'sw يخزّن بيانات القلب');`;
if (!s.includes(old)) { console.log('dom-test already updated'); process.exit(0); }
const neu = `ok(shellList.some(u => u === './data/indexes/search-index.json') && shellList.some(u => u === './data/indexes/aliases.json'), 'sw يخزّن فهارس البحث والتكرارات');\nok(!shellList.some(u => u === './data/heart.json') && shellList.length < 26, 'sw لا يحمّل كل الأقسام عند أول زيارة (تخزين كسول: ' + shellList.length + ' ملف)');`;
s = s.replace(old, neu);
fs.writeFileSync(f, s);
console.log('dom-test updated');
