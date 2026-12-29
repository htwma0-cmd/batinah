// One-off 1.1.1 fixes from the 1.1.0 QA report (SRS due today, share tab + clipboard, wrong-answer list, about link, progress label, sticky toast, image placeholder).
import fs from 'node:fs';
let s = fs.readFileSync('app.js', 'utf8');
let n = 0;
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 70)); s = s.replace(a, b); n++; };

rep(`var APP_VER = '1.1.0';`, `var APP_VER = '1.1.1';`);
rep(`var SRS_DAYS = [1, 3, 7, 14, 30];`, `var SRS_DAYS = [0, 1, 3, 7, 14, 30];`);

rep(`    share: function (sid, did) {
      var url = '';
      try { url = location.href.split('#')[0] + '#/d/' + sid + '/' + did + '/definition'; } catch (e) {}
      var t = T();
      try {
        if (typeof navigator !== 'undefined' && navigator.share) {
          navigator.share({ title: dName(findDisease(sid, did) || {}), url: url }).catch(function () {});
          return;
        }
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(function () { toast(t.linkCopied); }, function () { toast(t.shareFail); });
          return;
        }
      } catch (e) {}
      toast(url);
    },`, `    share: function (sid, did) {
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
    },`);

rep(`'</p><p class="sub">' + esc(t.aboutReport) + '</p></div>';`, `'</p><p class="sub about-issue">' + esc(t.aboutReport) + ' <a href="https://github.com/htwma0-cmd/batinah/issues" target="_blank" rel="noopener">github.com/htwma0-cmd/batinah</a></p></div>';`);

rep(`esc(t.offlineTitle) + ' — ' + num(stN)`, `esc(t.progress) + ' — ' + num(stN)`);

rep(`  function toast(msg) {
    try {
      var t = $('toast');
      if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
      t.textContent = msg; t.className = 'toast show';
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { t.className = 'toast'; }, 1600);
    } catch (e) {}
  }`, `  function toast(msg, hold) {
    try {
      var t = $('toast');
      if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
      t.textContent = msg; t.className = 'toast show';
      clearTimeout(toastTimer);
      if (!hold) toastTimer = setTimeout(function () { t.className = 'toast'; }, 1600);
    } catch (e) {}
  }`);

rep(`          toast(t.dlWorking);\n`, `          toast(t.dlWorking, true);\n`);

rep(`hi += '<button class="img-cell" onclick="Batinah.lightbox(\\'' + sid + '\\',\\'' + d.id + '\\',' + i + ')" title="' + esc(cap) + '"><img loading="lazy" src="' + esc(im.thumb) + '" alt="' + esc(t.imgAlt + cap) + '"></button>';`,
`hi += '<button class="img-cell loading" onclick="Batinah.lightbox(\\'' + sid + '\\',\\'' + d.id + '\\',' + i + ')" title="' + esc(cap) + '"><img loading="lazy" src="' + esc(im.thumb) + '" alt="' + esc(t.imgAlt + cap) + '" onload="this.parentNode.classList.remove(\\'loading\\')" onerror="this.parentNode.classList.remove(\\'loading\\');this.parentNode.classList.add(\\'failed\\')"></button>';`);

rep(`    if (!S.index) return html;
    if (!studiedTotal('') && !qn) html += '<div class="empty">' + esc(t.statsNoneYet) + '</div>';
    html += '<h3 class="h3">' + esc(t.statsSections) + '</h3>';`, `    if (!S.index) return html;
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
        html += '<button class="disease-row" onclick="Batinah.go(\\'#/d/' + w.sid + '/' + w.did + '/mcq\\')"><span class="num">' + num(w.bad) + '</span><span class="t"><b>' + esc(w.nm) + '</b><small>' + esc(secLabelById(w.sid)) + ' · ' + num(w.bad) + ' ' + esc(t.wrongCount) + ' / ' + num(w.n) + ' ' + esc(t.questionsWord) + '</small></span><span class="arr">' + rowArrow() + '</span></button>';
      });
    }
    html += '<h3 class="h3">' + esc(t.statsSections) + '</h3>';`);

fs.writeFileSync('app.js', s);
console.log('patched ' + n + ' blocks, ' + Buffer.byteLength(s) + ' bytes');
