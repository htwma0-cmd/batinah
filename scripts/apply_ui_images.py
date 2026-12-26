#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Apply the Batinah disease image gallery (Images tab + lightbox) to the app.

Idempotent: run from the repository root, `python3 scripts/apply_ui_images.py`.
Patches app.js, style.css, sw.js, README.md and tests/dom-test.mjs.
"""
import os
import re


def ensure(s, old, new, label):
    if new in s:
        return s
    if old not in s:
        raise SystemExit("anchor missing: " + label)
    return s.replace(old, new, 1)


def main():
    base = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    P = lambda *a: os.path.join(base, *a)

    # ---------- app.js ----------
    p = P("app.js")
    s = open(p, encoding="utf-8").read()
    s = ensure(s,
        "    { id: 'definition', ar: 'تعريف', en: 'Definition' },\n    { id: 'physiology', ar: 'فسيولوجيا', en: 'Physiology' },",
        "    { id: 'definition', ar: 'تعريف', en: 'Definition' },\n    { id: 'images', ar: 'صور', en: 'Images' },\n    { id: 'physiology', ar: 'فسيولوجيا', en: 'Physiology' },",
        "tabs")
    s = ensure(s,
        "      langCardTitle: 'Language',\n      langNote: 'Display language: English is the default; Arabic stays one tap away.'\n    },",
        "      langCardTitle: 'Language',\n      langNote: 'Display language: English is the default; Arabic stays one tap away.',\n"
        "      imagesLoading: 'Loading images…',\n      imagesEmpty: 'No images for this disease yet.',\n"
        "      imagesCount: '{n} free-licensed images · Wikimedia Commons',\n      imgCredit: 'Credit: ',\n"
        "      imgLicense: 'Licence: ',\n      imgSource: 'Source page',\n      imgClose: 'Close',\n"
        "      imgPrev: '‹ Previous',\n      imgNext: 'Next ›',\n      imgAlt: 'Medical image: '\n    },",
        "ui.en")
    s = ensure(s,
        "      langCardTitle: 'اللغة',\n      langNote: 'لغة العرض: الإنجليزية افتراضياً، والعربية بزر واحد.'\n    }",
        "      langCardTitle: 'اللغة',\n      langNote: 'لغة العرض: الإنجليزية افتراضياً، والعربية بزر واحد.',\n"
        "      imagesLoading: 'جارٍ تحميل الصور…',\n      imagesEmpty: 'لا صور لهذا المرض بعد.',\n"
        "      imagesCount: '{n} صورة برخصة حرة · ويكيميديا كومنز',\n      imgCredit: 'المصدر: ',\n"
        "      imgLicense: 'الرخصة: ',\n      imgSource: 'صفحة المصدر',\n      imgClose: 'إغلاق',\n"
        "      imgPrev: '‹ السابق',\n      imgNext: 'التالي ›',\n      imgAlt: 'صورة طبية: '\n    }",
        "ui.ar")
    s = ensure(s,
        "    notes: {},\n    picks: {},\n    theme: null,",
        "    notes: {},\n    picks: {},\n    images: {},          // sid -> { disease id: [image records] }\n    imagesPending: {},   // sid -> promise while loading\n    theme: null,",
        "state")
    s = ensure(s,
        "  function loadAllSections() {",
        "  function loadImages(sid) {\n"
        "    if (S.images[sid]) return Promise.resolve(S.images[sid]);\n"
        "    if (S.imagesPending[sid]) return S.imagesPending[sid];\n"
        "    S.imagesPending[sid] = fetchJson('./data/images/' + sid + '.json').then(function (m) {\n"
        "      S.images[sid] = (m && typeof m === 'object' && !Array.isArray(m)) ? m : {};\n"
        "      return S.images[sid];\n"
        "    }).catch(function () { S.images[sid] = {}; return S.images[sid]; });\n"
        "    return S.imagesPending[sid];\n"
        "  }\n"
        "  function imagesFor(sid, did) {\n"
        "    var m = S.images[sid] || {};\n"
        "    return m[did] || [];\n"
        "  }\n"
        "  function imgCaption(im) {\n"
        "    if (!im || !im.caption) return '';\n"
        "    return isAr() ? (im.caption.ar || im.caption.en || '') : (im.caption.en || im.caption.ar || '');\n"
        "  }\n\n"
        "  function loadAllSections() {",
        "loadImages")
    s = ensure(s,
        "  function tabContent(d, tab) {\n    var t = T();\n    if (tab === 'definition') {",
        "  function tabContent(d, tab, sid) {\n    var t = T();\n"
        "    if (tab === 'images') {\n"
        "      if (S.images[sid] === undefined) return '<div class=\"empty\">' + esc(t.imagesLoading) + '</div>';\n"
        "      var imgs = imagesFor(sid, d.id);\n"
        "      if (!imgs.length) return '<div class=\"empty\">' + esc(t.imagesEmpty) + '</div>';\n"
        "      var hi = '<p class=\"source-note\">' + esc(t.imagesCount.replace('{n}', num(imgs.length))) + '</p><div class=\"img-grid\">';\n"
        "      imgs.forEach(function (im, i) {\n"
        "        var cap = imgCaption(im);\n"
        "        hi += '<button class=\"img-cell\" onclick=\"Batinah.lightbox(\\'' + sid + '\\',\\'' + d.id + '\\',' + i + ')\" title=\"' + esc(cap) + '\"><img loading=\"lazy\" src=\"' + esc(im.thumb) + '\" alt=\"' + esc(t.imgAlt + cap) + '\"></button>';\n"
        "      });\n"
        "      return hi + '</div>';\n"
        "    }\n"
        "    if (tab === 'definition') {",
        "tabContent")
    s = ensure(s,
        "    if (TABS.map(function (x) { return x.id; }).indexOf(tab) < 0) tab = 'definition';\n    var html = topbar(dName(d), '#/s/' + sid);",
        "    if (TABS.map(function (x) { return x.id; }).indexOf(tab) < 0) tab = 'definition';\n"
        "    var imgs = imagesFor(sid, d.id);\n"
        "    if (tab === 'images' && S.images[sid] !== undefined && !imgs.length) tab = 'definition';\n"
        "    var html = topbar(dName(d), '#/s/' + sid);",
        "viewDisease head")
    s = ensure(s,
        "    html += '<div class=\"tabs\">';\n"
        "    TABS.forEach(function (x) {\n"
        "      html += '<button class=\"tab ' + (x.id === tab ? 'on' : '') + '\" onclick=\"Batinah.go(\\'#/d/' + sid + '/' + d.id + '/' + x.id + '\\')\">' + esc(tabLabel(x)) + '</button>';\n"
        "    });\n"
        "    html += '</div>';\n"
        "    html += tabContent(d, tab);",
        "    html += '<div class=\"tabs\">';\n"
        "    var showImagesTab = imgs.length > 0 || (S.images[sid] === undefined && tab === 'images');\n"
        "    TABS.forEach(function (x) {\n"
        "      if (x.id === 'images' && !showImagesTab) return;\n"
        "      html += '<button class=\"tab ' + (x.id === tab ? 'on' : '') + '\" onclick=\"Batinah.go(\\'#/d/' + sid + '/' + d.id + '/' + x.id + '\\')\">' + esc(tabLabel(x)) + '</button>';\n"
        "    });\n"
        "    html += '</div>';\n"
        "    html += tabContent(d, tab, sid);",
        "tabs render")
    s = ensure(s,
        "      html = viewDisease(r.sid, r.did, r.tab);\n"
        "      if (!S.sections[r.sid]) loadSection(r.sid).then(render).catch(function () { $('app').innerHTML = topbar(t.error, '#/') + '<div class=\"empty\">' + esc(t.loadSectionError) + '</div>'; });\n"
        "    } else if (r.view === 'search') {",
        "      html = viewDisease(r.sid, r.did, r.tab);\n"
        "      if (!S.sections[r.sid]) loadSection(r.sid).then(render).catch(function () { $('app').innerHTML = topbar(t.error, '#/') + '<div class=\"empty\">' + esc(t.loadSectionError) + '</div>'; });\n"
        "      if (S.images[r.sid] === undefined) loadImages(r.sid).then(function () { var rr = parseHash(); if (rr.view === 'disease' && rr.sid === r.sid) render(); });\n"
        "    } else if (r.view === 'search') {",
        "render disease")
    s = ensure(s,
        "  var API = {\n    go: go,",
        "  var LB = null;\n"
        "  function lbRender() {\n"
        "    if (!LB) { var x0 = $('lightbox'); if (x0 && x0.parentNode) x0.parentNode.removeChild(x0); return; }\n"
        "    var t = T();\n"
        "    var imgs = imagesFor(LB.sid, LB.did);\n"
        "    var im = imgs[LB.i];\n"
        "    if (!im) { LB = null; var x1 = $('lightbox'); if (x1 && x1.parentNode) x1.parentNode.removeChild(x1); return; }\n"
        "    var cap = imgCaption(im);\n"
        "    var meta = '';\n"
        "    if (im.credit) meta += esc(t.imgCredit) + esc(im.credit) + ' · ';\n"
        "    if (im.license) {\n"
        "      if (im.licenseUrl) meta += '<a href=\"' + esc(im.licenseUrl) + '\" target=\"_blank\" rel=\"noopener\">' + esc(im.license) + '</a>';\n"
        "      else meta += esc(t.imgLicense) + esc(im.license);\n"
        "    }\n"
        "    if (im.page) meta += (meta ? ' · ' : '') + '<a href=\"' + esc(im.page) + '\" target=\"_blank\" rel=\"noopener\">' + esc(t.imgSource) + '</a>';\n"
        "    var nav = imgs.length > 1\n"
        "      ? '<button class=\"lb-nav prev\" onclick=\"Batinah.lightboxStep(-1)\" aria-label=\"' + esc(t.imgPrev) + '\">' + esc(t.imgPrev) + '</button><button class=\"lb-nav next\" onclick=\"Batinah.lightboxStep(1)\" aria-label=\"' + esc(t.imgNext) + '\">' + esc(t.imgNext) + '</button>'\n"
        "      : '';\n"
        "    var el = $('lightbox');\n"
        "    if (!el) { el = document.createElement('div'); el.id = 'lightbox'; el.setAttribute('role', 'dialog'); document.body.appendChild(el); }\n"
        "    el.className = 'lb open';\n"
        "    el.innerHTML = '<div class=\"lb-back\" onclick=\"Batinah.lightboxClose()\"></div>' +\n"
        "      '<div class=\"lb-inner\"><button class=\"lb-close\" onclick=\"Batinah.lightboxClose()\" aria-label=\"' + esc(t.imgClose) + '\">✕</button>' +\n"
        "      '<img class=\"lb-img\" src=\"' + esc(im.thumb) + '\" alt=\"' + esc(cap) + '\">' +\n"
        "      '<div class=\"lb-bar\"><div class=\"lb-cap\">' + esc(cap) + '</div><div class=\"lb-meta\">' + meta + '</div>' +\n"
        "      '<div class=\"lb-count\">' + num(LB.i + 1) + ' / ' + num(imgs.length) + '</div></div>' + nav + '</div>';\n"
        "  }\n\n"
        "  var API = {\n"
        "    go: go,\n"
        "    lightbox: function (sid, did, i) { LB = { sid: sid, did: did, i: i }; lbRender(); },\n"
        "    lightboxClose: function () { LB = null; lbRender(); },\n"
        "    lightboxStep: function (d) {\n"
        "      if (!LB) return;\n"
        "      var imgs = imagesFor(LB.sid, LB.did);\n"
        "      if (imgs.length < 2) return;\n"
        "      LB.i = (LB.i + d + imgs.length) % imgs.length;\n"
        "      lbRender();\n"
        "    },",
        "api lightbox")
    s = ensure(s, "var APP_VER = '1.0.0';", "var APP_VER = '1.0.1';", "app ver")
    s = ensure(s,
        "    if (window.addEventListener) window.addEventListener('hashchange', render);",
        "    if (window.addEventListener) window.addEventListener('hashchange', render);\n"
        "    if (document.addEventListener) document.addEventListener('keydown', function (e) {\n"
        "      if (!LB) return;\n"
        "      if (e.key === 'Escape') API.lightboxClose();\n"
        "      else if (e.key === 'ArrowRight') API.lightboxStep(isAr() ? -1 : 1);\n"
        "      else if (e.key === 'ArrowLeft') API.lightboxStep(isAr() ? 1 : -1);\n"
        "    });",
        "keyboard")
    open(p, "w", encoding="utf-8").write(s)

    # ---------- style.css ----------
    p = P("style.css")
    css = open(p, encoding="utf-8").read()
    if "img-grid" not in css:
        css = css.rstrip() + "\n" + """
/* Image gallery */
.img-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; }
.img-cell { padding: 0; border: 1px solid var(--border); border-radius: 12px; overflow: hidden; background: var(--surface-2); cursor: pointer; aspect-ratio: 4 / 3; display: block; width: 100%; }
.img-cell img { width: 100%; height: 100%; object-fit: cover; display: block; }
.lb { display: none; }
.lb.open { display: block; position: fixed; inset: 0; z-index: 100; }
.lb-back { position: absolute; inset: 0; background: rgba(4, 14, 12, .78); }
.lb-inner { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 14px 44px; }
.lb-img { max-width: 100%; max-height: 68vh; border-radius: 10px; background: #fff; object-fit: contain; }
.lb-close { position: absolute; top: 10px; inset-inline-end: 10px; z-index: 2; width: 40px; height: 40px; border-radius: 50%; border: 0; background: rgba(255,255,255,.92); color: #111; font-size: 18px; cursor: pointer; }
.lb-bar { max-width: 720px; width: 100%; color: #eaf5f2; text-align: center; font-size: 14px; line-height: 1.5; }
.lb-cap { font-weight: 600; }
.lb-meta { opacity: .85; font-size: 12.5px; }
.lb-meta a { color: #8be9dc; }
.lb-count { opacity: .7; font-size: 12px; margin-top: 4px; }
.lb-nav { position: absolute; top: 50%; transform: translateY(-50%); border: 0; border-radius: 10px; padding: 10px 6px; background: rgba(255,255,255,.9); color: #111; cursor: pointer; font-size: 12.5px; max-width: 40px; word-break: break-word; }
.lb-nav.prev { inset-inline-start: 6px; }
.lb-nav.next { inset-inline-end: 6px; }
"""
        open(p, "w", encoding="utf-8").write(css)

    # ---------- sw.js ----------
    p = P("sw.js")
    sw = open(p, encoding="utf-8").read()
    sw = re.sub(r"var VER = '[^']+';", "var VER = 'batinah-shell-v1.3.5';", sw, count=1)
    open(p, "w", encoding="utf-8").write(sw)

    # ---------- README.md ----------
    p = P("README.md")
    rd = open(p, encoding="utf-8").read()
    if "صور الأمراض (Images" not in rd:
        rd = rd.rstrip() + "\n" + """
## صور الأمراض (Images — Wikimedia Commons)
- `data/images/<section>.json` — معرض صور كل مرض: `{"<disease-id>": [{"thumb","page","caption":{"en","ar"},"credit","license","licenseUrl"}]}` (حتى 20 صورة لكل مرض، مصغّرات 800px، تراخيص CC0 / CC BY / CC BY-SA / Public domain فقط).
- `scripts/fetch_images.py` — خط الجلب (بحث ويكيميديا كومنز بعدة استعلامات لكل مرض + تحقق من الترخيص والملاءمة) ويكتب أيضاً `<section>.stats.json` للإحصاءات.
- `.github/workflows/fetch-images.yml` — يشغّل الخط (يدوياً أو عند تعديل السكربت) ويرفع الناتج. مثال: `python3 scripts/fetch_images.py heart chest`.
- الواجهة: تبويب «صور / Images» في صفحة كل مرض يظهر فقط إن كانت له صور — شبكة مصغّرات + lightbox (تنقّل، credit، الترخيص، رابط صفحة المصدر).
"""
        open(p, "w", encoding="utf-8").write(rd)

    # ---------- tests/dom-test.mjs ----------
    p = P("tests/dom-test.mjs")
    ts = open(p, encoding="utf-8").read()
    if "صور الأمراض (data/images)" not in ts:
        ts = ts.replace(
            "ok(sw.includes(\"'batinah-shell-v1.2.4'\"), 'sw.js على الإصدار batinah-shell-v1.2.4');",
            "ok(/batinah-shell-v1\\.\\d+\\.\\d+/.test(sw), 'sw.js على إصدار batinah-shell محدّث');", 1)
        anchor = "console.log(`\\nالنتيجة"
        add = """console.log('٦) صور الأمراض (data/images)');
ok(read('app.js').includes("id: 'images'") && read('app.js').includes('lightbox'), 'app.js فيه تبويب صور/Images + lightbox');
ok(read('style.css').includes('.img-grid') && read('style.css').includes('.lb-inner'), 'style.css فيه شبكة الصور والـlightbox');
const imgPath = path.join(ROOT, 'data/images/heart.json');
if (fs.existsSync(imgPath)) {
  const im = readJson('data/images/heart.json');
  const heart = readJson('data/heart.json').diseases.map(d => d.id);
  const licOk = /^(CC0|CC BY|CC BY-SA|Public domain|PD)/i;
  let n = 0, bad = 0;
  for (const id of heart) {
    const arr = im[id] || [];
    if (arr.length > 20) bad++;
    for (const rec of arr) {
      n++;
      if (!rec.thumb || !rec.page || !rec.caption || !rec.license || !rec.credit) bad++;
      else if (!licOk.test(rec.license) || /NC|ND|fair use/i.test(rec.license)) bad++;
    }
  }
  ok(n > 0, 'صور القلب موجودة: ' + n + ' صورة');
  ok(bad === 0, 'كل سجلات الصور مكتملة وبتراخيص حرة');
}

"""
        if anchor in ts:
            ts = ts.replace(anchor, add + anchor, 1)
        open(p, "w", encoding="utf-8").write(ts)

    print("ui images patch applied")


if __name__ == "__main__":
    main()
