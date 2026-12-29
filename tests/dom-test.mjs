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
// التوزيع الحي: heart 40 · chest/git/renal/endocrine 60 · الباقي 40 (الإجمالي 600)
const EXPECTED_COUNTS = { heart: 40, chest: 60, git: 60, renal: 60, endocrine: 60 };
const expectedCount = id => EXPECTED_COUNTS[id] || 40;
const EXPECTED_TOTAL = 600;
let total = 0, totalComplete = 0, allIds = new Set();
for (const s of sections.sections) {
  const doc = readJson('data/' + s.id + '.json');
  const want = expectedCount(s.id);
  ok(doc.diseases.length === want, `قسم ${s.id}: ${want} مرضاً`);
  ok(s.count === want, `قسم ${s.id}: عدّاد القسم ${want}`);
  ok(doc.count === want && doc.complete_count === s.complete_count, `قسم ${s.id}: العدّادات متطابقة`);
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
ok(total === EXPECTED_TOTAL, 'إجمالي العناوين ٦٠٠');
ok(totalComplete === EXPECTED_TOTAL, 'كل الأمراض مكتملة (٦٠٠)');
ok(readJson('data/heart.json').complete_count === 40, 'heart.json فيه ٤٠ مكتملاً');

console.log('٢) الروابط والأصول واللغة');
const index = read('index.html');
ok(index.includes('./app.js') && index.includes('./style.css') && index.includes('./manifest.webmanifest'), 'index.html يربط app.js/style.css/manifest');
ok(index.includes('lang="en"') && index.includes('dir="ltr"'), 'index.html يفتح بالإنجليزية LTR افتراضياً');
ok(index.includes('batinah_lang'), 'index.html يقرأ اللغة المحفوظة قبل الرسم');
const manifest = readJson('manifest.webmanifest');
for (const ic of manifest.icons) ok(fs.existsSync(path.join(ROOT, ic.src.replace('./', ''))), 'أيقونة موجودة ' + ic.src);
const sw = read('sw.js');
ok(/batinah-shell-v1\.\d+\.\d+/.test(sw), 'sw.js على إصدار batinah-shell محدّث');
const shellList = [...sw.matchAll(/'(\.[\/][^']*)'/g)].map(m => m[1]).filter(u => u !== './' && !u.startsWith('batinah-shell'));
for (const u of shellList) ok(fs.existsSync(path.join(ROOT, u.replace('./', ''))), 'sw precache: ' + u);
ok(shellList.some(u => u === './data/heart.json'), 'sw يخزّن بيانات القلب');
const tpl = readJson('data/_template.json');
ok(tabKeys.every(k => k in tpl), 'القالب الفارغ فيه الحقول التسعة');

console.log('٣) اختبار الدوم المحاكى — الإنجليزية افتراضية');
function makeEnv(seed) {
  const appEl = { innerHTML: '', value: '' };
  const cacheStore = new Map(Object.entries(seed || {}));
  const localStorage = {
    getItem: k => (cacheStore.has(k) ? cacheStore.get(k) : null),
    setItem: (k, v) => cacheStore.set(k, String(v)),
    removeItem: k => cacheStore.delete(k)
  };
  const listeners = {};
  const htmlEl = {
    attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k]; }
  };
  const document = {
    readyState: 'complete',
    title: '',
    documentElement: htmlEl,
    body: { appendChild() {} },
    createElement: () => ({ className: '', textContent: '' }),
    getElementById: id => (id === 'app' ? appEl : null),
    addEventListener: () => {}
  };
  const scrollCalls = [];
  const window = {
    addEventListener: (ev, fn) => { listeners[ev] = fn; },
    scrollTo(x, y) { scrollCalls.push(y); },
    scrollY: 700,
    matchMedia: () => ({ matches: false }),
    navigator: {}
  };
  const asked = [];
  const location = { hash: '' };
  const fetchShim = async (url) => {
    const p = String(url).replace(/^\.[\/]/, '');
    asked.push(p);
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
  return { ctx, appEl, cacheStore, listenerSet: listeners, location, htmlEl, document, asked, scrollCalls };
}
const flush = () => new Promise(r => setTimeout(r, 40));
async function nav(env, hash) { env.location.hash = hash; if (env.listenerSet.hashchange) env.listenerSet.hashchange(); await flush(); await flush(); }

const env = makeEnv();
const B = env.ctx.window.Batinah;
await flush(); await flush(); await flush();
ok(!!B, 'Batinah معرّف');
ok(B.getLang() === 'en', 'اللغة الافتراضية إنجليزية');
ok(env.htmlEl.attrs.lang === 'en' && env.htmlEl.attrs.dir === 'ltr', 'html lang=en dir=ltr');
ok(env.appEl.innerHTML.includes('Cardiology') && env.appEl.innerHTML.includes('Neurology'), 'الرئيسية بالإنجليزية تعرض الأقسام');
ok(env.appEl.innerHTML.includes('600'), 'الرئيسية تعرض 600 عنواناً');
ok(env.appEl.innerHTML.includes('Internal Medicine'), 'عنوان الصفحة الرئيسية بالإنجليزية');
ok(env.appEl.innerHTML.includes('عربي'), 'زر تبديل اللغة ظاهر في الشريط العلوي');
ok(!env.appEl.innerHTML.includes('القسم'), 'لا عناوين واجهة عربية في الوضع الإنجليزي');

await nav(env, '#/s/heart');
ok(env.appEl.innerHTML.includes('Acute Coronary Syndrome') && env.appEl.innerHTML.includes('Tetralogy of Fallot'), 'قسم القلب بالإنجليزية يعرض أمراضه');
ok((env.appEl.innerHTML.match(/disease-row/g) || []).length === 40, 'قسم القلب فيه ٤٠ صفاً');

await nav(env, '#/d/heart/acute-coronary-syndrome/definition');
ok(env.appEl.innerHTML.includes('Acute coronary syndrome (ACS) is the spectrum'), 'صفحة ACS: التعريف الإنجليزي يظهر');
ok(env.appEl.innerHTML.includes('Definition') && env.appEl.innerHTML.includes('Quiz'), 'التبويبات بالإنجليزية');
ok(env.appEl.innerHTML.includes('lang-card') && env.appEl.innerHTML.includes('English') && env.appEl.innerHTML.includes('العربية'), 'بطاقة اللغة موجودة في صفحة المرض');
ok(env.appEl.innerHTML.includes('Write your notes'), 'بطاقة الملاحظات بالإنجليزية');

await nav(env, '#/d/heart/acute-coronary-syndrome/physiology');
ok(env.appEl.innerHTML.includes('Plaque rupture'), 'تبويب الفسيولوجيا بالإنجليزية');
await nav(env, '#/d/heart/acute-coronary-syndrome/investigations');
ok(env.appEl.innerHTML.includes('12-lead ECG'), 'تبويب الفحوص بالإنجليزية');
await nav(env, '#/d/heart/acute-coronary-syndrome/exam');
ok(env.appEl.innerHTML.includes('General and haemodynamic assessment'), 'تبويب الفحص بالإنجليزية');
await nav(env, '#/d/heart/acute-coronary-syndrome/treatment');
ok(env.appEl.innerHTML.includes('Immediate antithrombotic therapy'), 'تبويب العلاج بالإنجليزية');
await nav(env, '#/d/heart/acute-coronary-syndrome/cases');
ok(env.appEl.innerHTML.includes('Case 1 — Inferior STEMI'), 'تبويب الحالات بالإنجليزية');

await nav(env, '#/d/heart/acute-coronary-syndrome/mcq');
ok(env.appEl.innerHTML.includes('A 62-year-old man'), 'تبويب الامتحان بالإنجليزية');
const acsMcq = readJson('data/heart.json').diseases.find(d => d.id === 'acute-coronary-syndrome').mcq[0];
const rightIdx = acsMcq.answer, wrongIdx = (acsMcq.answer + 1) % acsMcq.options.length;
B.pick('heart', 'acute-coronary-syndrome', 0, rightIdx);
ok(env.appEl.innerHTML.includes('Correct answer.'), 'الإجابة الصحيحة تُصحّح بالإنجليزية');
B.pick('heart', 'acute-coronary-syndrome', 0, wrongIdx);
ok(env.appEl.innerHTML.includes('Correct answer:'), 'الإجابة الخاطئة تعرض الصحيح بالإنجليزية');

// مفتاح الاختيار يحمل القسم: إجابة ACS في القلب لا تنتقل إلى ACS في الطوارئ
await nav(env, '#/d/heart/acute-coronary-syndrome/mcq');
B.pick('heart', 'acute-coronary-syndrome', 0, rightIdx);
await nav(env, '#/d/emergency/acute-coronary-syndrome/mcq');
ok(!env.appEl.innerHTML.includes('class="explain"') && !env.appEl.innerHTML.includes('class="opt ok"'), 'إجابة القلب لا تظهر في الطوارئ (مفتاح MCQ يحمل القسم)');
ok(env.appEl.innerHTML.includes('class="opt"'), 'خيارات الطوارئ تبدأ بلا إجابة');
const emMcq = readJson('data/emergency.json').diseases.find(d => d.id === 'acute-coronary-syndrome').mcq[0];
B.pick('emergency', 'acute-coronary-syndrome', 0, (emMcq.answer + 1) % emMcq.options.length);
await nav(env, '#/d/heart/acute-coronary-syndrome/mcq');
ok(env.appEl.innerHTML.includes('Correct answer.'), 'إجابة القلب تبقى صحيحة بعد إجابةٍ في الطوارئ');

// معرّف مرض غير موجود: شاشة «غير موجود» + زر رجوع، لا تعليق على Loading…
await nav(env, '#/d/heart/no-such-disease-xyz');
ok(!env.appEl.innerHTML.includes('Loading…') && env.appEl.innerHTML.includes('Disease not found'), 'معرّف غير موجود يعرض شاشة «غير موجود» بدل التحميل');
ok(env.appEl.innerHTML.includes('#/s/heart') && env.appEl.innerHTML.includes('Back to the section'), 'شاشة «غير موجود» فيها زر رجوع للقسم');
ok(env.appEl.innerHTML.includes('no-such-disease-xyz'), 'شاشة «غير موجود» تذكر المعرّف المطلوب');

await nav(env, '#/search/Killip');
await flush();
ok(env.appEl.innerHTML.includes('Acute Coronary Syndrome'), 'البحث الإنجليزي (Killip) يجد ACS');
await nav(env, '#/search/' + encodeURIComponent('تامور'));
ok(env.appEl.innerHTML.includes('Acute Pericarditis'), 'البحث بالعربي (تامور) يجد التهاب التامور بالإنجليزية');

console.log('٤) التبديل إلى العربية والحفظ');
await nav(env, '#/d/heart/acute-coronary-syndrome/definition');
B.toggleLang();
ok(B.getLang() === 'ar', 'التبديل غيّر اللغة إلى ar');
ok(env.htmlEl.attrs.lang === 'ar' && env.htmlEl.attrs.dir === 'rtl', 'html lang=ar dir=rtl');
ok(env.cacheStore.get('batinah_lang') === 'ar', "localStorage['batinah_lang'] = 'ar'");
ok(env.appEl.innerHTML.includes('المتلازمة الإكليلية الحادة'), 'العنوان العربي ظهر بعد التبديل');
ok(env.appEl.innerHTML.includes('نقص التروية'), 'التعريف العربي ظهر بعد التبديل');
ok(env.appEl.innerHTML.includes('تعريف') && env.appEl.innerHTML.includes('امتحان'), 'التبويبات بالعربية');
ok(env.appEl.innerHTML.includes('>EN<'), 'زر التبديل في العربية يعرض EN');
await nav(env, '#/');
ok(env.appEl.innerHTML.includes('القلب') && env.appEl.innerHTML.includes('٦٠٠'), 'الرئيسية بالعربية تعرض ٦٠٠ عنواناً');
await nav(env, '#/d/heart/acute-coronary-syndrome/exam');
ok(env.appEl.innerHTML.includes('التقييم العام والديناميكي الدموي'), 'تبويب الفحص بالعربية');
await nav(env, '#/search/' + encodeURIComponent('التامور'));
await flush(); await flush();
ok(env.appEl.innerHTML.includes('نتيجة'), 'عدّاد نتائج البحث بالعربية');
ok(env.appEl.innerHTML.includes('التهاب التامور الحاد'), 'البحث العربي يجد التهاب التامور بالعربية');
B.toggleLang();
ok(B.getLang() === 'en' && env.cacheStore.get('batinah_lang') === 'en', 'الرجوع للإنجليزية يحفظ en');
B.toggleLang();
await nav(env, '#/d/heart/no-such-disease-xyz');
ok(env.appEl.innerHTML.includes('المرض غير موجود') && env.appEl.innerHTML.includes('رجوع للقسم'), 'شاشة «غير موجود» بالعربية');
B.toggleLang();
await nav(env, '#/search/' + encodeURIComponent('التامور'));
ok(env.appEl.innerHTML.includes('result') && env.appEl.innerHTML.includes('Acute Pericarditis'), 'نتائج البحث رجعت إنجليزية');

console.log('٥) الاستمرارية بعد إعادة الفتح');
const env2 = makeEnv({ batinah_lang: 'ar' });
await flush(); await flush(); await flush();
const B2 = env2.ctx.window.Batinah;
ok(B2.getLang() === 'ar', 'إعادة الفتح باللغة المحفوظة ar');
ok(env2.htmlEl.attrs.dir === 'rtl', 'dir=rtl محفوظ عند الإقلاع');
ok(env2.appEl.innerHTML.includes('القلب') && env2.appEl.innerHTML.includes('٦٠٠'), 'الرئيسية تفتح بالعربية من التخزين');

console.log('٦) صور الأمراض (data/images)');
ok(read('app.js').includes("id: 'images'") && read('app.js').includes('lightbox'), 'app.js فيه تبويب صور/Images + lightbox');
ok(read('style.css').includes('.img-grid') && read('style.css').includes('.lb-inner'), 'style.css فيه شبكة الصور والـlightbox');
const licOk = /^(CC0|CC BY|CC BY-SA|Public domain|PD)/i;
let imgTotal = 0, imgBad = 0, imgSections = 0, audited = 0;
for (const sec of sections.sections) {
  const imPath = path.join(ROOT, 'data/images/' + sec.id + '.json');
  if (!fs.existsSync(imPath)) { ok(false, 'صور القسم ' + sec.id + ' موجودة'); continue; }
  imgSections++;
  const im = readJson('data/images/' + sec.id + '.json');
  const dids = new Set(readJson('data/' + sec.id + '.json').diseases.map(d => d.id));
  let n = 0, bad = 0;
  for (const [did, arr] of Object.entries(im)) {
    if (!dids.has(did) || !Array.isArray(arr)) { bad++; continue; }
    if (arr.length > 20) bad++;
    for (const rec of arr) {
      n++;
      if (!rec.thumb || !rec.page || !rec.caption || !rec.license || !rec.credit) bad++;
      else if (!licOk.test(rec.license) || /NC|ND|fair use/i.test(rec.license)) bad++;
    }
  }
  imgTotal += n; imgBad += bad;
  ok(bad === 0, `صور ${sec.id}: ${n} صورة — كل السجلات مكتملة وبتراخيص حرة و≤20 لكل مرض`);
  const stPath = path.join(ROOT, 'data/images/' + sec.id + '.stats.json');
  if (fs.existsSync(stPath)) {
    const st = readJson('data/images/' + sec.id + '.stats.json');
    ok(st.section === sec.id && st.total === n, `إحصاء صور ${sec.id} يطابق عدد الصور (${n})`);
    if (st.audit && typeof st.audit.removed === 'number') audited++;
  } else ok(false, 'إحصاء صور ' + sec.id + ' موجود');
}
ok(imgSections === 13, 'الصور موجودة للأقسام الـ13');
ok(imgTotal > 0 && imgBad === 0, 'إجمالي الصور سليم: ' + imgTotal + ' صورة');
ok(audited === 13, `كل الأقسام الـ13 لها تدقيق صور (audit) — ${audited}/13`);

console.log('٧) المجسّم 3D أوفلاين (vendored three.js + SHELL)');
const eng = read('batinah3d/engine.js');
ok(!/cdn\.jsdelivr\.net|unpkg\.com|cdnjs\./.test(eng), 'engine.js لا يستورد three.js من أي CDN');
ok(eng.includes("from './vendor/three.module.min.js'"), 'engine.js يستورد three.js المحلي (./vendor/three.module.min.js)');
for (const f of ['batinah3d/vendor/three.module.min.js', 'batinah3d/vendor/three.LICENSE.txt', 'batinah3d/viewer.html', 'batinah3d/engine.js', 'batinah3d/assets/manifest.json', 'batinah3d/animations/heart.json', 'batinah3d/animations/chest.json']) ok(fs.existsSync(path.join(ROOT, f)), 'ملف 3D موجود: ' + f);
ok(fs.statSync(path.join(ROOT, 'batinah3d/vendor/three.module.min.js')).size > 400000, 'three.js المحلي حجمه كامل (>400KB)');
for (const u of ['./batinah3d/viewer.html', './batinah3d/engine.js', './batinah3d/vendor/three.module.min.js', './batinah3d/assets/manifest.json', './batinah3d/animations/heart.json', './batinah3d/animations/chest.json']) ok(shellList.includes(u), 'sw precache 3D: ' + u);


console.log('٨) الأداء والبحث باللغتين وحفظ الإجابات (٢٩ ديسمبر)');
// أول فتح لا ينزّل إلا فهرس الأقسام (وليس 13 ملف قسم)
const env3 = makeEnv();
const B3 = env3.ctx.window.Batinah;
await flush(); await flush(); await flush();
const firstData = env3.asked.filter(u => u.startsWith('data/'));
ok(firstData.length === 1 && firstData[0] === 'data/sections.json', 'أول فتح ينزّل sections.json فقط (' + firstData.length + ' ملف)');
ok(env3.appEl.innerHTML.includes('Cardiology'), 'الرئيسية تعرض الأقسام من الفهرس');
ok(!env3.asked.some(u => u.startsWith('batinah3d/')), 'لا تحميل لأصول 3D في الرئيسية');
await nav(env3, '#/s/heart');
ok(env3.asked.includes('data/heart.json'), 'فتح قسم القلب ينزّل ملف القسم عند الحاجة');
ok(env3.appEl.innerHTML.includes('Acute Coronary Syndrome'), 'قسـم القلب ظهر بعد التحميل الكسول');
// البحث يطابق اللغتين مهما كانت لغة الواجهة
B3.setLang('ar'); await flush();
await nav(env3, '#/search/Killip'); await flush(); await flush();
ok(env3.appEl.innerHTML.includes('المتلازمة الإكليلية الحادة'), 'بحث «Killip» بالإنجليزية يجد ACS في الواجهة العربية');
ok(!env3.appEl.innerHTML.includes('لا نتائج'), 'لا «لا نتائج» لمصطلح إنجليزي في الوضع العربي');
B3.setLang('en'); await flush();
await nav(env3, '#/search/' + encodeURIComponent('التامور')); await flush();
ok(env3.appEl.innerHTML.includes('Acute Pericarditis'), 'بحث بالعربية يجد المرض في الواجهة الإنجليزية');
// الإجابات تبقى بعد إعادة الفتح
const env4 = makeEnv({ 'batinah.picks': JSON.stringify({ 'heart/acute-coronary-syndrome:0': rightIdx }) });
const B4 = env4.ctx.window.Batinah;
await flush(); await flush();
await nav(env4, '#/d/heart/acute-coronary-syndrome/mcq');
ok(B4.state.picks['heart/acute-coronary-syndrome:0'] === rightIdx, 'الإجابة المحفوظة قُرئت من التخزين');
ok(env4.appEl.innerHTML.includes('Correct answer.'), 'الإجابة المحفوظة تظهر بعد إعادة الفتح');
// الإجابة تحفظ موضع التمرير ولا ترجّع الصفحة لأولها
B4.pick('heart', 'acute-coronary-syndrome', 0, rightIdx);
ok(env4.scrollCalls[env4.scrollCalls.length - 1] === 700, 'موضع التمرير يُحفظ بعد الإجابة (لا رجوع لأول صفحة)');
ok(JSON.parse(env4.cacheStore.get('batinah.picks'))['heart/acute-coronary-syndrome:0'] === rightIdx, 'الإجابة تُحفظ في localStorage');

console.log(`\nالنتيجة: ${pass} ✅ / ${fail} ❌`);
process.exit(fail ? 1 : 0);
