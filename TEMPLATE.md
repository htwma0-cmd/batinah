# قالب مرض جديد — تطبيق الباطنة

انسخ `data/_template.json` وضع نسخة لكل مرض جديد بهذا الشكل (كل الحقول التسعة):

```json
{
  "id": "unique-id",
  "name": "اسم المرض بالعربي",
  "name_en": "Disease Name in English",
  "complete": true,
  "source": "المصدر/المرجع",
  "section": "heart",
  "definition": "تعريف مختصر دقيق.",
  "physiology": ["سطر فيزيوباثولوجيا…"],
  "symptoms": ["عرض…"],
  "exam": [{"title": "الفحص العام", "text": "…"}],
  "investigations": [{"title": "ECG", "text": "…"}],
  "ddx": [{"name": "تشخيص بديل", "why": "الفرق…"}],
  "treatment": [{"title": "العلاج الدوائي", "text": "…"}],
  "cases": [{"title": "حالة ١", "story": "…", "findings": "…", "dx": "…", "plan": "…"}],
  "mcq": [{"q": "السؤال؟", "options": ["أ", "ب", "ج", "د"], "answer": 1, "explain": "السبب…"}],
  "refs": ["المرجع"]
}
```

قواعد:
- النقاط (القوائم) في `physiology` و`symptoms` نصوص منفصلة.
- `exam` و`investigations` و`treatment`: عناصر `{title, text}`.
- `ddx`: عناصر `{name, why}`.
- `mcq`: أربعة خيارات و`answer` هو رقم الخيار الصحيح (يبدأ من 0).
- لكل مرض مكتمل: تحقق أن `complete: true` وأن كل الحقول غير فارغة.

بعد الإضافة: ضع المرض في `data/<section>.json` داخل `diseases`، وزد `complete_count` في نفس الملف وفي `data/sections.json`، ثم شغّل `node tests/dom-test.mjs`.
