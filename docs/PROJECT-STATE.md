# حالة مشروع الباطنة (batinah) — من منظور Pally

- آخر تحديث: 2026-12-26 (الخرطوم) · الموقع: https://htwma0-cmd.github.io/batinah/ · الريبو: htwma0-cmd/batinah · الفرع الرئيسي: main.

## بنية الريبو
- `index.html` · `style.css` · `app.js` — تطبيق PWA بلا مكتبات خارجية؛ الإنجليزية لغة العرض الأساسية وزر «عربي» يحوّل الواجهة والمحتوى للعربية RTL (يُحفظ في `localStorage['batinah_lang']`).
- `manifest.webmanifest` · `sw.js` · `icons/` — PWA وأوفلاين (shell `batinah-shell-v1.4.1`).
- `data/` — بيانات الأقسام الـ١٣ · `data/images/` — صور الأمراض · `batinah3d/` — المجسّم التشريحي 3D.
- `scripts/` + `.github/workflows/` — خط جلب الصور (`fetch-images.yml`) وسير عمل مؤقتة للرفع.
- `tests/dom-test.mjs` — اختبار بلا مكتبات (`node tests/dom-test.mjs`).
- `README.md` · `TEMPLATE.md` · `SOURCE-NOTES.md` · `TEST-REPORT.md` · `docs/`.

## المحتوى
- ١٣ قسماً · **٦٠٠ مرضاً مكتملاً** (كلها `complete: true` · إنجليزي + ترجمة عربية في نفس الحقول `{en, ar}`).
- التوزيع: القلب ٤٠ · الصدر ٦٠ · الهضمي والكبد ٦٠ · الكلى ٦٠ · الغدد ٦٠ · الأعصاب ٤٠ · الروماتيزم ٤٠ · الدم ٤٠ · المعدية ٤٠ · الأورام ٤٠ · السوائل والكهرباء والحمضية ٤٠ · الطوارئ والعناية ٤٠ · الحالات المتكاملة ٤٠.
- لكل مرض ١٦ حقلاً: definition · physiology · symptoms · exam · investigations · ddx · treatment · cases · mcq (بالإجابة والشرح) · refs — مع حالة سريرية و٤ أسئلة ومراجع.
- `data/sections.json` — فهرس الأقسام: `{id, name, name_en, icon, desc, count, complete_count}`؛ يُقرأ أول ما يفتح التطبيق وتُبنى منه الرئيسية.

## صور الأمراض (`data/images/`)
- `data/images/<section>.json` + `<section>.stats.json` للأقسام الـ١٣ — معرض لكل مرض حتى ٢٠ صورة.
- المصدر Wikimedia Commons · تراخيص حرة فقط (CC0 · CC BY · CC BY-SA · Public domain) · مصغّرات 800px · مع credit والترخيص ورابط الصفحة.
- `scripts/fetch_images.py` + `scripts/apply_ui_images.py` + `.github/workflows/fetch-images.yml` — الجلب والدمج؛ تبويب «صور / Images» يظهر للمرض اللي له صور.

## المجسّم 3D (`batinah3d/`)
- `engine.js` (≈٤٩KB · WebGL2 · يستورد three@0.170.0 من jsDelivr CDN).
- `viewer.html` (≈٢٤KB على main · ≈٣٦KB على فرع Claude) — عارض RTL بأدوات المراحل/الأجزاء/القطع/الأشعة.
- `assets/manifest.json` (≈٥١٦KB) — الهندسة كلها base64 جوّه الملف: القلب ٢٥ جزءاً · الرئتان ٢٨ · المجرى الهوائي ١٣ · الجسم والسياق ٧ أجزاء؛ صورة ثابتة webp مضمّنة؛ صفر روابط نماذج خارجية.
- `animations/heart.json` و`animations/chest.json` — مراحل لكل مرض (تغيير الأجزاء · تدفق الدم والتجلط · العلامات الخارجية · الأشعة · الكاميرا).

## كيف يُربط `model3d`
- كل مرض في `data/heart.json` و`data/chest.json` فيه حقل `model3d` = `batinah3d/viewer.html?section=heart&disease=<id>` (موجود للـ٤٠ قلب والـ٦٠ صدر).
- `app.js` (v1.0.2) يضيف زر «3D anatomy / المجسّم التشريحي 3D» في صفحة المرض، ويظهر فقط إذا كان للمرض أنيميشن في `batinah3d/animations/<section>.json`؛ وإن لم يوجد معرّف يعرض أول مرض.
- فتح الرابط مباشرة يعمل كذلك؛ زر الرجوع في العارض يرجع للرئيسية حالياً.

## حالة 3D
- `main`: القلب ٢١/٤٠ مرضاً بأنيميشن (٢٤ مفتاحاً · ٨٨ مرحلة، منها ٣ مفاتيح يتيمة: `asd` · `pda` · `pericardial-effusion`) · الصدر ٢٠/٦٠ (٦٨ مرحلة) · ٤١ من ١٠٠ مرض له زر 3D.
- فرع Claude `batinah3d/phase-0` (غير مدفوع إلى main): `animations/heart.json` وسّعها إلى ٣٤/٤٠ مرضاً (٣٦ مفتاحاً · ١٣٣ مرحلة) + اختبارات 3D + عارض أكبر — حسب تقرير Claude الأخير؛ main لسه على ٢١/٤٠.
- three.js من CDN → 3D يحتاج إنترنت حالياً؛ WebGL2 لم يُجرَّب على S23 Ultra بعد (العارض الحي يظهر fallback صورة ثابتة في أداة القراءة).
- المتبقي: دمج فرع Claude · قلب ٦ · صدر ٤٠ · ثم باقي الأقسام · vendoring لـthree.js · رجوع للصفحة المرض · اختبار الجهاز.

## الأصول المحمية (تراخيص)
- `batinah3d/assets/manifest.json`: BodyParts3D (CC BY 4.0) · Z-Anatomy (CC BY-SA 4.0) · ٦ أجزاء derived — الإشعارات والنسب لازم تبقى في manifest وصفحة المصادر.
- صور Wikimedia: CC0 · CC BY · CC BY-SA · PD فقط — ممنوع NC/ND/fair use.
- بيانات الأمراض مرجع تعليمي (ESC/AHA/WHO/Harrison's وغيرها) وليست بديلاً عن قرار علاجي.

## ملاحظة
- `batinah.md` عند Pally هي ذاكرة داخلية (سجل الشغل والقرارات) — **ليست ضرورية** لشغل 3D ولا للريبو؛ أي مطور أو Claude يشتغل من `docs/` والريبو مباشرة.
