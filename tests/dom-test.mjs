// اختبار بسيط للبيانات والدوم — تطبيق الباطنة (بلا مكتبات خارجية)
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
    if (d.complete) {
      totalComplete++;
      for (const k of tabKeys) {
        const v = d[k];
        const has = Array.isArray(v) ? v.length > 0 : (typeof v === 'string' && v.trim().length > 0);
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
ok(totalComplete >= 6 && totalComplete <= 10, 'أمراض القلب المكتملة بين ٦ و١٠ (' + totalComplete + ')');
ok(readJson('data/heart.json').complete_count === totalComplete, 'heart.json يطابق العدد');

console.log('٢) الروابط والأصول');
const index = read('index.html');
ok(index.includes('./app.js') && index.includes('./style.css') && index.includes('./manifest.webmanifest'), 'index.html يربط app.js/style.css/manifest');
ok(index.includes('dir="rtl"') && index.includes('lang="ar"'), 'عربي RTL');
const manifest = readJson('manifest.webmanifest');
for (const ic of manifest.icons) ok(fs.existsSync(path.join(ROOT, ic.src.replace('./', ''))), 'أيقونة موجودة ' + ic.src);
const sw = read('sw.js');
const shellList = [...sw.matchAll(/'(\.\/[^']*)'/g)].map(m => m[1]).filter(u => u !== './');
for (const u of shellList) ok(fs.existsSync(path.join(ROOT, u.replace('./', ''))), 'sw precache: ' + u);
ok(shellList.some(u => u === './data/heart.json'), 'sw يخزّن بيانات القلب');
const tpl = readJson('data/_template.json');
ok(tabKeys.every(k => k in tpl), 'القالب الفارغ فيه الحقول التسعة');

console.log('٣) اختبار الدوم المحاكى');
const appEl = { innerHTML: '', value: '' };
const cacheStore = new Map();
const localStorage = {
  getItem: k => (cacheStore.has(k) ? cacheStore.get(k) : null),
  setItem: (k, v) => cacheStore.set(k, String(v))
};
const listeners = {};
const document = {
  readyState: 'complete',
  documentElement: { setAttribute() {} },
  body: { appendChild() {} },
  createElement: () => ({ className: '', textContent: '' }),
  getElementById: id => (id === 'app' ? appEl : null),
  addEventListener: () => {}
};
const window = {
  addEventListener: (ev, fn) => { listeners[ev] = fn; },
  scrollTo() {},
  matchMedia: () => ({ matches: false }),
  navigator: {}
};
const location = { hash: '' };
const fetchShim = async (url) => {
  const p = String(url).replace(/^\.\//, '');
  const full = path.join(ROOT, p);
  if (!fs.existsSync(full)) return { ok: false, status: 404, json: async () => ({}) };
  const text = fs.readFileSync(full, 'utf8');
  return { ok: true, status: 200, json: async () => JSON.parse(text), text: async () => text };
};
const ctx = {
  window, document, location, fetch: fetchShim, localStorage, navigator: {},
  console, setTimeout, clearTimeout, Promise, URL, encodeURIComponent, decodeURIComponent, Date
};
vm.createContext(ctx);
vm.runInContext(read('app.js'), ctx);
const B = ctx.window.Batinah;
const flush = () => new Promise(r => setTimeout(r, 30));
await flush(); await flush(); await flush();

function nav(hash) { location.hash = hash; if (listeners.hashchange) listeners.hashchange(); }
ok(!!B, 'Batinah معرّف');
ok(appEl.innerHTML.includes('القلب') && appEl.innerHTML.includes('الأعصاب'), 'الرئيسية تعرض الأقسام');
ok(appEl.innerHTML.includes('٢٦٠'), 'الرئيسية تعرض ٢٦٠ عنواناً');
ok(appEl.innerHTML.includes('القلب'), 'بطاقة القلب موجودة');

nav('#/s/heart');
ok(appEl.innerHTML.includes('المتلازمة الإكليلية الحادة') && appEl.innerHTML.includes('رباعية فالو'), 'قسم القلب يعرض أمراضه');
ok((appEl.innerHTML.match(/disease-row/g) || []).length === 20, 'قسم القلب فيه ٢٠ صفاً');

nav('#/d/heart/acs/definition');
ok(appEl.innerHTML.includes('نقص تروية عضلة القلب'), 'صفحة ACS: التعريف يظهر');
ok(appEl.innerHTML.includes('تعريف') && appEl.innerHTML.includes('امتحان'), 'التبويبات التسعة موجودة');

nav('#/d/heart/acs/physiology');
ok(appEl.innerHTML.includes('اللويحة') || appEl.innerHTML.includes('خثرة'), 'تبويب الفسيولوجيا يعرض المحتوى');
nav('#/d/heart/acs/investigations');
ok(appEl.innerHTML.includes('التروبونين'), 'تبويب الفحوص يعرض التروبونين');
nav('#/d/heart/acs/exam');
ok(appEl.innerHTML.includes('Killip'), 'تبويب الفحص يعرض Killip');
nav('#/d/heart/acs/treatment');
ok(appEl.innerHTML.includes('PCI'), 'تبويب العلاج يعرض PCI');
nav('#/d/heart/acs/cases');
ok(appEl.innerHTML.includes('حالة ١'), 'تبويب الحالات يعرض الحالات');

nav('#/d/heart/acs/mcq');
ok(appEl.innerHTML.includes('ما الخطوة العلاجية الأهم'), 'تبويب الامتحان يعرض سؤالاً');
B.pick('acs', 0, 1);
ok(appEl.innerHTML.includes('إجابة صحيحة'), 'اختيار الإجابة الصحيحة يُصحّح');
B.pick('acs', 0, 0);
ok(appEl.innerHTML.includes('الإجابة الصحيحة'), 'اختيار خاطئ يعرض الصحيح والشرح');

nav('#/d/heart/hypertension/definition');
ok(appEl.innerHTML.includes('قالب فارغ'), 'المرض الفارغ يظهر كقالب فارغ');

nav('#/search/' + encodeURIComponent('تامور'));
ok(appEl.innerHTML.includes('التهاب التامور الحاد'), 'البحث عن «تامور» يجد التهاب التامور');
nav('#/search/' + encodeURIComponent('Killip'));
ok(appEl.innerHTML.includes('المتلازمة الإكليلية الحادة'), 'البحث الإنجليزي (Killip) يجد ACS');

B.saveNote('heart', 'acs', 'ملاحظة تجريبية');
nav('#/notes');
ok(appEl.innerHTML.includes('ملاحظة تجريبية'), 'الملاحظات تُحفظ وتظهر في قائمتها');

nav('#/');
ok(appEl.innerHTML.includes('الرئيسية') || appEl.innerHTML.includes('section-grid'), 'الرجوع للرئيسية يعمل');

console.log(`\nالنتيجة: ${pass} ✅ / ${fail} ❌`);
process.exit(fail ? 1 : 0);
