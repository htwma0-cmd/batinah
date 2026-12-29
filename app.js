/* تطبيق الباطنة — SPA بلا مكتبات، يعمل أوفلاين */
/* Batinah SPA — English default UI with Arabic behind the AR / EN toggle (localStorage batinah_lang) */
(function () {
  'use strict';

  var APP_VER = '1.1.1';
  var LANG_KEY = 'batinah_lang';

  var TABS = [
    { id: 'definition', ar: 'تعريف', en: 'Definition' },
    { id: 'images', ar: 'صور', en: 'Images' },
    { id: 'physiology', ar: 'فسيولوجيا', en: 'Physiology' },
    { id: 'symptoms', ar: 'أعراض', en: 'Symptoms' },
    { id: 'exam', ar: 'فحص', en: 'Exam' },
    { id: 'investigations', ar: 'فحوص', en: 'Investigations' },
    { id: 'ddx', ar: 'تشخيص تفريقي', en: 'Differential' },
    { id: 'treatment', ar: 'علاج', en: 'Treatment' },
    { id: 'cases', ar: 'حالات', en: 'Cases' },
    { id: 'mcq', ar: 'امتحان', en: 'Quiz' }
  ];

  var SECTION_DESC_EN = {
    heart: 'Cardiology: coronary syndromes, heart failure, arrhythmias, valves, congenital and inflammatory disease',
    chest: 'Asthma, COPD, pneumonia, pulmonary embolism, pleura and tuberculosis',
    git: 'Oesophagus and stomach, bowel, liver, pancreas and biliary tract',
    neuro: 'Stroke, epilepsy, headache, muscle and peripheral nerve disease',
    rheum: 'Rheumatoid arthritis, lupus, gout, spondyloarthropathies and joint infections',
    blood: 'Anaemia, thalassaemia and sickle cell, leukaemias, lymphoma and thrombosis',
    renal: 'Kidney failure, glomerular syndromes, infections and stones',
    endocrine: 'Diabetes and its complications, thyroid, adrenal, pituitary and calcium',
    infectious: 'Sepsis, fevers, malaria, typhoid, brucellosis, HIV and infections',
    oncology: 'Lung, breast and colorectal cancers, haematological, emergencies and palliative care',
    fluids: 'Sodium, potassium, calcium, acidosis and alkalosis, and IV fluids',
    emergency: 'Shock, resuscitation, poisoning, respiratory failure, critical illness',
    cases: 'Integrated clinical cases linking the sections: story, exam, labs, diagnosis and plan'
  };

  var STUDY_STATES = ['todo', 'doing', 'done', 'review', 'need'];
  var SRS_DAYS = [0, 1, 3, 7, 14, 30];

  var UI = {
    en: {
      appName: 'Batinah',
      appTitle: 'Batinah — Internal Medicine',
      brand: 'B',
      back: 'Back',
      darkMode: 'Dark mode',
      switchLang: 'Switch to Arabic',
      loading: 'Loading…',
      loadSectionError: 'Could not load the section.',
      loadDataError: 'Could not load the app data. Check your connection the first time.',
      section: 'Section',
      disease: 'Disease',
      error: 'Error',
      home: 'Home',
      search: 'Search',
      myNotes: 'My notes',
      progress: 'Progress',
      searchPh: 'Search a disease, symptom, drug or test…',
      searchBtn: 'Search',
      heroTitle: 'Internal Medicine',
      heroDesc: '13 sections and their diseases in one unified template: definition · physiology · symptoms · exam · investigations · differential · treatment · cases · quiz',
      statSections: 'sections',
      statEntries: 'disease entries',
      statComplete: 'complete diseases',
      completeN: 'Complete: ',
      templateOnly: 'Template only',
      entriesWord: 'entries',
      completeWord: 'complete',
      badgeComplete: 'Complete',
      badgeEmpty: 'Empty',
      source: 'Source: ',
      emptyTplTitle: 'Empty template.',
      emptyTplBody: 'This disease is listed by title only and its content has not been filled yet — the fields below follow the unified template (data/_template.json).',
      definitionHeading: 'Definition',
      physioHeading: 'Physiology & Pathophysiology',
      symptomsHeading: 'Symptoms',
      ddxHeading: 'Differential diagnosis',
      definitionMissing: 'Definition not filled yet.',
      physiologyMissing: 'Physiology not filled yet.',
      symptomsMissing: 'Symptoms not filled yet.',
      fieldMissing: 'This field has not been filled yet.',
      ddxMissing: 'Differential diagnosis not filled yet.',
      casesMissing: 'Cases not filled yet.',
      mcqMissing: 'Quiz questions not filled yet.',
      notFoundTitle: 'Disease not found',
      notFoundBody: 'There is no disease with the id «{id}» in this section. Check the link, or go back to the section list.',
      backToSection: 'Back to the section',
      story: 'Story: ',
      findings: 'Examination & findings: ',
      dx: 'Diagnosis: ',
      plan: 'Plan: ',
      correct: '✅ Correct answer. ',
      wrong: '❌ Correct answer: ',
      noteTitle: '📝 My notes',
      notePh: 'Write your notes on this disease (saved on your device)',
      prev: '‹ Previous',
      next: 'Next ›',
      searchHint: 'Type a word to search every section: disease name, symptom, drug or test.',
      loadingSearch: 'Loading sections for search…',
      noResults: 'No results for «{q}».',
      whereName: 'Name',
      whereContent: 'Content',
      emptySuffix: ' · template only',
      noNotes: 'No notes yet. Open any disease and write your note in the "My notes" card.',
      langCardTitle: 'Language',
      langNote: 'Display language: English is the default; Arabic stays one tap away.',
      imagesLoading: 'Loading images…',
      imagesEmpty: 'No images for this disease yet.',
      imagesCount: '{n} free-licensed images · Wikimedia Commons / Open-i',
      imgCredit: 'Credit: ',
      imgLicense: 'Licence: ',
      imgSource: 'Source page',
      imgClose: 'Close',
      imgPrev: '‹ Previous',
      imgNext: 'Next ›',
      imgAlt: 'Medical image: ',
      view3d: '3D anatomy',
      view3dNote: 'Interactive model: rotate, split and scrub the disease stages',
      /* new in 1.1.0 */
      contents: 'Contents',
      share: 'Share',
      linkCopied: 'Link copied',
      shareFail: 'Could not copy the link',
      studyTitle: 'Study status',
      stTodo: 'Not started',
      stDoing: 'Studying',
      stDone: 'Studied',
      stReview: 'Reviewed',
      stNeed: 'Needs review',
      relatedTitle: 'Related',
      relatedSame: 'Same topic in another section: ',
      relatedMore: 'Related diseases',
      continueTitle: 'Continue',
      lastRead: 'Last read',
      quizSummary: 'Answered {n} · correct {c} ({p}%)',
      dueTitle: 'Smart review',
      dueNow: 'Due today: {n} diseases',
      startReview: 'Start review',
      noDue: 'Nothing due for review yet.',
      statsTitle: 'My progress',
      statsStudied: 'Studied',
      statsMastered: 'Mastered',
      statsQuiz: 'Quiz answered',
      statsAccuracy: 'Accuracy',
      statsDue: 'Due today',
      statsSections: 'By section',
      statsWeak: 'Needs work',
      exportData: 'Export my data',
      importData: 'Import data',
      exportDone: 'Your data file was saved',
      importDone: 'Data imported',
      importFail: 'Could not read that file',
      offlineTitle: 'Offline',
      dlSection: 'Save this section for offline use',
      dlWorking: 'Saving the section…',
      dlDone: 'Section saved for offline use',
      dlFail: 'Could not save the section offline',
      aboutTitle: 'About',
      aboutBody: 'Batinah is an offline-first internal medicine study app: 13 sections, 600 diseases in one unified template, bilingual (English and Arabic), with a quiz bank, clinical cases, image galleries and 3D anatomy models.',
      aboutSources: 'Sources',
      aboutSourcesBody: 'Each disease lists its own references. Section content follows major guidelines and standard texts (ESC, GOLD, GINA, BTS, NICE, WHO, KDIGO, Harrison\'s). The 3D anatomy is built on BodyParts3D (CC BY 4.0) rendered with three.js (MIT, vendored offline).',
      aboutMethod: 'Method and updates',
      aboutMethodBody: 'Content is validated automatically (schema, identifiers, bilingual fields, quiz balance, image credits, links) before every publish. Images keep their own licence and credit on every record.',
      aboutDisclaimer: 'Medical disclaimer',
      aboutDisclaimerBody: 'This app is for education and study only. It is not a clinical decision tool and does not replace the judgement of a qualified clinician. Always follow local guidelines and senior advice for patient care.',
      aboutLicenses: 'Licences',
      aboutLicensesBody: 'Code: MIT. Medical summaries and data: CC BY 4.0. Third-party: BodyParts3D (CC BY 4.0), three.js (MIT), images under their own licences (CC0, CC BY, CC BY-SA, public domain).',
      aboutReport: 'Report a scientific error: open an issue on the project repository.',
      statsNoneYet: 'No study activity yet. Open a disease and mark its study status to begin.',
      wrongCount: 'wrong',
      questionsWord: 'questions'
    },
    ar: {
      appName: 'الباطنة',
      appTitle: 'الباطنة — تطبيق أقسام الباطنة',
      brand: 'ب',
      back: 'رجوع',
      darkMode: 'الوضع الليلي',
      switchLang: 'Switch to English',
      loading: 'جارٍ التحميل…',
      loadSectionError: 'تعذّر تحميل القسم.',
      loadDataError: 'تعذّر تحميل بيانات التطبيق. تأكد من الاتصال أول مرة.',
      section: 'القسم',
      disease: 'المرض',
      error: 'خطأ',
      home: 'الرئيسية',
      search: 'بحث',
      myNotes: 'ملاحظاتي',
      progress: 'تقدّمي',
      searchPh: 'ابحث عن مرض، عرض، دواء، فحص…',
      searchBtn: 'بحث',
      heroTitle: 'الباطنة',
      heroDesc: '١٣ قسماً وأمراضها بقوالب موحّدة: تعريف · فسيولوجيا · أعراض · فحص · فحوص · تشخيص تفريقي · علاج · حالات · امتحان',
      statSections: 'قسماً',
      statEntries: 'عنوان مرض',
      statComplete: 'مرضاً مكتملاً',
      completeN: 'مكتمل: ',
      templateOnly: 'قالب فارغ',
      entriesWord: 'عنواناً',
      completeWord: 'مكتمل',
      badgeComplete: 'مكتمل',
      badgeEmpty: 'فارغ',
      source: 'المصدر: ',
      emptyTplTitle: 'قالب فارغ.',
      emptyTplBody: 'هذا المرض مسجّل بالعنوان فقط ولم يُملأ محتواه بعد — الحقول أدناه جاهزة للتعبئة حسب القالب الموحّد (data/_template.json).',
      definitionHeading: 'التعريف',
      physioHeading: 'الفسيولوجيا والفيزيوباثولوجيا',
      symptomsHeading: 'الأعراض',
      ddxHeading: 'التشخيص التفريقي',
      definitionMissing: 'التعريف لم يُملأ بعد.',
      physiologyMissing: 'الفسيولوجيا لم تُملأ بعد.',
      symptomsMissing: 'الأعراض لم تُملأ بعد.',
      fieldMissing: 'هذا الحقل لم يُملأ بعد.',
      ddxMissing: 'التشخيص التفريقي لم يُملأ بعد.',
      casesMissing: 'الحالات لم تُملأ بعد.',
      mcqMissing: 'أسئلة الامتحان لم تُملأ بعد.',
      notFoundTitle: 'المرض غير موجود',
      notFoundBody: 'لا يوجد مرض بالمعرّف «{id}» في هذا القسم. تأكد من الرابط أو ارجع لقائمة القسم.',
      backToSection: 'رجوع للقسم',
      story: 'القصة: ',
      findings: 'الفحص والنتائج: ',
      dx: 'التشخيص: ',
      plan: 'الخطة: ',
      correct: '✅ إجابة صحيحة. ',
      wrong: '❌ الإجابة الصحيحة: ',
      noteTitle: '📝 ملاحظاتي',
      notePh: 'اكتب ملاحظاتك عن هذا المرض (تُحفظ على جهازك)',
      prev: '‹ السابق',
      next: 'التالي ›',
      searchHint: 'اكتب كلمة للبحث في كل الأقسام: اسم مرض، عرض، دواء أو فحص.',
      loadingSearch: 'جارٍ تحميل الأقسام للبحث…',
      noResults: 'لا نتائج لـ «{q}».',
      whereName: 'الاسم',
      whereContent: 'المحتوى',
      emptySuffix: ' · قالب فارغ',
      noNotes: 'لا ملاحظات بعد. افتح أي مرض واكتب ملاحظتك في بطاقة «ملاحظاتي».',
      langCardTitle: 'اللغة',
      langNote: 'لغة العرض: الإنجليزية افتراضياً، والعربية بزر واحد.',
      imagesLoading: 'جارٍ تحميل الصور…',
      imagesEmpty: 'لا صور لهذا المرض بعد.',
      imagesCount: '{n} صورة برخصة حرة · ويكيميديا كومنز و Open-i',
      imgCredit: 'المصدر: ',
      imgLicense: 'الرخصة: ',
      imgSource: 'صفحة المصدر',
      imgClose: 'إغلاق',
      imgPrev: '‹ السابق',
      imgNext: 'التالي ›',
      imgAlt: 'صورة طبية: ',
      view3d: 'المجسّم التشريحي 3D',
      view3dNote: 'عارض تفاعلي: دوّر، فكّك الأجزاء وتابع مراحل المرض',
      /* new in 1.1.0 */
      contents: 'المحتويات',
      share: 'مشاركة',
      linkCopied: 'تم نسخ الرابط',
      shareFail: 'تعذّر نسخ الرابط',
      studyTitle: 'حالة الدراسة',
      stTodo: 'لم يبدأ',
      stDoing: 'قيد الدراسة',
      stDone: 'تمت دراسته',
      stReview: 'تمت مراجعته',
      stNeed: 'يحتاج مراجعة',
      relatedTitle: 'ذات صلة',
      relatedSame: 'نفس الموضوع في قسم آخر: ',
      relatedMore: 'أمراض ذات صلة',
      continueTitle: 'تابع القراءة',
      lastRead: 'آخر ما قرأت',
      quizSummary: 'أُجيب عن {n} · صحيح {c} ({p}%)',
      dueTitle: 'المراجعة الذكية',
      dueNow: 'مستحق اليوم: {n} أمراض',
      startReview: 'ابدأ المراجعة',
      noDue: 'لا شيء مستحق للمراجعة بعد.',
      statsTitle: 'تقدّمي',
      statsStudied: 'دُرست',
      statsMastered: 'أُتقنت',
      statsQuiz: 'أسئلة أُجيب عنها',
      statsAccuracy: 'نسبة الصواب',
      statsDue: 'مستحق اليوم',
      statsSections: 'حسب القسم',
      statsWeak: 'تحتاج تحسيناً',
      exportData: 'تصدير بياناتي',
      importData: 'استيراد بيانات',
      exportDone: 'تم حفظ ملف بياناتك',
      importDone: 'تم استيراد البيانات',
      importFail: 'تعذّر قراءة الملف',
      offlineTitle: 'أوفلاين',
      dlSection: 'تنزيل هذا القسم للاستخدام دون اتصال',
      dlWorking: 'جارٍ تنزيل القسم…',
      dlDone: 'تم تنزيل القسم للأوفلاين',
      dlFail: 'تعذّر تنزيل القسم للأوفلاين',
      aboutTitle: 'عن التطبيق',
      aboutBody: 'الباطنة تطبيق لدراسة الطب الباطني يعمل دون اتصال: ١٣ قسماً و٦٠٠ مرض بقالب موحّد، بلغتين (العربية والإنجليزية)، مع بنك أسئلة وحالات سريرية ومعارض صور ومجسّمات تشريحية ثلاثية الأبعاد.',
      aboutSources: 'المصادر',
      aboutSourcesBody: 'لكل مرض مراجعه الخاصة. المحتوى يتبع الأدلة الكبرى والمراجع المعتمدة (ESC، GOLD، GINA، BTS، NICE، WHO، KDIGO، هاريسون). التشريح ثلاثي الأبعاد مبني على BodyParts3D (CC BY 4.0) ويُعرض بمكتبة three.js (MIT) المحلية.',
      aboutMethod: 'المنهجية والتحديث',
      aboutMethodBody: 'تُفحص البيانات آلياً قبل كل نشر: المخططات، المعرّفات، اللغتان، توازن الإجابات، حقوق الصور والروابط. كل صورة تحتفظ برخصتها ومصدرها في سجلّها.',
      aboutDisclaimer: 'إخلاء مسؤولية طبية',
      aboutDisclaimerBody: 'هذا التطبيق للتعليم والدراسة فقط، وليس أداة قرار سريري ولا يغني عن حكم الطبيب المؤهل. التزم دائماً بالبروتوكولات المحلية ورأي الاستشاري في رعاية المرضى.',
      aboutLicenses: 'التراخيص',
      aboutLicensesBody: 'الكود: MIT. الملخّصات الطبية والبيانات: CC BY 4.0. أطراف ثالثة: BodyParts3D (CC BY 4.0)، three.js (MIT)، والصور برخصها الخاصة (CC0، CC BY، CC BY-SA، ملك عام).',
      aboutReport: 'للإبلاغ عن خطأ علمي: افتح قضية في مستودع المشروع.',
      statsNoneYet: 'لا نشاط دراسة بعد. افتح أي مرض وحدّد حالة دراسته للبدء.',
      wrongCount: 'خطأ',
      questionsWord: 'سؤالاً'
    }
  };

  var S = {
    lang: 'en',
    index: null,
    sections: {},
    raw: {},
    notes: {},
    picks: {},
    images: {},
    imagesPending: {},
    anim3d: {},
    anim3dPending: {},
    theme: null,
    loading: false,
    route: { view: 'loading' },
    /* new */
    searchIndex: null,
    searchState: 0,     // 0 untouched · 1 loading · 2 ready · 3 unavailable
    aliases: undefined,
    aliasesPending: null,
    study: {},          // sid/did -> {st, at}
    quiz: {},           // sid/did -> {n, ok, at}
    srs: {},            // sid/did -> {box, due, sid, did, en, ar}
    last: null,         // {hash, sid, did, en, ar, at}
    scrollMem: {},      // route key -> scrollY
    curKey: '',
    downloading: {}
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function arDigits(n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function T() { return UI[S.lang] || UI.en; }
  function isAr() { return S.lang === 'ar'; }
  function num(n) { return isAr() ? arDigits(n) : String(n); }
  function norm(s) {
    return String(s || '')
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .toLowerCase().trim();
  }
  function lsGet(k, def) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; }
  }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // ---------- language ----------
  function getLang() {
    try { var v = localStorage.getItem(LANG_KEY); return v === 'ar' ? 'ar' : 'en'; } catch (e) { return 'en'; }
  }
  function applyLang() {
    var t = T();
    try {
      var el = document.documentElement;
      el.setAttribute('lang', S.lang);
      el.setAttribute('dir', isAr() ? 'rtl' : 'ltr');
      document.title = t.appTitle;
    } catch (e) {}
  }
  function relocalize() {
    Object.keys(S.raw).forEach(function (sid) { S.sections[sid] = localizeDoc(S.raw[sid]); });
  }
  function tabLabel(t) { return isAr() ? t.ar : t.en; }
  function secName(s) { return isAr() ? (s.name || s.name_en || '') : (s.name_en || s.name || ''); }
  function secDesc(s) { return isAr() ? (s.desc || '') : (s.desc_en || SECTION_DESC_EN[s.id] || ''); }
  function secById(sid) {
    if (!S.index) return null;
    for (var i = 0; i < S.index.sections.length; i++) if (S.index.sections[i].id === sid) return S.index.sections[i];
    return null;
  }
  function secLabelById(sid) {
    var s = secById(sid);
    return s ? secName(s) : sid;
  }
  function dName(d) { return isAr() ? (d.name || d.name_en || '') : (d.name_en || d.name || ''); }
  function dSub(d) { return isAr() ? (d.name_en || '') : (d.name || ''); }
  function diseaseCountLabel(n) {
    if (isAr()) return num(n) + ' مرضاً';
    return num(n) + (n === 1 ? ' disease' : ' diseases');
  }
  function resultsLabel(n) {
    if (isAr()) return arDigits(n) + ' نتيجة';
    return n + (n === 1 ? ' result' : ' results');
  }
  function backArrow() { return isAr() ? '→' : '←'; }
  function rowArrow() { return isAr() ? '‹' : '›'; }

  // ---------- routing ----------
  function parseHash() {
    var h = (location.hash || '').replace(/^#/, '');
    if (!h || h === '/') return { view: 'home' };
    var p = h.split('/').filter(Boolean);
    if (p[0] === 's' && p[1]) return { view: 'section', sid: p[1] };
    if (p[0] === 'd' && p[1] && p[2]) return { view: 'disease', sid: p[1], did: p[2], tab: p[3] || 'definition' };
    if (p[0] === 'search') return { view: 'search', q: decodeURIComponent(p.slice(1).join('/') || '') };
    if (p[0] === 'notes') return { view: 'notes' };
    if (p[0] === 'stats') return { view: 'stats' };
    if (p[0] === 'about') return { view: 'about' };
    return { view: 'home' };
  }
  function routeKey(r) {
    if (r.view === 'section') return '#/s/' + r.sid;
    if (r.view === 'disease') return '#/d/' + r.sid + '/' + r.did + '/' + r.tab;
    if (r.view === 'search') return '#/search/' + encodeURIComponent(r.q || '');
    return '#/' + (r.view === 'home' ? '' : r.view);
  }
  function go(hash) {
    try { if (window.scrollY) { S.scrollMem[S.curKey] = window.scrollY; lsSet('batinah.scroll', S.scrollMem); } } catch (e) {}
    if (location.hash === hash) { S.route = parseHash(); render(); }
    else location.hash = hash;
  }

  // ---------- data ----------
  function fetchJson(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  function loadIndex() {
    return fetchJson('./data/sections.json').then(function (d) { S.index = d; });
  }
  function loc(v) {
    if (Array.isArray(v)) return v.map(loc);
    if (v && typeof v === 'object') {
      var ks = Object.keys(v);
      if (ks.length && ks.every(function (k) { return k === 'ar' || k === 'en'; })) {
        return isAr() ? (v.ar || v.en || '') : (v.en || v.ar || '');
      }
      var r = {};
      ks.forEach(function (k) { r[k] = loc(v[k]); });
      return r;
    }
    return v;
  }
  function localizeDoc(d) {
    var out = {};
    Object.keys(d).forEach(function (k) {
      out[k] = (k === 'diseases') ? (d.diseases || []).map(function (x) { return loc(x); }) : d[k];
    });
    return out;
  }
  function loadSection(sid) {
    if (S.sections[sid]) return Promise.resolve(S.sections[sid]);
    return fetchJson('./data/' + sid + '.json').then(function (d) {
      S.raw[sid] = d;
      S.sections[sid] = localizeDoc(d);
      return S.sections[sid];
    });
  }
  function loadImages(sid) {
    if (S.images[sid]) return Promise.resolve(S.images[sid]);
    if (S.imagesPending[sid]) return S.imagesPending[sid];
    S.imagesPending[sid] = fetchJson('./data/images/' + sid + '.json').then(function (m) {
      S.images[sid] = (m && typeof m === 'object' && !Array.isArray(m)) ? m : {};
      return S.images[sid];
    }).catch(function () { S.images[sid] = {}; return S.images[sid]; });
    return S.imagesPending[sid];
  }
  function imagesFor(sid, did) {
    var m = S.images[sid] || {};
    return m[did] || [];
  }
  function loadAnim3d(sid) {
    if (S.anim3d[sid]) return Promise.resolve(S.anim3d[sid]);
    if (S.anim3dPending[sid]) return S.anim3dPending[sid];
    S.anim3dPending[sid] = fetchJson('./batinah3d/animations/' + sid + '.json').then(function (a) {
      var ids = {};
      if (a && a.diseases) Object.keys(a.diseases).forEach(function (k) { var x = a.diseases[k]; if (x && x.organ && x.stages && x.stages.length) ids[k] = 1; });
      S.anim3d[sid] = ids;
      return ids;
    }).catch(function () { delete S.anim3dPending[sid]; return null; });
    return S.anim3dPending[sid];
  }
  function has3d(sid, did) {
    return !!(S.anim3d[sid] && Object.prototype.hasOwnProperty.call(S.anim3d[sid], did));
  }
  function href3d(d, sid, tab) {
    return d.model3d + (d.model3d.indexOf('?') < 0 ? '?' : '&') + 'from=' + encodeURIComponent(sid + '/' + d.id + '/' + tab) + '&lang=' + S.lang;
  }
  function imgCaption(im) {
    if (!im || !im.caption) return '';
    return isAr() ? (im.caption.ar || im.caption.en || '') : (im.caption.en || im.caption.ar || '');
  }

  function loadAllSections() {
    if (!S.index) return Promise.resolve();
    var todo = S.index.sections.filter(function (s) { return !S.sections[s.id]; });
    return Promise.all(todo.map(function (s) {
      return loadSection(s.id).catch(function () { return null; });
    }));
  }
  function findDisease(sid, did) {
    var doc = S.sections[sid];
    if (!doc) return null;
    for (var i = 0; i < doc.diseases.length; i++) if (doc.diseases[i].id === did) return doc.diseases[i];
    return null;
  }
  function diseaseText(d) {
    var out = [d.name || '', d.name_en || '', d.definition || ''];
    var arrs = ['physiology', 'symptoms', 'refs'];
    arrs.forEach(function (k) { (d[k] || []).forEach(function (x) { out.push(x); }); });
    ['exam', 'investigations', 'treatment'].forEach(function (k) {
      (d[k] || []).forEach(function (x) { out.push((x.title || '') + ' ' + (x.text || '')); });
    });
    (d.ddx || []).forEach(function (x) { out.push((x.name || '') + ' ' + (x.why || '')); });
    (d.cases || []).forEach(function (x) { out.push([x.title, x.story, x.findings, x.dx, x.plan].join(' ')); });
    (d.mcq || []).forEach(function (x) { out.push((x.q || '') + ' ' + (x.options || []).join(' ') + ' ' + (x.explain || '')); });
    return out.join(' ');
  }

  // ---------- study state, quiz log, spaced review ----------
  function studyState(key) { return (S.study[key] && S.study[key].st) || 'todo'; }
  function setStudy(sid, did, st) {
    var key = sid + '/' + did;
    if (STUDY_STATES.indexOf(st) < 0) return;
    if (st === 'todo') delete S.study[key]; else S.study[key] = { st: st, at: Date.now() };
    lsSet('batinah.study', S.study);
  }
  function recordAnswer(sid, did, correct) {
    var key = sid + '/' + did;
    var q = S.quiz[key] || (S.quiz[key] = { n: 0, ok: 0 });
    q.n++; if (correct) q.ok++; q.at = Date.now();
    lsSet('batinah.quiz', S.quiz);
    var card = S.srs[key] || (S.srs[key] = { box: 0, due: 0, sid: sid, did: did, en: '', ar: '' });
    var d = S.sections[sid] ? findDisease(sid, did) : null;
    if (d) { card.en = d.name_en || d.name || ''; card.ar = d.name || d.name_en || ''; }
    card.box = correct ? Math.min(card.box + 1, SRS_DAYS.length - 1) : 0;
    card.due = Date.now() + SRS_DAYS[card.box] * 86400000;
    card.sid = sid; card.did = did;
    lsSet('batinah.srs', S.srs);
  }
  function dueCards() {
    var now = Date.now(), out = [];
    Object.keys(S.srs).forEach(function (k) { var c = S.srs[k]; if (c && c.due && c.due <= now) out.push(c); });
    out.sort(function (a, b) { return a.due - b.due; });
    return out;
  }
  function cardName(c) { return isAr() ? (c.ar || c.en || c.did) : (c.en || c.ar || c.did); }
  function wrongCount(key) {
    // count of wrongly answered questions of that disease from the saved picks
    var sid = key.split('/')[0], did = key.split('/')[1];
    var d = S.sections[sid] ? findDisease(sid, did) : null;
    if (!d || !d.mcq) return 0;
    var bad = 0;
    d.mcq.forEach(function (q, qi) { var p = S.picks[key + ':' + qi]; if (p != null && p !== q.answer) bad++; });
    return bad;
  }
  function studiedTotal(sid) {
    var n = 0;
    Object.keys(S.study).forEach(function (k) {
      if (sid && k.indexOf(sid + '/') !== 0) return;
      var st = S.study[k] && S.study[k].st;
      if (st === 'done' || st === 'review' || st === 'need' || st === 'doing') n++;
    });
    return n;
  }
  function masteredTotal(sid) {
    var n = 0;
    Object.keys(S.study).forEach(function (k) {
      if (sid && k.indexOf(sid + '/') !== 0) return;
      var st = S.study[k] && S.study[k].st;
      if (st === 'done' || st === 'review') n++;
    });
    return n;
  }

  // ---------- aliases (cross-section duplicate ids) + related ----------
  function loadAliases() {
    if (S.aliases !== undefined) return Promise.resolve(S.aliases);
    if (S.aliasesPending) return S.aliasesPending;
    S.aliasesPending = fetchJson('./data/indexes/aliases.json').then(function (a) { S.aliases = a || { groups: [] }; return S.aliases; })
      .catch(function () { S.aliases = { groups: [] }; return S.aliases; });
    return S.aliasesPending;
  }
  function sameInOtherSections(sid, did) {
    if (!S.aliases || !S.aliases.groups) return [];
    for (var i = 0; i < S.aliases.groups.length; i++) {
      var g = S.aliases.groups[i];
      if (g.entries.indexOf(sid + '/' + did) >= 0) {
        return g.entries.filter(function (e) { return e !== sid + '/' + did; }).map(function (e) {
          var p = e.split('/');
          return { sid: p[0], did: p[1], section: secLabelById(p[0]) };
        });
      }
    }
    return [];
  }
  function relatedInSection(sid, d, doc) {
    var toks = String((isAr() ? (d.name || '') : (d.name_en || d.name || ''))).toLowerCase().match(/[a-z\u0621-\u064a]{4,}/g) || [];
    if (!toks.length) return [];
    var scored = [];
    doc.diseases.forEach(function (x) {
      if (x.id === d.id) return;
      var ox = String(isAr() ? (x.name || '') : (x.name_en || x.name || ''));
      var oEn = String(x.name_en || ''), oAr = String(x.name || '');
      var s = 0;
      toks.forEach(function (t) { if (norm(oEn).indexOf(norm(t)) >= 0 || norm(oAr).indexOf(norm(t)) >= 0) s++; });
      if (s > 0) scored.push({ d: x, s: s });
    });
    scored.sort(function (a, b) { return b.s - a.s; });
    return scored.slice(0, 4).map(function (x) { return x.d; });
  }

  // ---------- search index ----------
  function loadSearchIndex() {
    if (S.searchState === 2) return Promise.resolve(S.searchIndex);
    if (S.searchState === 1) return S.searchPending;
    S.searchState = 1;
    S.searchPending = fetchJson('./data/indexes/search-index.json').then(function (ix) {
      S.searchIndex = ix; S.searchState = 2; return ix;
    }).catch(function () { S.searchState = 3; return null; });
    return S.searchPending;
  }
  function searchIndexFor(q) {
    var nq = norm(q), res = [];
    if (!nq || !S.searchIndex || !S.searchIndex.entries) return res;
    S.searchIndex.entries.forEach(function (e) {
      var nameHit = norm(e.e).indexOf(nq) >= 0 || norm(e.a).indexOf(nq) >= 0;
      var bodyHit = !nameHit && norm(e.k || '').indexOf(nq) >= 0;
      if (nameHit || bodyHit) {
        res.push({ sid: e.s, did: e.i, en: e.e, ar: e.a, where: nameHit ? 'name' : 'content', snippet: nameHit ? '' : (e.x || '') });
      }
    });
    return res;
  }

  // ---------- views ----------
  function topbar(title, backHash, actions) {
    var t = T();
    var html = '<div class="topbar">';
    if (backHash) html += '<button class="icon-btn" onclick="Batinah.go(\'' + backHash + '\')" aria-label="' + esc(t.back) + '">' + backArrow() + '</button>';
    else html += '<div class="brand-dot">' + esc(t.brand) + '</div>';
    html += '<h1>' + esc(title) + '</h1>';
    html += '<button class="icon-btn lang-btn" onclick="Batinah.toggleLang()" aria-label="' + esc(t.switchLang) + '" title="' + esc(t.switchLang) + '">' + (isAr() ? 'EN' : 'عربي') + '</button>';
    html += '<button class="icon-btn" onclick="Batinah.toggleTheme()" aria-label="' + esc(t.darkMode) + '">' + (S.theme === 'dark' ? '☀️' : '🌙') + '</button>';
    if (actions) html += actions;
    html += '</div>';
    return html;
  }
  function bottomNav(active) {
    var t = T();
    function b(id, ico, label, hash) {
      return '<button class="' + (active === id ? 'on' : '') + '" onclick="Batinah.go(\'' + hash + '\')"><span class="ico">' + ico + '</span>' + label + '</button>';
    }
    return '<nav class="bottom-nav">' + b('home', '🏠', esc(t.home), '#/') + b('search', '🔍', esc(t.search), '#/search') + b('notes', '📝', esc(t.myNotes), '#/notes') + b('stats', '📊', esc(t.progress), '#/stats') + '</nav>';
  }
  function searchBar(q) {
    var t = T();
    return '<div class="searchbar"><input id="q" type="search" placeholder="' + esc(t.searchPh) + '" value="' + esc(q || '') + '" onkeydown="if(event.key===\'Enter\')Batinah.doSearch()"><button onclick="Batinah.doSearch()">' + esc(t.searchBtn) + '</button></div>';
  }
  function langCard() {
    var t = T();
    return '<div class="card lang-card"><h3>🌐 ' + esc(t.langCardTitle) + '</h3>' +
      '<div class="lang-seg">' +
      '<button class="' + (!isAr() ? 'on' : '') + '" onclick="Batinah.setLang(\'en\')">English</button>' +
      '<button class="' + (isAr() ? 'on' : '') + '" onclick="Batinah.setLang(\'ar\')">العربية</button>' +
      '</div><p class="sub">' + esc(t.langNote) + '</p></div>';
  }

  function viewHome() {
    var t = T();
    if (!S.index) return topbar(t.appName, null) + '<div class="empty">' + esc(t.loading) + '</div>' + bottomNav('home');
    var secs = S.index.sections;
    var total = 0, comp = 0;
    secs.forEach(function (s) { total += s.count; comp += s.complete_count; });
    var html = topbar(t.appName, null) + searchBar('');
    html += '<div class="hero"><h2>' + esc(t.heroTitle) + '</h2><p>' + esc(t.heroDesc) + '</p>' +
      '<div class="stats"><div class="stat"><b>' + num(secs.length) + '</b>' + esc(t.statSections) + '</div><div class="stat"><b>' + num(total) + '</b>' + esc(t.statEntries) + '</div><div class="stat"><b>' + num(comp) + '</b>' + esc(t.statComplete) + '</div></div></div>';
    // continue reading
    if (S.last && S.last.sid && S.last.hash && secById(S.last.sid)) {
      var lname = isAr() ? (S.last.ar || S.last.en || S.last.did) : (S.last.en || S.last.ar || S.last.did);
      html += '<button class="card continue-card" onclick="Batinah.go(\'' + esc(S.last.hash) + '\')"><span class="cont-ic">▶</span><span class="cont-t"><small>' + esc(t.continueTitle) + '</small><b>' + esc(lname) + '</b><small>' + esc(secLabelById(S.last.sid)) + '</small></span></button>';
    }
    // smart review
    var due = dueCards();
    if (due.length) {
      var first = due[0];
      html += '<div class="card due-card"><b>' + esc(t.dueTitle) + '</b><p class="sub">' + esc(t.dueNow.replace('{n}', num(due.length))) + '</p><div class="steps">';
      due.slice(0, 5).forEach(function (c) {
        html += '<button class="chip" onclick="Batinah.go(\'#/d/' + c.sid + '/' + c.did + '/mcq\')">' + esc(cardName(c)) + '</button>';
      });
      html += '</div><button class="chip primary" onclick="Batinah.go(\'#/d/' + first.sid + '/' + first.did + '/mcq\')">' + esc(t.startReview) + '</button></div>';
    }
    html += '<div class="section-grid">';
    secs.forEach(function (s) {
      var badge = s.complete_count > 0
        ? '<span class="badge ok">' + esc(t.completeN) + num(s.complete_count) + '</span>'
        : '<span class="badge wait">' + esc(t.templateOnly) + '</span>';
      var stN = studiedTotal(s.id);
      var prog = stN ? '<span class="badge">' + num(stN) + ' / ' + num(s.count) + '</span>' : '';
      html += '<button class="sec-card" onclick="Batinah.go(\'#/s/' + s.id + '\')"><span class="ic">' + s.icon + '</span><h3>' + esc(secName(s)) + '</h3><p>' + esc(secDesc(s)) + '</p><div class="meta">' + esc(diseaseCountLabel(s.count)) + ' ' + badge + ' ' + prog + '</div></button>';
    });
    html += '</div><div class="home-links"><button class="chip" onclick="Batinah.go(\'#/about\')">' + esc(t.aboutTitle) + '</button></div>' + bottomNav('home');
    return html;
  }

  function viewSection(sid) {
    var t = T();
    var doc = S.sections[sid];
    if (!doc) return topbar(t.section, '#/') + '<div class="empty">' + esc(t.loading) + '</div>' + bottomNav('');
    var html = topbar(secName(doc.section), '#/') + '<div class="crumbs"><a onclick="Batinah.go(\'#/\')">' + esc(t.home) + '</a> / ' + esc(secName(doc.section)) + '</div>';
    html += '<p class="source-note">' + esc(secDesc(doc.section)) + ' — ' + num(doc.count) + ' ' + esc(t.entriesWord) + ' · ' + num(doc.complete_count) + ' ' + esc(t.completeWord) + '</p>';
    var stN = studiedTotal(sid);
    html += '<div class="card dl-card"><div class="rowline"><span>' + esc(t.progress) + ' — ' + num(stN) + ' / ' + num(doc.diseases.length) + '</span><button class="chip" onclick="Batinah.downloadSection(\'' + sid + '\')">' + esc(t.dlSection) + '</button></div>' +
      '<div class="bar"><span style="width:' + Math.round(100 * stN / Math.max(1, doc.diseases.length)) + '%"></span></div></div>';
    html += '<div class="list">';
    doc.diseases.forEach(function (d, i) {
      var badge = d.complete ? '<span class="badge ok">' + esc(t.badgeComplete) + '</span>' : '<span class="badge wait">' + esc(t.badgeEmpty) + '</span>';
      var st = studyState(sid + '/' + d.id);
      var stBadge = st !== 'todo' ? '<span class="badge st st-' + st + '">' + esc(t['st' + st.charAt(0).toUpperCase() + st.slice(1)]) + '</span>' : '';
      html += '<button class="disease-row" onclick="Batinah.go(\'#/d/' + sid + '/' + d.id + '\')"><span class="num">' + num(i + 1) + '</span><span class="t"><b>' + esc(dName(d)) + '</b><small>' + esc(dSub(d)) + '</small></span> ' + stBadge + badge + '<span class="arr">' + rowArrow() + '</span></button>';
    });
    html += '</div>' + bottomNav('');
    return html;
  }

  function tabHasContent(d, tab, sid) {
    if (tab === 'images') return imagesFor(sid, d.id).length > 0;
    if (tab === 'definition') return !!d.definition;
    if (tab === 'physiology' || tab === 'symptoms') return (d[tab] || []).length > 0;
    if (tab === 'exam' || tab === 'investigations' || tab === 'treatment') return (d[tab] || []).length > 0;
    if (tab === 'ddx') return (d.ddx || []).length > 0;
    if (tab === 'cases') return (d.cases || []).length > 0;
    if (tab === 'mcq') return (d.mcq || []).length > 0;
    return false;
  }

  function tabContent(d, tab, sid) {
    var t = T();
    if (tab === 'images') {
      if (S.images[sid] === undefined) return '<div class="empty">' + esc(t.imagesLoading) + '</div>';
      var imgs = imagesFor(sid, d.id);
      if (!imgs.length) return '<div class="empty">' + esc(t.imagesEmpty) + '</div>';
      var hi = '<p class="source-note">' + esc(t.imagesCount.replace('{n}', num(imgs.length))) + '</p><div class="img-grid">';
      imgs.forEach(function (im, i) {
        var cap = imgCaption(im);
        hi += '<button class="img-cell loading" onclick="Batinah.lightbox(\'' + sid + '\',\'' + d.id + '\',' + i + ')" title="' + esc(cap) + '"><img loading="lazy" src="' + esc(im.thumb) + '" alt="' + esc(t.imgAlt + cap) + '" onload="this.parentNode.classList.remove(\'loading\')" onerror="this.parentNode.classList.remove(\'loading\');this.parentNode.classList.add(\'failed\')"></button>';
      });
      return hi + '</div>';
    }
    if (tab === 'definition') {
      if (!d.definition) return '<div class="empty">' + esc(t.definitionMissing) + '</div>';
      return '<div class="card"><h3>' + esc(t.definitionHeading) + '</h3><p>' + esc(d.definition) + '</p></div>';
    }
    if (tab === 'physiology' || tab === 'symptoms') {
      var arr = d[tab] || [];
      if (!arr.length) return '<div class="empty">' + esc(tab === 'physiology' ? t.physiologyMissing : t.symptomsMissing) + '</div>';
      var h = '<div class="card"><h3>' + esc(tab === 'physiology' ? t.physioHeading : t.symptomsHeading) + '</h3><ul>';
      arr.forEach(function (x) { h += '<li>' + esc(x) + '</li>'; });
      return h + '</ul></div>';
    }
    if (tab === 'exam' || tab === 'investigations' || tab === 'treatment') {
      var a2 = d[tab] || [];
      if (!a2.length) return '<div class="empty">' + esc(t.fieldMissing) + '</div>';
      var h2 = '';
      a2.forEach(function (x) {
        h2 += '<div class="card"><h3>' + esc(x.title) + '</h3><p>' + esc(x.text) + '</p></div>';
      });
      return h2;
    }
    if (tab === 'ddx') {
      var a3 = d.ddx || [];
      if (!a3.length) return '<div class="empty">' + esc(t.ddxMissing) + '</div>';
      var h3 = '<div class="card"><h3>' + esc(t.ddxHeading) + '</h3><ul>';
      a3.forEach(function (x) { h3 += '<li><b>' + esc(x.name) + '</b> — ' + esc(x.why) + '</li>'; });
      return h3 + '</ul></div>';
    }
    if (tab === 'cases') {
      var a4 = d.cases || [];
      if (!a4.length) return '<div class="empty">' + esc(t.casesMissing) + '</div>';
      var h4 = '';
      a4.forEach(function (c) {
        h4 += '<div class="card"><h3>' + esc(c.title) + '</h3>' +
          '<div class="case-block"><b>' + esc(t.story) + '</b>' + esc(c.story) + '</div>' +
          '<div class="case-block"><b>' + esc(t.findings) + '</b>' + esc(c.findings) + '</div>' +
          '<div class="case-block"><b>' + esc(t.dx) + '</b>' + esc(c.dx) + '</div>' +
          '<div class="case-block"><b>' + esc(t.plan) + '</b>' + esc(c.plan) + '</div></div>';
      });
      return h4;
    }
    if (tab === 'mcq') {
      var a5 = d.mcq || [];
      if (!a5.length) return '<div class="empty">' + esc(t.mcqMissing) + '</div>';
      var key0 = sid + '/' + d.id, qz = S.quiz[key0];
      var h5 = '';
      if (qz && qz.n) {
        var pct = Math.round(100 * qz.ok / qz.n), bad = wrongCount(key0);
        h5 += '<p class="source-note quiz-sum">' + esc(t.quizSummary.replace('{n}', num(qz.n)).replace('{c}', num(qz.ok)).replace('{p}', num(pct))) + (bad ? ' · ' + num(bad) + ' ' + esc(t.wrongCount) : '') + '</p>';
      }
      a5.forEach(function (q, qi) {
        var key = sid + '/' + d.id + ':' + qi;
        var pick = S.picks[key];
        h5 += '<div class="card"><div class="quiz-q">' + num(qi + 1) + '. ' + esc(q.q) + '</div>';
        (q.options || []).forEach(function (o, oi) {
          var cls = 'opt';
          if (pick != null) {
            if (oi === q.answer) cls += ' ok';
            else if (oi === pick) cls += ' bad';
          }
          h5 += '<button class="' + cls + '" onclick="Batinah.pick(\'' + esc(sid) + '\',\'' + esc(d.id) + '\',' + qi + ',' + oi + ')">' + esc(o) + '</button>';
        });
        if (pick != null) {
          h5 += '<div class="explain">' + (pick === q.answer ? esc(t.correct) : esc(t.wrong) + esc(q.options[q.answer]) + '. ') + esc(q.explain) + '</div>';
        }
        h5 += '</div>';
      });
      return h5;
    }
    return '';
  }

  function studyControl(sid, d) {
    var t = T();
    var cur = studyState(sid + '/' + d.id);
    var h = '<div class="card study-card"><h3>' + esc(t.studyTitle) + '</h3><div class="steps">';
    STUDY_STATES.forEach(function (st) {
      var lbl = t['st' + st.charAt(0).toUpperCase() + st.slice(1)];
      h += '<button class="chip' + (st === cur ? ' on' : '') + '" aria-pressed="' + (st === cur) + '" onclick="Batinah.setStudy(\'' + esc(sid) + '\',\'' + esc(d.id) + '\',\'' + st + '\')">' + esc(lbl) + '</button>';
    });
    return h + '</div></div>';
  }
  function tocCard(d, sid, tab) {
    var t = T(), h = '';
    TABS.forEach(function (x) {
      if (x.id === 'images' && !tabHasContent(d, 'images', sid) && S.images[sid] === undefined) return;
      if (!tabHasContent(d, x.id, sid)) return;
      h += '<a class="toc-link' + (x.id === tab ? ' on' : '') + '" href="#/d/' + sid + '/' + d.id + '/' + x.id + '">' + esc(tabLabel(x)) + '</a>';
    });
    return h ? '<details class="card toc-card"><summary>' + esc(t.contents) + '</summary><div class="toc-list">' + h + '</div></details>' : '';
  }
  function relatedCard(sid, d, doc) {
    var t = T(), h = '';
    var same = sameInOtherSections(sid, d.id);
    if (same.length) {
      h += '<p class="sub">' + esc(t.relatedSame) + same.map(function (x) {
        return '<a onclick="Batinah.go(\'#/d/' + x.sid + '/' + x.did + '\')">' + esc(x.section) + '</a>';
      }).join(' · ') + '</p>';
    }
    var rel = relatedInSection(sid, d, doc);
    if (rel.length) {
      h += '<p class="sub">' + esc(t.relatedMore) + '</p><div class="toc-list">' + rel.map(function (x) {
        return '<a class="toc-link" href="#/d/' + sid + '/' + x.id + '/definition">' + esc(dName(x)) + '</a>';
      }).join('') + '</div>';
    }
    return h ? '<div class="card related-card"><h3>' + esc(t.relatedTitle) + '</h3>' + h + '</div>' : '';
  }

  function viewDisease(sid, did, tab) {
    var t = T();
    var doc = S.sections[sid];
    var d = findDisease(sid, did);
    if (!doc) return topbar(t.disease, '#/s/' + sid) + '<div class="empty">' + esc(t.loading) + '</div>' + bottomNav('');
    if (!d) {
      var nfHash = '#/s/' + encodeURIComponent(sid);
      return topbar(t.notFoundTitle, nfHash) + '<div class="empty nf"><div class="nf-ic">🔎</div><h3>' + esc(t.notFoundTitle) + '</h3><p>' + esc(t.notFoundBody.replace('{id}', did)) + '</p><button onclick="Batinah.go(\'' + esc(nfHash) + '\')">' + esc(t.backToSection) + '</button></div>' + bottomNav('');
    }
    if (TABS.map(function (x) { return x.id; }).indexOf(tab) < 0) tab = 'definition';
    var imgs = imagesFor(sid, d.id);
    if (tab === 'images' && S.images[sid] !== undefined && !imgs.length) tab = 'definition';
    var html = topbar(dName(d), '#/s/' + sid);
    html += '<div class="crumbs"><a onclick="Batinah.go(\'#/\')">' + esc(t.home) + '</a> / <a onclick="Batinah.go(\'#/s/' + sid + '\')">' + esc(secName(doc.section)) + '</a> / ' + esc(dName(d)) + '</div>';
    html += '<div class="d-head"><h2 class="d-title">' + esc(dName(d)) + '</h2><button class="icon-btn share-btn" onclick="Batinah.share(\'' + esc(sid) + '\',\'' + esc(d.id) + '\')" aria-label="' + esc(t.share) + '" title="' + esc(t.share) + '">🔗</button></div>';
    if (dSub(d)) html += '<p class="d-en">' + esc(dSub(d)) + '</p>';
    if (d.model3d && has3d(sid, d.id)) html += '<a class="btn-3d" href="' + esc(href3d(d, sid, tab)) + '"><span class="ic">🧬</span><span class="t"><b>' + esc(t.view3d) + '</b><small>' + esc(t.view3dNote) + '</small></span><span class="arr">' + rowArrow() + '</span></a>';
    html += studyControl(sid, d);
    html += langCard();
    html += tocCard(d, sid, tab);
    if (d.source) html += '<div class="source-note">' + esc(t.source) + esc(d.source) + '</div>';
    if (!d.complete) html += '<div class="card cream"><b>' + esc(t.emptyTplTitle) + '</b> ' + esc(t.emptyTplBody) + '</div>';
    html += '<div class="tabs">';
    var showImagesTab = imgs.length > 0 || (S.images[sid] === undefined && tab === 'images');
    TABS.forEach(function (x) {
      if (x.id === 'images' && !showImagesTab) return;
      html += '<button class="tab ' + (x.id === tab ? 'on' : '') + '" onclick="Batinah.go(\'#/d/' + sid + '/' + d.id + '/' + x.id + '\')">' + esc(tabLabel(x)) + '</button>';
    });
    html += '</div>';
    html += tabContent(d, tab, sid);
    html += relatedCard(sid, d, doc);
    // Notes
    var nkey = sid + '/' + d.id;
    var note = S.notes[nkey] || '';
    html += '<div class="card"><h3>' + esc(t.noteTitle) + '</h3><textarea class="note-area" placeholder="' + esc(t.notePh) + '" oninput="Batinah.saveNote(\'' + sid + '\',\'' + d.id + '\',this.value)">' + esc(note) + '</textarea></div>';
    // Previous / next
    var idx = doc.diseases.indexOf(d);
    html += '<div class="disease-foot">';
    html += idx > 0 ? '<button onclick="Batinah.go(\'#/d/' + sid + '/' + doc.diseases[idx - 1].id + '\')">' + esc(t.prev) + '</button>' : '<button disabled>' + esc(t.prev) + '</button>';
    html += idx < doc.diseases.length - 1 ? '<button onclick="Batinah.go(\'#/d/' + sid + '/' + doc.diseases[idx + 1].id + '\')">' + esc(t.next) + '</button>' : '<button disabled>' + esc(t.next) + '</button>';
    html += '</div>' + bottomNav('');
    return html;
  }

  // legacy full-text search (used only if the search index is unavailable)
  function rawText(v) {
    var out = [];
    (function walk(x) {
      if (x == null) return;
      if (typeof x === 'string') { out.push(x); return; }
      if (Array.isArray(x)) { for (var i = 0; i < x.length; i++) walk(x[i]); return; }
      if (typeof x === 'object') { Object.keys(x).forEach(function (k) { walk(x[k]); }); }
    })(v);
    return out.join(' ');
  }
  function searchAll(q) {
    var nq = norm(q), res = [];
    if (!nq) return res;
    if (!S.index) return res;
    S.index.sections.forEach(function (s) {
      var doc = S.sections[s.id];
      if (!doc) return;
      var rawList = S.raw[s.id] && S.raw[s.id].diseases ? S.raw[s.id].diseases : null;
      doc.diseases.forEach(function (d, i) {
        var rd = (rawList && rawList[i] && rawList[i].id === d.id) ? rawList[i] : null;
        var hit = { sid: s.id, d: d, where: '', snippet: '' };
        var names = norm(rawText([(rd || {}).name, (rd || {}).name_en, d.name, d.name_en]));
        if (names.indexOf(nq) >= 0) { hit.where = 'name'; res.push(hit); return; }
        if (!d.complete) return;
        var txt = rd ? rawText(rd) : diseaseText(d);
        var pos = norm(txt).indexOf(nq);
        if (pos >= 0) {
          hit.where = 'content';
          var start = Math.max(0, pos - 35);
          hit.snippet = txt.slice(start, pos + nq.length + 60);
          res.push(hit);
        }
      });
    });
    return res;
  }
  function viewSearch(q) {
    var t = T();
    var html = topbar(t.search, '#/') + searchBar(q) + bottomNav('search');
    if (!q) return html + '<div class="empty">' + esc(t.searchHint) + '</div>';
    if (!S.index) return html + '<div class="empty">' + esc(t.loadingSearch) + '</div>';
    if (S.searchState === 3) {
      // index unavailable: fall back to the old full-text path
      if (S.index.sections.some(function (s) { return !S.sections[s.id]; })) {
        return html + '<div class="empty">' + esc(t.loadingSearch) + '</div>';
      }
      var res0 = searchAll(q);
      if (!res0.length) return html + '<div class="empty">' + esc(t.noResults.replace('{q}', q)) + '</div>';
      html += '<p class="source-note">' + esc(resultsLabel(res0.length)) + '</p><div class="list">';
      res0.forEach(function (r) {
        var wl = r.where === 'name' ? t.whereName : t.whereContent;
        html += '<button class="disease-row srch-hit" onclick="Batinah.go(\'#/d/' + r.sid + '/' + r.d.id + '\')"><span class="t"><b>' + esc(dName(r.d)) + '</b><small>' + esc(secLabelById(r.sid)) + ' · ' + esc(wl) + (r.d.complete ? '' : esc(t.emptySuffix)) + '</small>' + (r.snippet ? '<small>' + esc(r.snippet) + '…</small>' : '') + '</span><span class="arr">' + rowArrow() + '</span></button>';
      });
      return html + '</div>';
    }
    if (S.searchState !== 2) return html + '<div class="empty">' + esc(t.loadingSearch) + '</div>';
    var res = searchIndexFor(q);
    if (!res.length) return html + '<div class="empty">' + esc(t.noResults.replace('{q}', q)) + '</div>';
    html += '<p class="source-note">' + esc(resultsLabel(res.length)) + '</p><div class="list">';
    res.forEach(function (r) {
      var wl = r.where === 'name' ? t.whereName : t.whereContent;
      var nm = isAr() ? (r.ar || r.en) : (r.en || r.ar);
      var sub = isAr() ? (r.en || '') : (r.ar || '');
      html += '<button class="disease-row srch-hit" onclick="Batinah.go(\'#/d/' + r.sid + '/' + r.did + '\')"><span class="t"><b>' + esc(nm) + '</b><small>' + esc(secLabelById(r.sid)) + ' · ' + esc(wl) + (sub ? ' · ' + esc(sub) : '') + '</small>' + (r.snippet ? '<small>' + esc(r.snippet) + '…</small>' : '') + '</span><span class="arr">' + rowArrow() + '</span></button>';
    });
    return html + '</div>';
  }
  function viewNotes() {
    var t = T();
    var html = topbar(t.myNotes, '#/') + bottomNav('notes');
    var keys = Object.keys(S.notes).filter(function (k) { return S.notes[k] && S.notes[k].trim(); });
    if (!keys.length) return html + '<div class="empty">' + esc(t.noNotes) + '</div>';
    html += '<div class="list">';
    keys.forEach(function (k) {
      var p = k.split('/'), sid = p[0], did = p[1];
      var d = findDisease(sid, did);
      var name = d ? dName(d) : did;
      html += '<button class="disease-row" onclick="Batinah.go(\'#/d/' + sid + '/' + did + '\')"><span class="t"><b>' + esc(name) + '</b><small>' + esc(S.notes[k].slice(0, 120)) + '</small></span><span class="arr">' + rowArrow() + '</span></button>';
    });
    return html + '</div>';
  }

  function viewStats() {
    var t = T();
    var html = topbar(t.statsTitle, '#/') + bottomNav('stats');
    var qn = 0, qok = 0;
    Object.keys(S.quiz).forEach(function (k) { qn += S.quiz[k].n || 0; qok += S.quiz[k].ok || 0; });
    var due = dueCards();
    html += '<div class="stat-grid">' +
      '<div class="card stat-box"><b>' + num(studiedTotal('')) + '</b><small>' + esc(t.statsStudied) + '</small></div>' +
      '<div class="card stat-box"><b>' + num(masteredTotal('')) + '</b><small>' + esc(t.statsMastered) + '</small></div>' +
      '<div class="card stat-box"><b>' + num(qn) + '</b><small>' + esc(t.statsQuiz) + '</small></div>' +
      '<div class="card stat-box"><b>' + (qn ? num(Math.round(100 * qok / qn)) + '%' : '—') + '</b><small>' + esc(t.statsAccuracy) + '</small></div>' +
      '<div class="card stat-box"><b>' + num(due.length) + '</b><small>' + esc(t.statsDue) + '</small></div>' +
      '</div>';
    if (!S.index) return html;
    if (!studiedTotal('') && !qn) html += '<div class="empty">' + esc(t.statsNoneYet) + '</div>';
    var wrong = [];
    Object.keys(S.quiz).forEach(function (k) {
      var bad = wrongCount(k); if (!bad) return;
      var pr = k.split('/'), c = S.srs[k] || {};
      wrong.push({ sid: pr[0], did: pr[1], nm: isAr() ? (c.ar || c.en || pr[1]) : (c.en || c.ar || pr[1]), bad: bad, n: S.quiz[k].n || 0 });
    });
    if (wrong.length) {
      html += '<h3 class="h3">' + esc(t.statsWeak) + ' (' + num(wrong.length) + ')</h3>';
      wrong.forEach(function (w) {
        html += '<button class="disease-row" onclick="Batinah.go(\'#/d/' + w.sid + '/' + w.did + '/mcq\')"><span class="num">' + num(w.bad) + '</span><span class="t"><b>' + esc(w.nm) + '</b><small>' + esc(secLabelById(w.sid)) + ' · ' + num(w.bad) + ' ' + esc(t.wrongCount) + ' / ' + num(w.n) + ' ' + esc(t.questionsWord) + '</small></span><span class="arr">' + rowArrow() + '</span></button>';
      });
    }
    html += '<h3 class="h3">' + esc(t.statsSections) + '</h3>';
    S.index.sections.forEach(function (s) {
      var n = studiedTotal(s.id), m = masteredTotal(s.id);
      html += '<div class="card prog-row"><div class="rowline"><span>' + esc(secName(s)) + '</span><span class="sub">' + num(n) + ' / ' + num(s.count) + '</span></div><div class="bar"><span style="width:' + Math.round(100 * n / Math.max(1, s.count)) + '%"></span></div><small class="sub">' + esc(t.statsMastered) + ': ' + num(m) + '</small></div>';
    });
    html += '<div class="card"><h3>' + esc(t.exportData) + '</h3><div class="steps"><button class="chip" onclick="Batinah.exportData()">' + esc(t.exportData) + '</button>' +
      '<label class="chip file-btn">' + esc(t.importData) + '<input type="file" accept="application/json" onchange="Batinah.importFile(this)"></label></div></div>';
    return html;
  }

  function viewAbout() {
    var t = T();
    var html = topbar(t.aboutTitle, '#/') + bottomNav('');
    html += '<div class="card"><p>' + esc(t.aboutBody) + '</p></div>';
    html += '<div class="card"><h3>' + esc(t.aboutSources) + '</h3><p>' + esc(t.aboutSourcesBody) + '</p></div>';
    html += '<div class="card"><h3>' + esc(t.aboutMethod) + '</h3><p>' + esc(t.aboutMethodBody) + '</p></div>';
    html += '<div class="card cream"><h3>' + esc(t.aboutDisclaimer) + '</h3><p>' + esc(t.aboutDisclaimerBody) + '</p></div>';
    html += '<div class="card"><h3>' + esc(t.aboutLicenses) + '</h3><p>' + esc(t.aboutLicensesBody) + '</p><p class="sub about-issue">' + esc(t.aboutReport) + ' <a href="https://github.com/htwma0-cmd/batinah/issues" target="_blank" rel="noopener">github.com/htwma0-cmd/batinah</a></p></div>';
    return html;
  }

  function render() {
    var app = $('app');
    if (!app) return;
    var t = T();
    S.route = parseHash();
    var r = S.route, html = '';
    if (r.view === 'section') {
      html = viewSection(r.sid);
      if (!S.sections[r.sid]) loadSection(r.sid).then(render).catch(function () { $('app').innerHTML = topbar(t.error, '#/') + '<div class="empty">' + esc(t.loadSectionError) + '</div>'; });
    } else if (r.view === 'disease') {
      html = viewDisease(r.sid, r.did, r.tab);
      if (!S.sections[r.sid]) loadSection(r.sid).then(render).catch(function () { $('app').innerHTML = topbar(t.error, '#/') + '<div class="empty">' + esc(t.loadSectionError) + '</div>'; });
      if (S.images[r.sid] === undefined) loadImages(r.sid).then(function () { var rr = parseHash(); if (rr.view === 'disease' && rr.sid === r.sid) render(); });
      var d3 = findDisease(r.sid, r.did);
      if (d3 && d3.model3d && S.anim3d[r.sid] === undefined) loadAnim3d(r.sid).then(function (ids) { if (!ids) return; var rr = parseHash(); if (rr.view === 'disease' && rr.sid === r.sid && rr.did === r.did) render(); });
      if (S.aliases === undefined) loadAliases().then(function () { var rr = parseHash(); if (rr.view === 'disease' && rr.sid === r.sid && rr.did === r.did) render(); });
      if (d3) { S.last = { hash: '#/d/' + r.sid + '/' + r.did + '/' + r.tab, sid: r.sid, did: r.did, en: d3.name_en || '', ar: d3.name || '', at: Date.now() }; lsSet('batinah.last', S.last); }
    } else if (r.view === 'search') {
      html = viewSearch(r.q);
      if (r.q) {
        if (S.searchState === 0) loadSearchIndex().then(function () { if (parseHash().view === 'search') render(); });
        else if (S.searchState === 3 && S.index && S.index.sections.some(function (s) { return !S.sections[s.id]; })) loadAllSections().then(function () { if (parseHash().view === 'search') render(); });
      }
    } else if (r.view === 'notes') {
      html = viewNotes();
      if (S.index && S.index.sections.some(function (s) { return !S.sections[s.id]; })) loadAllSections().then(function () { if (parseHash().view === 'notes') render(); });
    } else if (r.view === 'stats') {
      html = viewStats();
    } else if (r.view === 'about') {
      html = viewAbout();
    } else {
      html = viewHome();
    }
    app.innerHTML = html;
    // scroll: keep position after answering a quiz; restore the saved position when coming back to a page
    var key = routeKey(S.route), changed = key !== S.curKey;
    S.curKey = key;
    var keepY = keepScrollTo;
    keepScrollTo = null;
    if (keepY == null) keepY = (changed && S.scrollMem[key]) ? S.scrollMem[key] : 0;
    try { window.scrollTo(0, keepY); } catch (e) {}
    try {
      var tabsEl = app.querySelector ? app.querySelector('.tabs') : null;
      if (tabsEl) {
        if (tabsEl.scrollWidth > tabsEl.clientWidth + 2) {
          tabsEl.classList.add('scrollable');
          var onTab = tabsEl.querySelector('.tab.on');
          if (onTab) tabsEl.scrollLeft = Math.max(0, onTab.offsetLeft - (tabsEl.clientWidth - onTab.offsetWidth) / 2);
        }
      }
    } catch (e) {}
  }

  var keepScrollTo = null;

  var toastTimer = null;
  function toast(msg, hold) {
    try {
      var t = $('toast');
      if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
      t.textContent = msg; t.className = 'toast show';
      clearTimeout(toastTimer);
      if (!hold) toastTimer = setTimeout(function () { t.className = 'toast'; }, 1600);
    } catch (e) {}
  }

  var LB = null;
  function lbRender() {
    if (!LB) { var x0 = $('lightbox'); if (x0 && x0.parentNode) x0.parentNode.removeChild(x0); return; }
    var t = T();
    var imgs = imagesFor(LB.sid, LB.did);
    var im = imgs[LB.i];
    if (!im) { LB = null; var x1 = $('lightbox'); if (x1 && x1.parentNode) x1.parentNode.removeChild(x1); return; }
    var cap = imgCaption(im);
    var meta = '';
    if (im.credit) meta += esc(t.imgCredit) + esc(im.credit) + ' · ';
    if (im.license) {
      if (im.licenseUrl) meta += '<a href="' + esc(im.licenseUrl) + '" target="_blank" rel="noopener">' + esc(im.license) + '</a>';
      else meta += esc(t.imgLicense) + esc(im.license);
    }
    if (im.page) meta += (meta ? ' · ' : '') + '<a href="' + esc(im.page) + '" target="_blank" rel="noopener">' + esc(t.imgSource) + '</a>';
    var nav = imgs.length > 1
      ? '<button class="lb-nav prev" onclick="Batinah.lightboxStep(-1)" aria-label="' + esc(t.imgPrev) + '">' + esc(t.imgPrev) + '</button><button class="lb-nav next" onclick="Batinah.lightboxStep(1)" aria-label="' + esc(t.imgNext) + '">' + esc(t.imgNext) + '</button>'
      : '';
    var el = $('lightbox');
    if (!el) { el = document.createElement('div'); el.id = 'lightbox'; el.setAttribute('role', 'dialog'); document.body.appendChild(el); }
    el.className = 'lb open';
    el.innerHTML = '<div class="lb-back" onclick="Batinah.lightboxClose()"></div>' +
      '<div class="lb-inner"><button class="lb-close" onclick="Batinah.lightboxClose()" aria-label="' + esc(t.imgClose) + '">✕</button>' +
      '<img class="lb-img" src="' + esc(im.thumb) + '" alt="' + esc(cap) + '">' +
      '<div class="lb-bar"><div class="lb-cap">' + esc(cap) + '</div><div class="lb-meta">' + meta + '</div>' +
      '<div class="lb-count">' + num(LB.i + 1) + ' / ' + num(imgs.length) + '</div></div>' + nav + '</div>';
  }

  function buildExport() {
    return { app: 'batinah', version: APP_VER, at: new Date().toISOString(), notes: S.notes, picks: S.picks, study: S.study, quiz: S.quiz, srs: S.srs };
  }
  function applyImport(data) {
    if (!data || typeof data !== 'object' || (data.app && data.app !== 'batinah')) return false;
    if (data.notes && typeof data.notes === 'object') { S.notes = data.notes; lsSet('batinah.notes', S.notes); }
    if (data.picks && typeof data.picks === 'object') { S.picks = data.picks; lsSet('batinah.picks', S.picks); }
    if (data.study && typeof data.study === 'object') { S.study = data.study; lsSet('batinah.study', S.study); }
    if (data.quiz && typeof data.quiz === 'object') { S.quiz = data.quiz; lsSet('batinah.quiz', S.quiz); }
    if (data.srs && typeof data.srs === 'object') { S.srs = data.srs; lsSet('batinah.srs', S.srs); }
    return true;
  }

  var API = {
    go: go,
    lightbox: function (sid, did, i) { LB = { sid: sid, did: did, i: i }; lbRender(); },
    lightboxClose: function () { LB = null; lbRender(); },
    lightboxStep: function (d) {
      if (!LB) return;
      var imgs = imagesFor(LB.sid, LB.did);
      if (imgs.length < 2) return;
      LB.i = (LB.i + d + imgs.length) % imgs.length;
      lbRender();
    },
    getLang: function () { return S.lang; },
    setLang: function (l) {
      var n = (l === 'ar') ? 'ar' : 'en';
      if (n === S.lang) return;
      S.lang = n;
      try { localStorage.setItem(LANG_KEY, n); } catch (e) {}
      applyLang();
      relocalize();
      render();
    },
    toggleLang: function () { API.setLang(isAr() ? 'en' : 'ar'); },
    toggleTheme: function () {
      S.theme = S.theme === 'dark' ? 'light' : 'dark';
      lsSet('batinah.theme', S.theme);
      try { document.documentElement.setAttribute('data-theme', S.theme); } catch (e) {}
      render();
    },
    doSearch: function () {
      var el = $('q');
      var q = el ? el.value.trim() : '';
      go('#/search/' + encodeURIComponent(q));
    },
    pick: function (sid, did, qi, oi) {
      S.picks[sid + '/' + did + ':' + qi] = oi;
      lsSet('batinah.picks', S.picks);
      var d = S.sections[sid] ? findDisease(sid, did) : null;
      var q = d && d.mcq ? d.mcq[qi] : null;
      if (q) recordAnswer(sid, did, oi === q.answer);
      try { keepScrollTo = window.scrollY || window.pageYOffset || 0; } catch (e) { keepScrollTo = 0; }
      render();
    },
    saveNote: function (sid, did, val) {
      var k = sid + '/' + did;
      if (val && val.trim()) S.notes[k] = val; else delete S.notes[k];
      lsSet('batinah.notes', S.notes);
    },
    setStudy: function (sid, did, st) {
      setStudy(sid, did, st);
      render();
    },
    share: function (sid, did) {
      var url = '';
      try { var tab = (S.route && S.route.tab) || 'definition'; url = location.href.split('#')[0] + '#/d/' + sid + '/' + did + '/' + tab; } catch (e) {}
      var t = T();
      var fallback = function () {
        try {
          if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(function () { toast(t.linkCopied); }, function () { toast(url); });
            return;
          }
        } catch (e) {}
        try {
          var ta = document.createElement('textarea'); ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
          var ok = document.execCommand && document.execCommand('copy'); document.body.removeChild(ta); toast(ok ? t.linkCopied : url);
        } catch (e) { toast(url); }
      };
      try {
        if (typeof navigator !== 'undefined' && navigator.share) {
          navigator.share({ title: dName(findDisease(sid, did) || {}), url: url }).then(function () {}, function (err) { if (!err || err.name !== 'AbortError') fallback(); });
          return;
        }
      } catch (e) {}
      fallback();
    },
    exportData: function () {
      var json = JSON.stringify(buildExport());
      try {
        var blob = new Blob([json], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'batinah-data-' + new Date().toISOString().slice(0, 10) + '.json';
        a.click();
        toast(T().exportDone);
      } catch (e) { toast(T().exportFail); }
    },
    importFile: function (input) {
      try {
        var f = input && input.files && input.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function () {
          var ok = false;
          try { ok = applyImport(JSON.parse(rd.result)); } catch (e) { ok = false; }
          toast(ok ? T().importDone : T().importFail);
          if (ok) render();
        };
        rd.readAsText(f);
      } catch (e) { toast(T().importFail); }
    },
    importDataText: function (text) { try { var ok = applyImport(JSON.parse(text)); if (ok) render(); return ok; } catch (e) { return false; } },
    buildExport: buildExport,
    downloadSection: function (sid) {
      var t = T();
      if (S.downloading[sid]) return;
      S.downloading[sid] = true;
      try {
        if (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.controller) {
          toast(t.dlWorking, true);
          navigator.serviceWorker.controller.postMessage({ type: 'cache-section', sid: sid });
        } else {
          toast(t.dlFail);
        }
      } catch (e) { toast(t.dlFail); }
      setTimeout(function () { S.downloading[sid] = false; }, 4000);
    },
    dueCards: dueCards, studiedTotal: studiedTotal, masteredTotal: masteredTotal, studyState: studyState,
    state: S, searchAll: searchAll, searchIndexFor: searchIndexFor, diseaseText: diseaseText, norm: norm, TABS: TABS,
    __renderHTML: function () { render(); return $('app') ? $('app').innerHTML : ''; }
  };

  function boot() {
    S.lang = getLang();
    applyLang();
    S.notes = lsGet('batinah.notes', {}) || {};
    S.picks = lsGet('batinah.picks', {}) || {};
    S.study = lsGet('batinah.study', {}) || {};
    S.quiz = lsGet('batinah.quiz', {}) || {};
    S.srs = lsGet('batinah.srs', {}) || {};
    S.last = lsGet('batinah.last', null);
    S.scrollMem = lsGet('batinah.scroll', {}) || {};
    S.theme = lsGet('batinah.theme', null);
    if (!S.theme) {
      S.theme = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    }
    try { document.documentElement.setAttribute('data-theme', S.theme); } catch (e) {}
    if (window.addEventListener) window.addEventListener('hashchange', render);
    if (window.addEventListener) window.addEventListener('pageshow', function (e) { if (e && e.persisted) API.setLang(getLang()); });
    if (document.addEventListener) document.addEventListener('keydown', function (e) {
      if (!LB) return;
      if (e.key === 'Escape') API.lightboxClose();
      else if (e.key === 'ArrowRight') API.lightboxStep(isAr() ? -1 : 1);
      else if (e.key === 'ArrowLeft') API.lightboxStep(isAr() ? 1 : -1);
    });
    try {
      if (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.addEventListener) {
        navigator.serviceWorker.addEventListener('message', function (e) {
          var d = e && e.data;
          if (d && d.type === 'cached-section') { S.downloading[d.sid] = false; toast(d.ok ? T().dlDone : T().dlFail); }
        });
      }
    } catch (e) {}
    function start() {
      render();
      loadIndex().then(function () {
        render();
      }).catch(function () {
        if ($('app')) $('app').innerHTML = topbar(T().appName, null) + '<div class="empty">' + esc(T().loadDataError) + '</div>';
      });
    }
    start();
    if ('serviceWorker' in navigator) {
      try { navigator.serviceWorker.register('./sw.js').catch(function () {}); } catch (e) {}
    }
  }

  if (typeof window !== 'undefined') window.Batinah = API;
  if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})();
