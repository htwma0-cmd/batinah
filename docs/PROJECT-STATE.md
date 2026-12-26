# حالة مشروع الباطنة (batinah) — من منظور Pally

- آخر تحديث: 2026-12-26 (الخرطوم) · الموقع: https://htwma0-cmd.github.io/batinah/ · الريبو: htwma0-cmd/batinah · الفرع الرئيسي: main.

## بنية الريبو
- `index.html` · `style.css` · `app.js` (v1.0.3) — تطبيق PWA بلا مكتبات خارجية للواجهة؛ الإنجليزية لغة العرض الأساسية وزر «عربي» يحوّل الواجهة والمحتوى للعربية RTL (يُحفظ في `localStorage['batinah_lang']`).
- `manifest.webmanifest` · `sw.js` (آخر إصدار وقت التحديث `batinah-shell-v1.4.20`) · `icons/` — PWA وأوفلاين: يخزّن القشرة + ملفات البيانات الـ١٣ + `batinah3d/` كاملة (العارض + المحرّك + three.js المحلي + manifest + animations) + كاش صور ويكيميديا runtime (`batinah-img-v1`).
- `data/` — بيانات الأقسام الـ١٣ · `data/images/` — صور الأمراض + إحصاءاتها · `batinah3d/` — المجسّم التشريحي 3D.
- `scripts/` + `.github/workflows/` — خط جلب الصور (`fetch-images.yml`) وتنقيتها (`refine-images.yml`) وتقوية الصور المباشرة (`direct-images.yml`) وسير عمل استيراد الإصدارات (`import-release.yml`).
- `tests/` — `dom-test.mjs` · `viewer3d-test.mjs` · `viewer3d-browser-test.mjs` (هذا يحتاج Chrome/Edge).
- `README.md` · `TEMPLATE.md` · `SOURCE-NOTES.md` · `TEST-REPORT.md` · `docs/`.

## المحتوى
- ١٣ قسماً · **٦٠٠ مرضاً مكتملاً** (كلها `complete: true` · إنجليزي + ترجمة عربية في نفس الحقول `{en, ar}`).
- التوزيع: القلب ٤٠ · الصدر ٦٠ · الهضمي والكبد ٦٠ · الكلى ٦٠ · الغدد ٦٠ · الأعصاب ٤٠ · الروماتيزم ٤٠ · الدم ٤٠ · المعدية ٤٠ · الأورام ٤٠ · السوائل والكهرباء والحمضية ٤٠ · الطوارئ والعناية ٤٠ · الحالات المتكاملة ٤٠.
- لكل مرض الحقول: definition · physiology · symptoms · exam · investigations · ddx · treatment · cases · mcq (بالإجابة والشرح) · refs — مع حالات سريرية وأسئلة MCQ ومراجع. العرض في عشر تبويبات (Definition · Images · Physiology · Symptoms · Exam · Investigations · Differential · Treatment · Cases · Quiz) + بحث شامل + ملاحظات محلية + وضع ليلي.
- `data/sections.json` — فهرس الأقسام: `{id, name, name_en, icon, desc, count, complete_count}`؛ يُقرأ أول ما يفتح التطبيق وتُبنى منه الرئيسية.

## صور الأمراض (`data/images/`)
- `data/images/<section>.json` + `<section>.stats.json` للأقسام الـ١٣ — معرض لكل مرض حتى ٢٠ صورة. الصدر بعد تنقية 26 ديسمبر (15:31Z): 619 → **562** (أزال 101 · أضاف 44)؛ الإجمالي وفق إحصاءات الأقسام وقتها **5,189 صورة** (يتغيّر مع شغل المعيار الجديد الجاري).
- المصدر Wikimedia Commons · تراخيص حرة فقط (CC0 · CC BY · CC BY-SA · Public domain) · مصغّرات 800px · مع credit والترخيص ورابط الصفحة.
- `scripts/fetch_images.py` + `fetch_images_core.py` + `images_quality.py` + `refine_images.py` + `direct_images.py` + `apply_ui_images.py` + `rules_extra.json` — الجلب والدمج وبوابة الجودة والتنقية وإعادة التعبئة وقياس الصور المباشرة.
- كل الأقسام الـ١٣ لها `audit` في `<section>.stats.json` (قبل/المُزال/المُضاف/بعد).
- **المعيار الجديد (26 ديسمبر 17:06):** لكل مرض ≥١٠ صور للمرض/العضو المصاب نفسه والباقي حتى ٢٠ فحوص/شرح/متعلق — جارٍ تعميمه عبر `direct_images.py` + `direct-images.yml` (تقرير `data/images/_direct_audit.json`).
- تبويب «صور / Images» يظهر للمرض اللي له صور — شبكة مصغّرات + lightbox. المصغّرات تُكاش في الـservice worker (كاش-أول) فتعمل أوفلاين بعد أول فتح.

## المجسّم 3D (`batinah3d/`)
- `engine.js` (WebGL2 · رسم عند الطلب · إحداثيات سم) — يستورد three.js r170 **محلياً** من `batinah3d/vendor/three.module.min.js` (691KB · MIT · مع `three.LICENSE.txt`)، بلا أي CDN.
- `viewer.html` (≈٣٦KB) — عارض RTL بأدوات المراحل/الأجزاء/القطع/الأشعة.
- `assets/manifest.json` (≈٥١٦KB) — الهندسة كلها base64 جوّه الملف: القلب ٢٥ جزءاً · الرئتان ٢٨ · المجرى الهوائي ١٣ · الجسم والسياق ٧ أجزاء؛ صورة ثابتة webp مضمّنة؛ صفر روابط نماذج خارجية.
- `animations/heart.json` و`animations/chest.json` — مراحل لكل مرض (تغيير الأجزاء · تدفق الدم والتجلط · العلامات الخارجية · الأشعة · الكاميرا).

## كيف يُربط `model3d`
- كل مرض في `data/heart.json` و`data/chest.json` فيه حقل `model3d` = `batinah3d/viewer.html?section=heart&disease=<id>`.
- `app.js` (v1.0.3) يضيف زر «3D anatomy / المجسّم التشريحي 3D» في صفحة المرض، ويظهر فقط إذا كان للمرض أنيميشن غير فارغ في `batinah3d/animations/<section>.json`؛ الروابط تحمل `from=sid/did/tab` و`lang` فيرجع العارض لنفس الصفحة والتبويب واللغة.
- فتح الرابط مباشرة يعمل كذلك، وأي معرّف غير موجود يعرض شاشة «لا يوجد عرض 3D» مع رجوع (لا يعرض مرضاً آخر).

## حالة 3D
- `main`: القلب ٣٤/٤٠ مرضاً بأنيميشن (٣٦ مفتاحاً منها `asd`/`pda` وalias `pericardial-effusion`) · الصدر ٢٠/٦٠ · ٥٤ من ١٠٠ مرض له زر 3D.
- three.js محلي → **3D يعمل أوفلاين** بعد أول تحميل (سكربت الخدمة يخزّن `batinah3d/*` كاملاً في SHELL).
- المتبقي: قلب ٦ أمراض (أوعية) · صدر ٤٠ · باقي الأقسام · اختبار WebGL2 على S23 Ultra.

## إصلاحات مراجعة 26 ديسمبر (منفَّذة)
- P2: رابط مرض بمعرّف غير موجود يعرض شاشة «المرض غير موجود» + زر رجوع بدل التعليق على Loading….
- P2: مفتاح اختيار MCQ صار `sid+'/'+did+':'+qi` — إجابة ACS في القلب لا تنتقل إلى ACS في الطوارئ (اختبار انحدار في dom-test).
- P1: تنقية صور الصدر عبر `refine-images.yml` (101 محذوفة · 44 بديلاً).
- P1: three.js محلي + `batinah3d/*` في SHELL + كاش صور ويكيميديا.

## الثغرات المعروفة في المحتوى (من مراجعة 2026-12-26)
- ٨٠ مرضاً بـ٣ أسئلة MCQ فقط بدل ٤ (git 29 · cases 20 · infectious 18 · renal 12 · chest 1).
- روماتيزم: ١٧ مرضاً physiology بدون محتوى و٨ symptoms بدون — تحتاج تقوية.
- توزيع موضع الإجابة الصحيحة غير متوازن في rheum/endocrine/blood.
- ١٤ معرّف مرض مكرر بين الأقسام (مثل `acute-coronary-syndrome` في القلب والطوارئ) — التطبيق يفصل بينها بمفتاح `sid/did` في الاختيارات والملاحظات.
- المعيار الجديد للصور (≥١٠ مباشرة لكل مرض) لسه جارٍ.

## الاختبارات
- `node tests/dom-test.mjs` — يشمل صور الأقسام الـ١٣ وتدقيقها + 3D أوفلاين + شاشة «غير موجود» + فصل اختيارات MCQ بين الأقسام (آخر تشغيل محلي: 1978 ناجح · الفشل الوحيد كان انتظار تدقيق الصدر واكتمل بعدها).
- `node tests/viewer3d-test.mjs` — ١٢٧٧ ناجحاً / ٠ فاشل.
- `node tests/viewer3d-browser-test.mjs` — يحتاج Chrome/Edge على سطح مكتب.

## الأصول المحمية (تراخيص)
- `batinah3d/assets/manifest.json`: BodyParts3D (CC BY 4.0) · Z-Anatomy (CC BY-SA 4.0) · أجزاء derived — الإشعارات والنسب لازم تبقى في manifest وصفحة المصادر.
- `batinah3d/vendor/three.LICENSE.txt`: three.js — MIT.
- صور Wikimedia: CC0 · CC BY · CC BY-SA · PD فقط — ممنوع NC/ND/fair use.
- بيانات الأمراض مرجع تعليمي (ESC/AHA/WHO/Harrison's وغيرها) وليست بديلاً عن قرار علاجي.

## ملاحظة
- `batinah.md` عند Pally هي ذاكرة داخلية (سجل الشغل والقرارات) — **ليست ضرورية** لشغل 3D ولا للريبو؛ أي مطور أو Claude يشتغل من `docs/` والريبو مباشرة.
