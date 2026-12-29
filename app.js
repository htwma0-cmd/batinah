/* تطبيق الباطنة — SPA بلا مكتبات، يعمل أوفلاين */
/* Batinah SPA — English default UI with Arabic behind the AR / EN toggle (localStorage batinah_lang) */
(function () {
  'use strict';

  var APP_VER = '1.0.4';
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

  // English descriptions for the 13 sections (data/sections.json holds the Arabic desc only)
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

  var UI = {
    en: {
      appName: 'Batinah',
      appTitle: 'Batinah — Internal Medicine',
      brand: 'B',
      back: 'Back',
      darkMode: 'Dark mode',
      switchLang: 'التبديل إلى العربية',
      loading: 'Loading…',
      loadSectionError: 'Could not load the section.',
      loadDataError: 'Could not load the app data. Check your connection the first time.',
      section: 'Section',
      disease: 'Disease',
      error: 'Error',
      home: 'Home',
      search: 'Search',
      myNotes: 'My notes',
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
      view3dNote: 'Interactive model: rotate, split and scrub the disease stages'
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
      view3dNote: 'عارض تفاعلي: دوّر، فكّك الأجزاء وتابع مراحل المرض'
    }
  };

  var S = {
    lang: 'en',
    index: null,
    sections: {},       // sid -> localized doc
    raw: {},            // sid -> raw doc (kept so the language can switch without refetching)
    notes: {},
    picks: {},
    images: {},          // sid -> { disease id: [image records] }
    imagesPending: {},   // sid -> promise while loading
    anim3d: {},          // sid -> { disease id: 1 } from batinah3d/animations/<sid>.json
    anim3dPending: {},
    theme: null,
    loading: false,
    route: { view: 'loading' }
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ar(n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function T() { return UI[S.lang] || UI.en; }
  function isAr() { return S.lang === 'ar'; }
  function num(n) { return isAr() ? ar(n) : String(n); }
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
    if (isAr()) return ar(n) + ' نتيجة';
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
    return { view: 'home' };
  }
  function go(hash) {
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
  // Picks the active language inside every {en, ar} pair (falls back to the other language when one is missing)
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
  // Which diseases have a 3D animation file (batinah3d/animations/<sid>.json)
  function loadAnim3d(sid) {
    if (S.anim3d[sid]) return Promise.resolve(S.anim3d[sid]);
    if (S.anim3dPending[sid]) return S.anim3dPending[sid];
    S.anim3dPending[sid] = fetchJson('./batinah3d/animations/' + sid + '.json').then(function (a) {
      var ids = {};
      // an entry counts only when it can be shown: an organ and at least one stage
      if (a && a.diseases) Object.keys(a.diseases).forEach(function (k) { var x = a.diseases[k]; if (x && x.organ && x.stages && x.stages.length) ids[k] = 1; });
      S.anim3d[sid] = ids;
      return ids;
    }).catch(function () { delete S.anim3dPending[sid]; return null; }); // offline or missing: no button now, asked again on the next page
    return S.anim3dPending[sid];
  }
  function has3d(sid, did) {
    return !!(S.anim3d[sid] && Object.prototype.hasOwnProperty.call(S.anim3d[sid], did));
  }
  // The viewer gets the page to come back to (section/disease/tab) and the language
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
    return '<nav class="bottom-nav">' + b('home', '🏠', esc(t.home), '#/') + b('search', '🔍', esc(t.search), '#/search') + b('notes', '📝', esc(t.myNotes), '#/notes') + '</nav>';
  }
  function searchBar(q) {
    var t = T();
    return '<div class="searchbar"><input id="q" type="search" placeholder="' + esc(t.searchPh) + '" value="' + esc(q || '') + '" onkeydown="if(event.key===\'Enter\')Batinah.doSearch()"><button onclick="Batinah.doSearch()">' + esc(t.searchBtn) + '</button></div>';
  }
  // Language card shown on every disease page (the topbar toggle is always there too)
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
    html += '<div class="section-grid">';
    secs.forEach(function (s) {
      var badge = s.complete_count > 0
        ? '<span class="badge ok">' + esc(t.completeN) + num(s.complete_count) + '</span>'
        : '<span class="badge wait">' + esc(t.templateOnly) + '</span>';
      html += '<button class="sec-card" onclick="Batinah.go(\'#/s/' + s.id + '\')"><span class="ic">' + s.icon + '</span><h3>' + esc(secName(s)) + '</h3><p>' + esc(secDesc(s)) + '</p><div class="meta">' + esc(diseaseCountLabel(s.count)) + ' ' + badge + '</div></button>';
    });
    html += '</div>' + bottomNav('home');
    return html;
  }

  function viewSection(sid) {
    var t = T();
    var doc = S.sections[sid];
    if (!doc) return topbar(t.section, '#/') + '<div class="empty">' + esc(t.loading) + '</div>' + bottomNav('');
    var html = topbar(secName(doc.section), '#/') + '<div class="crumbs"><a onclick="Batinah.go(\'#/\')">' + esc(t.home) + '</a> / ' + esc(secName(doc.section)) + '</div>';
    html += '<p class="source-note">' + esc(secDesc(doc.section)) + ' — ' + num(doc.count) + ' ' + esc(t.entriesWord) + ' · ' + num(doc.complete_count) + ' ' + esc(t.completeWord) + '</p>';
    html += '<div class="list">';
    doc.diseases.forEach(function (d, i) {
      var badge = d.complete ? '<span class="badge ok">' + esc(t.badgeComplete) + '</span>' : '<span class="badge wait">' + esc(t.badgeEmpty) + '</span>';
      html += '<button class="disease-row" onclick="Batinah.go(\'#/d/' + sid + '/' + d.id + '\')"><span class="num">' + num(i + 1) + '</span><span class="t"><b>' + esc(dName(d)) + '</b><small>' + esc(dSub(d)) + '</small></span> ' + badge + '<span class="arr">' + rowArrow() + '</span></button>';
    });
    html += '</div>' + bottomNav('');
    return html;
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
        hi += '<button class="img-cell" onclick="Batinah.lightbox(\'' + sid + '\',\'' + d.id + '\',' + i + ')" title="' + esc(cap) + '"><img loading="lazy" src="' + esc(im.thumb) + '" alt="' + esc(t.imgAlt + cap) + '"></button>';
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
      var h5 = '';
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
    html += '<h2 class="d-title">' + esc(dName(d)) + '</h2>';
    if (dSub(d)) html += '<p class="d-en">' + esc(dSub(d)) + '</p>';
    if (d.model3d && has3d(sid, d.id)) html += '<a class="btn-3d" href="' + esc(href3d(d, sid, tab)) + '"><span class="ic">🧬</span><span class="t"><b>' + esc(t.view3d) + '</b><small>' + esc(t.view3dNote) + '</small></span><span class="arr">' + rowArrow() + '</span></a>';
    html += langCard();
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

  // every string inside a raw record, both languages — so the search matches English and Arabic whatever the UI language is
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
    if (!S.index || S.index.sections.some(function (s) { return !S.sections[s.id]; })) {
      return html + '<div class="empty">' + esc(t.loadingSearch) + '</div>';
    }
    var res = searchAll(q);
    if (!res.length) return html + '<div class="empty">' + esc(t.noResults.replace('{q}', q)) + '</div>';
    html += '<p class="source-note">' + esc(resultsLabel(res.length)) + '</p><div class="list">';
    res.forEach(function (r) {
      var whereLabel = r.where === 'name' ? t.whereName : t.whereContent;
      html += '<button class="disease-row srch-hit" onclick="Batinah.go(\'#/d/' + r.sid + '/' + r.d.id + '\')"><span class="t"><b>' + esc(dName(r.d)) + '</b><small>' + esc(secLabelById(r.sid)) + ' · ' + esc(whereLabel) + (r.d.complete ? '' : esc(t.emptySuffix)) + '</small>' + (r.snippet ? '<small>' + esc(r.snippet) + '…</small>' : '') + '</span><span class="arr">' + rowArrow() + '</span></button>';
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
    } else if (r.view === 'search') {
      html = viewSearch(r.q);
      if (S.index && S.index.sections.some(function (s) { return !S.sections[s.id]; })) loadAllSections().then(function () { if (parseHash().view === 'search') render(); });
    } else if (r.view === 'notes') {
      html = viewNotes();
      if (S.index && S.index.sections.some(function (s) { return !S.sections[s.id]; })) loadAllSections().then(function () { if (parseHash().view === 'notes') render(); });
    } else {
      html = viewHome();
    }
    app.innerHTML = html;
    // the scroll position is kept only when answering a quiz question (the card is re-rendered in place)
    var keepY = keepScrollTo;
    keepScrollTo = null;
    try { window.scrollTo(0, keepY != null ? keepY : 0); } catch (e) {}
    // the tab strip on a phone is wider than the screen: fade the edge and keep the open tab in view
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
  function toast(msg) {
    var t = $('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.className = 'toast show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'toast'; }, 1600);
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
      try { keepScrollTo = window.scrollY || window.pageYOffset || 0; } catch (e) { keepScrollTo = 0; }
      render();
    },
    saveNote: function (sid, did, val) {
      var k = sid + '/' + did;
      if (val && val.trim()) S.notes[k] = val; else delete S.notes[k];
      lsSet('batinah.notes', S.notes);
    },
    state: S, searchAll: searchAll, diseaseText: diseaseText, norm: norm, TABS: TABS,
    __renderHTML: function () { render(); return $('app') ? $('app').innerHTML : ''; }
  };

  function boot() {
    S.lang = getLang();
    applyLang();
    S.notes = lsGet('batinah.notes', {}) || {};
    S.picks = lsGet('batinah.picks', {}) || {};
    S.theme = lsGet('batinah.theme', null);
    if (!S.theme) {
      S.theme = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    }
    try { document.documentElement.setAttribute('data-theme', S.theme); } catch (e) {}
    if (window.addEventListener) window.addEventListener('hashchange', render);
    // back from the 3D viewer through the browser's page cache: take over a language changed there
    if (window.addEventListener) window.addEventListener('pageshow', function (e) { if (e && e.persisted) API.setLang(getLang()); });
    if (document.addEventListener) document.addEventListener('keydown', function (e) {
      if (!LB) return;
      if (e.key === 'Escape') API.lightboxClose();
      else if (e.key === 'ArrowRight') API.lightboxStep(isAr() ? -1 : 1);
      else if (e.key === 'ArrowLeft') API.lightboxStep(isAr() ? 1 : -1);
    });
    function start() {
      render();
      // first paint loads the section index only (a few KB); a section's full file is read when it is opened,
      // and the whole set is loaded only for search or the notes list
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
