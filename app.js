/* تطبيق الباطنة — SPA بلا مكتبات، يعمل أوفلاين */
(function () {
  'use strict';

  var TABS = [
    { id: 'definition', label: 'تعريف' },
    { id: 'physiology', label: 'فسيولوجيا' },
    { id: 'symptoms', label: 'أعراض' },
    { id: 'exam', label: 'فحص' },
    { id: 'investigations', label: 'فحوص' },
    { id: 'ddx', label: 'تشخيص تفريقي' },
    { id: 'treatment', label: 'علاج' },
    { id: 'cases', label: 'حالات' },
    { id: 'mcq', label: 'امتحان' }
  ];
  var APP_VER = '1.0.0';
  var S = {
    index: null,
    sections: {},       // sid -> doc
    notes: {},
    picks: {},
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
  function loc(v) {
    if (Array.isArray(v)) return v.map(loc);
    if (v && typeof v === 'object') {
      var ks = Object.keys(v);
      if (ks.length && ks.every(function (k) { return k === 'ar' || k === 'en'; })) return v.ar || v.en || '';
      var r = {};
      ks.forEach(function (k) { r[k] = loc(v[k]); });
      return r;
    }
    return v;
  }
  function loadSection(sid) {
    if (S.sections[sid]) return Promise.resolve(S.sections[sid]);
    return fetchJson('./data/' + sid + '.json').then(function (d) { d.diseases = (d.diseases || []).map(loc); S.sections[sid] = d; return d; });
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
    var html = '<div class="topbar">';
    if (backHash) html += '<button class="icon-btn" onclick="Batinah.go(\'' + backHash + '\')" aria-label="رجوع">→</button>';
    else html += '<div class="brand-dot">ب</div>';
    html += '<h1>' + esc(title) + '</h1>';
    html += '<button class="icon-btn" onclick="Batinah.toggleTheme()" aria-label="الوضع الليلي">' + (S.theme === 'dark' ? '☀️' : '🌙') + '</button>';
    if (actions) html += actions;
    html += '</div>';
    return html;
  }
  function bottomNav(active) {
    function b(id, ico, label, hash) {
      return '<button class="' + (active === id ? 'on' : '') + '" onclick="Batinah.go(\'' + hash + '\')"><span class="ico">' + ico + '</span>' + label + '</button>';
    }
    return '<nav class="bottom-nav">' + b('home', '🏠', 'الرئيسية', '#/') + b('search', '🔍', 'بحث', '#/search') + b('notes', '📝', 'ملاحظاتي', '#/notes') + '</nav>';
  }
  function searchBar(q) {
    return '<div class="searchbar"><input id="q" type="search" placeholder="ابحث عن مرض، عرض، دواء، فحص…" value="' + esc(q || '') + '" onkeydown="if(event.key===\'Enter\')Batinah.doSearch()"><button onclick="Batinah.doSearch()">بحث</button></div>';
  }

  function viewHome() {
    if (!S.index) return topbar('الباطنة', null) + '<div class="empty">جارٍ التحميل…</div>' + bottomNav('home');
    var secs = S.index.sections;
    var total = 0, comp = 0;
    secs.forEach(function (s) { total += s.count; comp += s.complete_count; });
    var html = topbar('الباطنة', null) + searchBar('');
    html += '<div class="hero"><h2>الباطنة</h2><p>١٣ قسماً وأمراضها بقوالب موحّدة: تعريف · فسيولوجيا · أعراض · فحص · فحوص · تشخيص تفريقي · علاج · حالات · امتحان</p>' +
      '<div class="stats"><div class="stat"><b>' + ar(secs.length) + '</b>قسماً</div><div class="stat"><b>' + ar(total) + '</b>عنوان مرض</div><div class="stat"><b>' + ar(comp) + '</b>مرضاً مكتملاً</div></div></div>';
    html += '<div class="section-grid">';
    secs.forEach(function (s) {
      var badge = s.complete_count > 0
        ? '<span class="badge ok">مكتمل: ' + ar(s.complete_count) + '</span>'
        : '<span class="badge wait">قالب فارغ</span>';
      html += '<button class="sec-card" onclick="Batinah.go(\'#/s/' + s.id + '\')"><span class="ic">' + s.icon + '</span><h3>' + esc(s.name) + '</h3><p>' + esc(s.desc) + '</p><div class="meta">' + ar(s.count) + ' مرضاً ' + badge + '</div></button>';
    });
    html += '</div>' + bottomNav('home');
    return html;
  }

  function viewSection(sid) {
    var doc = S.sections[sid];
    if (!doc) return topbar('القسم', '#/') + '<div class="empty">جارٍ التحميل…</div>' + bottomNav('');
    var html = topbar(doc.section.name, '#/') + '<div class="crumbs"><a onclick="Batinah.go(\'#/\')">الرئيسية</a> / ' + esc(doc.section.name) + '</div>';
    html += '<p class="source-note">' + esc(doc.section.desc) + ' — ' + ar(doc.count) + ' عنواناً · ' + ar(doc.complete_count) + ' مكتمل</p>';
    html += '<div class="list">';
    doc.diseases.forEach(function (d, i) {
      var badge = d.complete ? '<span class="badge ok">مكتمل</span>' : '<span class="badge wait">فارغ</span>';
      html += '<button class="disease-row" onclick="Batinah.go(\'#/d/' + sid + '/' + d.id + '\')"><span class="num">' + ar(i + 1) + '</span><span class="t"><b>' + esc(d.name) + '</b><small>' + esc(d.name_en) + '</small></span>' + badge + '<span class="arr">‹</span></button>';
    });
    html += '</div>' + bottomNav('');
    return html;
  }

  function tabContent(d, tab) {
    if (tab === 'definition') {
      if (!d.definition) return '<div class="empty">التعريف لم يُملأ بعد.</div>';
      return '<div class="card"><h3>التعريف</h3><p>' + esc(d.definition) + '</p></div>';
    }
    if (tab === 'physiology' || tab === 'symptoms') {
      var arr = d[tab] || [];
      if (!arr.length) return '<div class="empty">' + (tab === 'physiology' ? 'الفسيولوجيا' : 'الأعراض') + ' لم تُملأ بعد.</div>';
      var h = '<div class="card"><h3>' + (tab === 'physiology' ? 'الفسيولوجيا والفيزيوباثولوجيا' : 'الأعراض') + '</h3><ul>';
      arr.forEach(function (x) { h += '<li>' + esc(x) + '</li>'; });
      return h + '</ul></div>';
    }
    if (tab === 'exam' || tab === 'investigations' || tab === 'treatment') {
      var a2 = d[tab] || [];
      if (!a2.length) return '<div class="empty">هذا الحقل لم يُملأ بعد.</div>';
      var h2 = '';
      a2.forEach(function (x) {
        h2 += '<div class="card"><h3>' + esc(x.title) + '</h3><p>' + esc(x.text) + '</p></div>';
      });
      return h2;
    }
    if (tab === 'ddx') {
      var a3 = d.ddx || [];
      if (!a3.length) return '<div class="empty">التشخيص التفريقي لم يُملأ بعد.</div>';
      var h3 = '<div class="card"><h3>التشخيص التفريقي</h3><ul>';
      a3.forEach(function (x) { h3 += '<li><b>' + esc(x.name) + '</b> — ' + esc(x.why) + '</li>'; });
      return h3 + '</ul></div>';
    }
    if (tab === 'cases') {
      var a4 = d.cases || [];
      if (!a4.length) return '<div class="empty">الحالات لم تُملأ بعد.</div>';
      var h4 = '';
      a4.forEach(function (c) {
        h4 += '<div class="card"><h3>' + esc(c.title) + '</h3><div class="case-block"><b>القصة:</b> ' + esc(c.story) + '</div><div class="case-block"><b>الفحص والنتائج:</b> ' + esc(c.findings) + '</div><div class="case-block"><b>التشخيص:</b> ' + esc(c.dx) + '</div><div class="case-block"><b>الخطة:</b> ' + esc(c.plan) + '</div></div>';
      });
      return h4;
    }
    if (tab === 'mcq') {
      var a5 = d.mcq || [];
      if (!a5.length) return '<div class="empty">أسئلة الامتحان لم تُملأ بعد.</div>';
      var h5 = '';
      a5.forEach(function (q, qi) {
        var key = d.id + ':' + qi;
        var pick = S.picks[key];
        h5 += '<div class="card"><div class="quiz-q">' + ar(qi + 1) + '. ' + esc(q.q) + '</div>';
        (q.options || []).forEach(function (o, oi) {
          var cls = 'opt';
          if (pick != null) {
            if (oi === q.answer) cls += ' ok';
            else if (oi === pick) cls += ' bad';
          }
          h5 += '<button class="' + cls + '" onclick="Batinah.pick(\'' + esc(d.id) + '\',' + qi + ',' + oi + ')">' + esc(o) + '</button>';
        });
        if (pick != null) {
          h5 += '<div class="explain">' + (pick === q.answer ? '✅ إجابة صحيحة. ' : '❌ الإجابة الصحيحة: ' + esc(q.options[q.answer]) + '. ') + esc(q.explain) + '</div>';
        }
        h5 += '</div>';
      });
      return h5;
    }
    return '';
  }

  function viewDisease(sid, did, tab) {
    var doc = S.sections[sid];
    var d = findDisease(sid, did);
    if (!doc || !d) return topbar('المرض', '#/s/' + sid) + '<div class="empty">جارٍ التحميل…</div>' + bottomNav('');
    if (TABS.map(function (t) { return t.id; }).indexOf(tab) < 0) tab = 'definition';
    var html = topbar(d.name, '#/s/' + sid);
    html += '<div class="crumbs"><a onclick="Batinah.go(\'#/\')">الرئيسية</a> / <a onclick="Batinah.go(\'#/s/' + sid + '\')">' + esc(doc.section.name) + '</a> / ' + esc(d.name) + '</div>';
    html += '<h2 class="d-title">' + esc(d.name) + '</h2><p class="d-en">' + esc(d.name_en) + '</p>';
    if (d.source) html += '<div class="source-note">المصدر: ' + esc(d.source) + '</div>';
    if (!d.complete) html += '<div class="card cream"><b>قالب فارغ.</b> هذا المرض مسجّل بالعنوان فقط ولم يُملأ محتواه بعد — الحقول أدناه جاهزة للتعبئة حسب القالب الموحّد (data/_template.json).</div>';
    html += '<div class="tabs">';
    TABS.forEach(function (t) {
      html += '<button class="tab ' + (t.id === tab ? 'on' : '') + '" onclick="Batinah.go(\'#/d/' + sid + '/' + d.id + '/' + t.id + '\')">' + t.label + '</button>';
    });
    html += '</div>';
    html += tabContent(d, tab);
    // الملاحظات
    var nkey = sid + '/' + d.id;
    var note = S.notes[nkey] || '';
    html += '<div class="card"><h3>📝 ملاحظاتي</h3><textarea class="note-area" placeholder="اكتب ملاحظاتك عن هذا المرض (تُحفظ على جهازك)" oninput="Batinah.saveNote(\'' + sid + '\',\'' + d.id + '\',this.value)">' + esc(note) + '</textarea></div>';
    // السابق/التالي
    var idx = doc.diseases.indexOf(d);
    html += '<div class="disease-foot">';
    html += idx > 0 ? '<button onclick="Batinah.go(\'#/d/' + sid + '/' + doc.diseases[idx - 1].id + '\')">‹ السابق</button>' : '<button disabled>‹ السابق</button>';
    html += idx < doc.diseases.length - 1 ? '<button onclick="Batinah.go(\'#/d/' + sid + '/' + doc.diseases[idx + 1].id + '\')">التالي ›</button>' : '<button disabled>التالي ›</button>';
    html += '</div>' + bottomNav('');
    return html;
  }

  function searchAll(q) {
    var nq = norm(q), res = [];
    if (!nq) return res;
    if (!S.index) return res;
    S.index.sections.forEach(function (s) {
      var doc = S.sections[s.id];
      if (!doc) return;
      doc.diseases.forEach(function (d) {
        var hit = { sid: s.id, secName: s.name, d: d, where: '', snippet: '' };
        if (norm(d.name).indexOf(nq) >= 0 || norm(d.name_en).indexOf(nq) >= 0) { hit.where = 'الاسم'; res.push(hit); return; }
        if (!d.complete) return;
        var txt = diseaseText(d);
        var pos = norm(txt).indexOf(nq);
        if (pos >= 0) {
          hit.where = 'المحتوى';
          var start = Math.max(0, pos - 35);
          hit.snippet = txt.slice(start, pos + nq.length + 60);
          res.push(hit);
        }
      });
    });
    return res;
  }
  function viewSearch(q) {
    var html = topbar('البحث', '#/') + searchBar(q) + bottomNav('search');
    if (!q) return html + '<div class="empty">اكتب كلمة للبحث في كل الأقسام: اسم مرض، عرض، دواء أو فحص.</div>';
    if (!S.index || S.index.sections.some(function (s) { return !S.sections[s.id]; })) {
      return html + '<div class="empty">جارٍ تحميل الأقسام للبحث…</div>';
    }
    var res = searchAll(q);
    if (!res.length) return html + '<div class="empty">لا نتائج لـ «' + esc(q) + '».</div>';
    html += '<p class="source-note">' + ar(res.length) + ' نتيجة</p><div class="list">';
    res.forEach(function (r) {
      html += '<button class="disease-row srch-hit" onclick="Batinah.go(\'#/d/' + r.sid + '/' + r.d.id + '\')"><span class="t"><b>' + esc(r.d.name) + '</b><small>' + esc(r.secName) + ' · ' + esc(r.where) + (r.d.complete ? '' : ' · قالب فارغ') + '</small>' + (r.snippet ? '<small>' + esc(r.snippet) + '…</small>' : '') + '</span><span class="arr">‹</span></button>';
    });
    return html + '</div>';
  }
  function viewNotes() {
    var html = topbar('ملاحظاتي', '#/') + bottomNav('notes');
    var keys = Object.keys(S.notes).filter(function (k) { return S.notes[k] && S.notes[k].trim(); });
    if (!keys.length) return html + '<div class="empty">لا ملاحظات بعد. افتح أي مرض واكتب ملاحظتك في بطاقة «ملاحظاتي».</div>';
    html += '<div class="list">';
    keys.forEach(function (k) {
      var p = k.split('/'), sid = p[0], did = p[1];
      var d = findDisease(sid, did);
      var name = d ? d.name : did;
      html += '<button class="disease-row" onclick="Batinah.go(\'#/d/' + sid + '/' + did + '\')"><span class="t"><b>' + esc(name) + '</b><small>' + esc(S.notes[k].slice(0, 120)) + '</small></span><span class="arr">‹</span></button>';
    });
    return html + '</div>';
  }

  function render() {
    var app = $('app');
    if (!app) return;
    S.route = parseHash();
    var r = S.route, html = '';
    if (r.view === 'section') {
      html = viewSection(r.sid);
      if (!S.sections[r.sid]) loadSection(r.sid).then(render).catch(function () { $('app').innerHTML = topbar('خطأ', '#/') + '<div class="empty">تعذّر تحميل القسم.</div>'; });
    } else if (r.view === 'disease') {
      html = viewDisease(r.sid, r.did, r.tab);
      if (!S.sections[r.sid]) loadSection(r.sid).then(render).catch(function () { $('app').innerHTML = topbar('خطأ', '#/') + '<div class="empty">تعذّر تحميل القسم.</div>'; });
    } else if (r.view === 'search') {
      html = viewSearch(r.q);
      if (S.index) loadAllSections().then(function () { if (parseHash().view === 'search') render(); });
    } else if (r.view === 'notes') {
      html = viewNotes();
      if (S.index) loadAllSections().then(function () { if (parseHash().view === 'notes') render(); });
    } else {
      html = viewHome();
    }
    app.innerHTML = html;
    try { window.scrollTo(0, 0); } catch (e) {}
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.className = 'toast show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'toast'; }, 1600);
  }

  var API = {
    go: go,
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
    pick: function (did, qi, oi) {
      S.picks[did + ':' + qi] = oi;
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
    S.notes = lsGet('batinah.notes', {}) || {};
    S.theme = lsGet('batinah.theme', null);
    if (!S.theme) {
      S.theme = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    }
    try { document.documentElement.setAttribute('data-theme', S.theme); } catch (e) {}
    if (window.addEventListener) window.addEventListener('hashchange', render);
    function start() {
      render();
      loadIndex().then(function () {
        render();
        return loadAllSections();
      }).then(function () { render(); }).catch(function () {
        if ($('app')) $('app').innerHTML = topbar('الباطنة', null) + '<div class="empty">تعذّر تحميل بيانات التطبيق. تأكد من الاتصال أول مرة.</div>';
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
