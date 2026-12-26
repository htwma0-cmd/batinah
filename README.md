# الباطنة (Batinah) — تطبيق PWA

تطبيق لأقسام الباطنة الـ١٣ وأمراضها، يعمل أوفلاين بعد أول فتح. بلا مكتبات خارجية — HTML + CSS + JS خالص.

- **اللغة:** الإنجليزية هي لغة العرض الأساسية (LTR)؛ زر «عربي» في الشريط العلوي (وبطاقة اللغة في صفحة كل مرض) يحوّل الواجهة والمحتوى للعربية (RTL) ويُحفظ الاختيار في `localStorage['batinah_lang']` (`'en'`/`'ar'`).

- **الرابط المباشر (GitHub Pages):** https://htwma0-cmd.github.io/batinah/
- **المستودع:** https://github.com/htwma0-cmd/batinah

## الأقسام (١٣)
1. القلب 🫀
2. الصدر (الجهاز التنفسي)
3. الهضمي والكبد
4. الأعصاب
5. الروماتيزم
6. الدم
7. الكلى
8. الغدد
9. المعدية
10. الأورام
11. السوائل والكهرباء والحمضية
12. الطوارئ والعناية
13. الحالات المتكاملة

كل قسم فيه ٢٠ مرضاً (إجمالي ٢٦٠ عنواناً)، وكلها مكتملة بالإنجليزية والعربية (ثنائية اللغة في البيانات).

## قالب المرض (٩ حقول)
تعريف · فسيولوجيا · أعراض · فحص · فحوص · تشخيص تفريقي · علاج · حالات · امتحان (MCQ بالشرح).

## الملفات
- `index.html` · `style.css` · `app.js` — التطبيق (SPA بتوجيه hash)
- `manifest.webmanifest` · `sw.js` · `icons/` — PWA وأوفلاين
- `data/sections.json` — فهرس الأقسام
- `data/<section>.json` — بيانات كل قسم (٢٠ مرضاً)
- `data/_template.json` — قالب فارغ لمرض جديد
- `tests/dom-test.mjs` — اختبار بسيط للبيانات والدوم (بلا مكتبات)

## التشغيل
افتح `index.html` عبر خادم ثابت (GitHub Pages/Worker) — لا يعمل `fetch` من `file://`. الاختبار: `node tests/dom-test.mjs`.

## الإصدار
v1.0.0 — 2026-12-25 (shell `batinah-shell-v1.2.4` — 2026-12-26: English default + Arabic toggle)

## صور الأمراض (Images — Wikimedia Commons)
- `data/images/<section>.json` — معرض صور كل مرض: `{"<disease-id>": [{"thumb","page","caption":{"en","ar"},"credit","license","licenseUrl"}]}` (حتى 20 صورة لكل مرض، مصغّرات 800px، تراخيص CC0 / CC BY / CC BY-SA / Public domain فقط).
- `scripts/fetch_images.py` — خط الجلب (بحث ويكيميديا كومنز بعدة استعلامات لكل مرض + تحقق من الترخيص والملاءمة) ويكتب أيضاً `<section>.stats.json` للإحصاءات.
- `.github/workflows/fetch-images.yml` — يشغّل الخط (يدوياً أو عند تعديل السكربت) ويرفع الناتج. مثال: `python3 scripts/fetch_images.py heart chest`.
- الواجهة: تبويب «صور / Images» في صفحة كل مرض يظهر فقط إن كانت له صور — شبكة مصغّرات + lightbox (تنقّل، credit، الترخيص، رابط صفحة المصدر).
