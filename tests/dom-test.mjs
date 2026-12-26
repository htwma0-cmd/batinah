// اختبار بسيط للبيانات والدوم — تطبيق الباطنة (بلا مكتبات خارجية)
// Batinah data + DOM test: English is the default language, the AR toggle switches to Arabic and persists.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) { pass++; console.log('  ✅ ' + msg); } else { fail++; console.log('  ❌ ' + msg); } }
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const readJson = p => JSON.parse(read(p));

console.log('١) الملفات والبيانات');
const sections = readJson('data/sections.json');
ok(sections.sections.length === 13, 'عدد الأقسام ١٣');
ok(new Set(sections.sections.map(s => s.id)).size === 13, 'معرّفات الأقسام فريدة');
const tabKeys = ['definition', 'physiology', 'symptoms', 'exam', 'investigations', 'ddx', 'treatment', 'cases', 'mcq'];
let total = 0, totalComplete = 0, allIds = new Set();
for (const s of sections.sections) {
  const doc = readJson('data/' + s.id + '.json');
  ok(doc.diseases.length === 20, `قسم ${s.id}: ٢٠ مرضاً`);
  ok(doc.count === 20 && doc.complete_count === s.complete_count, `قسم ${s.id}: العدّادات متطابقة`);
  total += doc.diseases.length;
  for (const d of doc.diseases) {
    const key = s.id + '/' + d.id;
    ok(!allIds.has(key), `معرّف فريد ${key}`);
    allIds.add(key);
    ok(!!d.name && !!d.name_en, `عنوان ${key}`);
    ok(!!d.name_en, `العنوان الإنجليزي ${key}`);
    if (d.complete) {
      totalComplete++;
      for (const k of tabKeys) {
        const v = d[k];
        let has;
        if (Array.isArray(v)) has = v.length > 0;
        else if (typeof v === 'string') has = v.trim().length > 0;
        else if (v && typeof v === 'object') has = !!(v.en || v.ar);
        else has = false;
        if (!has) ok(false, `${key}: الحقل ${k} غير فارغ`);
      }
      for (const m of d.mcq) {
        if (m.options.length !== 4 || !(m.answer >= 0 && m.answer < 4) || !m.explain) ok(false, `${key}: سؤال MCQ سليم`);
      }
      if (!d.refs || !d.refs.length) ok(false, `${key}: مراجع`);
    }
  }
}
ok(total === 260, 'إجمالي العناوين ٢٦٠');
ok(totalComplete === 260, 'كل الأمراض مكتملة (٢٦٠)');
ok(readJson('data/heart.json').complete_count === 20, 'heart.json فيه ٢٠ مكتملاً');

console.log('٢) الروابط والأصول واللغة');
const index = read('index.html');
ok(index.includes('./app.js') && index.includes('./style.css') && index.includes('./manifest.webmanifest'), 'index.html يربط app.js/style.css/manifest');
ok(index.includes('lang="en"') && index.includes('dir="ltr"'), 'index.html يفتح بالإنجليزية LTR افتراضياً');
ok(index.includes('batinah_lang'), 'index.html يقرأ اللغة المحفوظة قبل الرسم');
const manifest = readJson('manifest.webmanifest');
for (const ic of manifest.icons) ok(fs.existsSync(path.join(ROOT, ic.src.replace('./', ''))), 'أيقونة موجودة ' + ic.src);
const sw = read('sw.js');
ok(sw.includes("'batinah-shell-v1.2.4'"), 'sw.js على الإصدار batinah-shell-v1.2.4');
const shellList = [...sw.matchAll(/'(.(\/[^']*))'/g)].map(m => m[1]);
