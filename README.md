# الباطنة (Batinah) — تطبيق PWA

تطبيق لأقسام الباطنة الـ١٣ وأمراضها، يعمل أوفلاين بعد أول فتح. الواجهة HTML + CSS + JS خالص بلا مكتبات خارجية، والمجسّم التشريحي 3D يستخدم three.js r170 محلياً (vendored — بلا CDN).

- **اللغة:** الإنجليزية هي لغة العرض الافتراضية (LTR)؛ زر «عربي» في الشريط العلوي (وبطاقة اللغة في صفحة كل مرض) يحوّل الواجهة والمحتوى إلى العربية (RTL) ويُحفظ في `localStorage['batinah_lang']` (`'en'`/`'ar'`).
- **الرابط المباشر (GitHub Pages):** https://htwma0-cmd.github.io/batinah/
- **المستودع:** https://github.com/htwma0-cmd/batinah

## الأقسام (١٣) — ٦٠٠ مرض
القلب ٤٠ · الصدر (الجهاز التنفسي) ٦٠ · الهضمي والكبد ٦٠ · الأعصاب ٤٠ · الروماتيزم ٤٠ · الدم ٤٠ · الكلى ٦٠ · الغدد ٦٠ · المعدية ٤٠ · الأورام ٤٠ · السوائل والكهرباء والحمضية ٤٠ · الطوارئ والعناية ٤٠ · الحالات المتكاملة ٤٠.

كل الأمراض مكتملة (`complete: true`) بحقول ثنائية اللغة `{en, ar}`: تعريف · فسيولوجيا · أعراض · فحص · فحوص · تشخيص تفريقي · علاج · حالات سريرية · أسئلة امتحان (MCQ مع الإجابة والشرح) · مراجع. العرض في عشر تبويبات (Definition · Images · Physiology · Symptoms · Exam · Investigations · Differential · Treatment · Cases · Quiz) + بحث في كل الأقسام + ملاحظات محفوظة على الجهاز + وضع ليلي.

## الملفات
- `index.html` · `style.css` · `app.js` (v1.0.3) — التطبيق (SPA بتوجيه hash)
- `manifest.webmanifest` · `sw.js` (يُرقي إصدار `batinah-shell` مع كل نشر) · `icons/` — PWA وأوفلاين
- `data/sections.json` · `data/<section>.json` (١٣ ملفاً · ٦٠٠ مرض) · `data/_template.json`
- `data/images/<section>.json` + `<section>.stats.json` — صور ويكيميديا كومنز لكل مرض (حتى ٢٠ صورة)
- `batinah3d/` — `engine.js` · `viewer.html` · `assets/manifest.json` · `animations/heart.json` · `animations/chest.json` · `vendor/three.module.min.js` (three.js r170 · 691KB · MIT) + `vendor/three.LICENSE.txt`
- `scripts/` — `fetch_images.py` · `fetch_images_core.py` · `images_quality.py` · `refine_images.py` · `direct_images.py` · `apply_ui_images.py` · `rules_extra.json`
- `tests/` — `dom-test.mjs` · `viewer3d-test.mjs` · `viewer3d-browser-test.mjs`
- `docs/` — `PROJECT-STATE.md` · `batinah-research.md`
- `.github/workflows/` — `fetch-images.yml` · `refine-images.yml` · `direct-images.yml` · `import-release.yml`

## التشغيل والاختبار
افتح `index.html` عبر خادم ثابت (GitHub Pages أو Worker) — لا يعمل `fetch` من `file://`.
الاختبار بلا مكتبات: `node tests/dom-test.mjs` · `node tests/viewer3d-test.mjs` · `node tests/viewer3d-browser-test.mjs` (هذا الأخير يحتاج Chrome/Edge).

## الإصدار
v1.0.0 — ثم تطوير مستمر حتى app.js v1.0.3.

## صور الأمراض (Images — Wikimedia Commons)
- `data/images/<section>.json` — معرض كل مرض: `{"<disease-id>": [{"thumb","page","caption":{"en","ar"},"credit","license","licenseUrl"}]}` (حتى ٢٠ صورة لكل مرض، مصغّرات 800px، تراخيص CC0 / CC BY / CC BY-SA / Public domain فقط).
- `scripts/fetch_images.py` + `fetch_images_core.py` — الجلب من ويكيميديا كومنز (عدة استعلامات لكل مرض، فحص الترخيص والملاءمة، قواعد خاصة في `rules_extra.json`).
- `scripts/images_quality.py` + `scripts/refine_images.py` — بوابة جودة وتنقية: تشيل الصور غير المتعلقة (خرائط وبائية · مخططات تجارب · لوحات وتاريخ · مواقع ومبانٍ · نبات وحيوان · منتجات) وتعبّي البدائل حتى ٢٠ لكل مرض، وتكتب `audit` في `<section>.stats.json` (كل الأقسام الـ١٣ لها تدقيق الآن؛ الصدر: 619 → 562 في 26 ديسمبر).
- `scripts/direct_images.py` + `.github/workflows/direct-images.yml` — معيار الصور المباشرة: لكل مرض ≥١٠ صور للمرض/العضو المصاب نفسه، والباقي حتى ٢٠ فحوص/شرح/متعلق (جارٍ تعميمه على كل الأقسام).
- `.github/workflows/fetch-images.yml` و`.github/workflows/refine-images.yml` — تشغيل يدوي (`workflow_dispatch`) لقسم أو أكثر.
- الواجهة: تبويب «صور / Images» في صفحة كل مرض له صور — شبكة مصغّرات + lightbox (تنقّل، credit، الترخيص، رابط صفحة المصدر).
- أوفلاين: الـservice worker يخزّن مصغّرات ويكيميديا في كاش-أول (`batinah-img-v1`)، فتشتغل الصور أوفلاين بعد أول فتح.

## المجسّم التشريحي 3D (`batinah3d/`)
- `viewer.html` + `engine.js` (WebGL2، رسم عند الطلب، إحداثيات بسنتيمتر) — يحمّل أجزاء العضو الحقيقية من `assets/manifest.json` (القلب ٢٥ جزءاً · الرئتان ٢٨ · المجرى الهوائي ١٣) مع تراخيصها (BodyParts3D CC BY 4.0 · Z-Anatomy CC BY-SA 4.0).
- `animations/heart.json` و`animations/chest.json` — مراحل كل مرض (إخفاء/تلوين/حجم أجزاء · تدفق وتجلط · علامات على الجسم · أشعة · كاميرا · شرح AR/EN).
- three.js r170 مثبّت محلياً في `batinah3d/vendor/three.module.min.js` (MIT) — **يعمل 3D أوفلاين**؛ الملفات كلها في `SHELL` بالـservice worker.
- زر «3D anatomy / المجسّم التشريحي 3D» في صفحة المرض يظهر فقط للمرض الذي له أنيميشن، ويفتح العارض على نفس المرض مع طريق رجوع للقسم/المرض/التبويب/اللغة.
- التغطية الحالية: القلب ٣٤/٤٠ مرضاً · الصدر ٢٠/٦٠.

## التوثيق (docs/)
- `docs/PROJECT-STATE.md` — حالة المشروع: البنية · ٦٠٠ مرض · الصور وتدقيقها · 3D وربط `model3d` · الاختبارات · الأصول المحمية.
- `docs/batinah-research.md` — البحث التأصيلي الكامل: ١٣ قسماً × ٢٠ مرضاً (مراجع التصنيفات · العلامات · الفحوص · العلاج) + مواصفات 3D لكل عضو ومصادر التراخيص.
