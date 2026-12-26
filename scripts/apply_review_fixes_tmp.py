import re

def rep(s, old, new, label):
    if new in s:
        print('already:', label); return s
    if old in s:
        return s.replace(old, new, 1)
    raise SystemExit('MISSING anchor: ' + label)

# ================= app.js =================
p = 'app.js'; s = open(p, encoding='utf-8').read()
s = rep(s, "var APP_VER = '1.0.2';", "var APP_VER = '1.0.3';", 'app ver')
s = rep(s, "      mcqMissing: 'Quiz questions not filled yet.',\n",
        "      mcqMissing: 'Quiz questions not filled yet.',\n"
        "      notFoundTitle: 'Disease not found',\n"
        "      notFoundBody: 'There is no disease with the id «{id}» in this section. Check the link, or go back to the section list.',\n"
        "      backToSection: 'Back to the section',\n", 'en notfound')
s = rep(s, "      mcqMissing: 'أسئلة الامتحان لم تُملأ بعد.',\n",
        "      mcqMissing: 'أسئلة الامتحان لم تُملأ بعد.',\n"
        "      notFoundTitle: 'المرض غير موجود',\n"
        "      notFoundBody: 'لا يوجد مرض بالمعرّف «{id}» في هذا القسم. تأكد من الرابط أو ارجع لقائمة القسم.',\n"
        "      backToSection: 'رجوع للقسم',\n", 'ar notfound')
s = rep(s, "        var key = d.id + ':' + qi;", "        var key = sid + '/' + d.id + ':' + qi;", 'mcq key')
s = rep(s, "onclick=\"Batinah.pick(\\'' + esc(d.id) + '\\',' + qi + ',' + oi + ')\"",
        "onclick=\"Batinah.pick(\\'' + esc(sid) + '\\',\\'' + esc(d.id) + '\\',' + qi + ',' + oi + ')\"", 'mcq button')
s = rep(s, "    pick: function (did, qi, oi) {\n      S.picks[did + ':' + qi] = oi;\n      render();\n    },",
        "    pick: function (sid, did, qi, oi) {\n      S.picks[sid + '/' + did + ':' + qi] = oi;\n      render();\n    },", 'pick fn')
old_vd = "    if (!doc || !d) return topbar(t.disease, '#/s/' + sid) + '<div class=\"empty\">' + esc(t.loading) + '</div>' + bottomNav('');"
new_vd = ("    if (!doc) return topbar(t.disease, '#/s/' + sid) + '<div class=\"empty\">' + esc(t.loading) + '</div>' + bottomNav('');\n"
          "    if (!d) {\n"
          "      var nfHash = '#/s/' + encodeURIComponent(sid);\n"
          "      return topbar(t.notFoundTitle, nfHash) + '<div class=\"empty nf\"><div class=\"nf-ic\">🔎</div><h3>' + esc(t.notFoundTitle) + '</h3><p>' + esc(t.notFoundBody.replace('{id}', did)) + '</p><button onclick=\"Batinah.go(\\'' + esc(nfHash) + '\\')\">' + esc(t.backToSection) + '</button></div>' + bottomNav('');\n"
          "    }")
s = rep(s, old_vd, new_vd, 'notfound view')
open(p, 'w', encoding='utf-8').write(s)

# ================= style.css =================
p = 'style.css'; c = open(p, encoding='utf-8').read()
if 'disease-not-found screen' not in c:
    c = c.rstrip() + "\n" + """
/* disease-not-found screen */
.empty.nf { max-width: 520px; margin: 18px auto; }
.empty.nf .nf-ic { font-size: 34px; margin-bottom: 4px; }
.empty.nf h3 { margin: 0 0 6px; font-size: 18px; color: var(--text); }
.empty.nf p { margin: 0 0 14px; line-height: 1.7; }
.empty.nf button { border: 1px solid var(--border); background: var(--surface); border-radius: 12px; padding: 10px 18px; cursor: pointer; font-weight: 700; color: var(--brand); }
"""
    open(p, 'w', encoding='utf-8').write(c)
    print('style patched')
else:
    print('already: style')

# ================= sw.js =================
p = 'sw.js'; w = open(p, encoding='utf-8').read()
m = re.search(r"var VER = 'batinah-shell-v(\d+)\.(\d+)\.(\d+)';", w)
if not m:
    raise SystemExit('MISSING sw VER')
if 'batinah3d/viewer.html' not in w:
    w = w.replace(m.group(0), "var VER = 'batinah-shell-v%s.%s.%d';\nvar IMG_CACHE = 'batinah-img-v1';" % (m.group(1), m.group(2), int(m.group(3)) + 1), 1)
    old_shell = "  './data/_template.json'\n];"
    new_shell = ("  './data/_template.json',\n"
                 "  './batinah3d/viewer.html',\n"
                 "  './batinah3d/engine.js',\n"
                 "  './batinah3d/vendor/three.module.min.js',\n"
                 "  './batinah3d/assets/manifest.json',\n"
                 "  './batinah3d/animations/heart.json',\n"
                 "  './batinah3d/animations/chest.json'\n];")
    if old_shell not in w:
        raise SystemExit('MISSING sw shell anchor')
    w = w.replace(old_shell, new_shell, 1)
    old_url = "  var url = new URL(req.url);\n  if (url.origin !== self.location.origin) return;\n"
    new_url = ("  var url = new URL(req.url);\n"
               "  // صور ويكيميديا: كاش-أولاً حتى يبقى معرض الصور شغّالاً أوفلاين بعد أول فتح\n"
               "  if (url.hostname === 'upload.wikimedia.org' || url.hostname === 'thumb.wikimedia.org') {\n"
               "    e.respondWith(\n"
               "      caches.open(IMG_CACHE).then(function (c) {\n"
               "        return c.match(req).then(function (hit) {\n"
               "          if (hit) return hit;\n"
               "          return fetch(req).then(function (res) {\n"
               "            if (res && (res.status === 200 || res.type === 'opaque')) { var ic = res.clone(); c.put(req, ic); }\n"
               "            return res;\n"
               "          });\n"
               "        });\n"
               "      }).catch(function () { return fetch(req); })\n"
               "    );\n"
               "    return;\n"
               "  }\n"
               "  if (url.origin !== self.location.origin) return;\n")
    if old_url not in w:
        raise SystemExit('MISSING sw fetch anchor')
    w = w.replace(old_url, new_url, 1)
    open(p, 'w', encoding='utf-8').write(w)
    print('sw patched', m.group(0), '->', re.search(r"var VER = '[^']+';", w).group(0))
else:
    print('already: sw')

# ================= batinah3d/engine.js =================
p = 'batinah3d/engine.js'; e = open(p, encoding='utf-8').read()
e = rep(e, "import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';",
        "import * as THREE from './vendor/three.module.min.js';", 'engine import')
e = rep(e, "/* Batinah 3D engine. WebGL2, one pinned ESM import, on-demand rendering.",
        "/* Batinah 3D engine. WebGL2, local vendored three.js r170 (offline), on-demand rendering.", 'engine header')
open(p, 'w', encoding='utf-8').write(e)

# ================= tests/dom-test.mjs =================
p = 'tests/dom-test.mjs'; t = open(p, encoding='utf-8').read()
old_mcq = ("B.pick('acute-coronary-syndrome', 0, rightIdx);\n"
           "ok(env.appEl.innerHTML.includes('Correct answer.'), 'الإجابة الصحيحة تُصحّح بالإنجليزية');\n"
           "B.pick('acute-coronary-syndrome', 0, wrongIdx);\n"
           "ok(env.appEl.innerHTML.includes('Correct answer:'), 'الإجابة الخاطئة تعرض الصحيح بالإنجليزية');\n")
new_mcq = ("B.pick('heart', 'acute-coronary-syndrome', 0, rightIdx);\n"
           "ok(env.appEl.innerHTML.includes('Correct answer.'), 'الإجابة الصحيحة تُصحّح بالإنجليزية');\n"
           "B.pick('heart', 'acute-coronary-syndrome', 0, wrongIdx);\n"
           "ok(env.appEl.innerHTML.includes('Correct answer:'), 'الإجابة الخاطئة تعرض الصحيح بالإنجليزية');\n"
           "\n"
           "// مفتاح الاختيار يحمل القسم: إجابة ACS في القلب لا تنتقل إلى ACS في الطوارئ\n"
           "nav(env, '#/d/heart/acute-coronary-syndrome/mcq');\n"
           "B.pick('heart', 'acute-coronary-syndrome', 0, rightIdx);\n"
           "nav(env, '#/d/emergency/acute-coronary-syndrome/mcq');\n"
           "ok(!env.appEl.innerHTML.includes('class=\"explain\"') && !env.appEl.innerHTML.includes('class=\"opt ok\"'), 'إجابة القلب لا تظهر في الطوارئ (مفتاح MCQ يحمل القسم)');\n"
           "ok(env.appEl.innerHTML.includes('class=\"opt\"'), 'خيارات الطوارئ تبدأ بلا إجابة');\n"
           "const emMcq = readJson('data/emergency.json').diseases.find(d => d.id === 'acute-coronary-syndrome').mcq[0];\n"
           "B.pick('emergency', 'acute-coronary-syndrome', 0, (emMcq.answer + 1) % emMcq.options.length);\n"
           "nav(env, '#/d/heart/acute-coronary-syndrome/mcq');\n"
           "ok(env.appEl.innerHTML.includes('Correct answer.'), 'إجابة القلب تبقى صحيحة بعد إجابةٍ في الطوارئ');\n"
           "\n"
           "// معرّف مرض غير موجود: شاشة «غير موجود» + زر رجوع، لا تعليق على Loading…\n"
           "nav(env, '#/d/heart/no-such-disease-xyz');\n"
           "ok(!env.appEl.innerHTML.includes('Loading…') && env.appEl.innerHTML.includes('Disease not found'), 'معرّف غير موجود يعرض شاشة «غير موجود» بدل التحميل');\n"
           "ok(env.appEl.innerHTML.includes('#/s/heart') && env.appEl.innerHTML.includes('Back to the section'), 'شاشة «غير موجود» فيها زر رجوع للقسم');\n"
           "ok(env.appEl.innerHTML.includes('no-such-disease-xyz'), 'شاشة «غير موجود» تذكر المعرّف المطلوب');\n")
t = rep(t, old_mcq, new_mcq, 'test mcq')

anchor = "B.toggleLang();\nok(env.appEl.innerHTML.includes('result') && env.appEl.innerHTML.includes('Acute Pericarditis'), 'نتائج البحث رجعت إنجليزية');"
repl = ("B.toggleLang();\n"
        "nav(env, '#/d/heart/no-such-disease-xyz');\n"
        "ok(env.appEl.innerHTML.includes('المرض غير موجود') && env.appEl.innerHTML.includes('رجوع للقسم'), 'شاشة «غير موجود» بالعربية');\n"
        "B.toggleLang();\n"
        "nav(env, '#/search/' + encodeURIComponent('التامور'));\n"
        "ok(env.appEl.innerHTML.includes('result') && env.appEl.innerHTML.includes('Acute Pericarditis'), 'نتائج البحث رجعت إنجليزية');")
t = rep(t, anchor, repl, 'test ar notfound')

start_mark = "console.log('٦) صور الأمراض (data/images)');"
end_mark = "console.log(`\\nالنتيجة: ${pass} ✅ / ${fail} ❌`);"
if 'كل الأقسام الـ13 لها تدقيق صور' not in t:
    i0 = t.index(start_mark); i1 = t.index(end_mark)
    new_img = """console.log('٦) صور الأمراض (data/images)');
ok(read('app.js').includes("id: 'images'") && read('app.js').includes('lightbox'), 'app.js فيه تبويب صور/Images + lightbox');
ok(read('style.css').includes('.img-grid') && read('style.css').includes('.lb-inner'), 'style.css فيه شبكة الصور والـlightbox');
const licOk = /^(CC0|CC BY|CC BY-SA|Public domain|PD)/i;
let imgTotal = 0, imgBad = 0, imgSections = 0, audited = 0;
for (const sec of sections.sections) {
  const imPath = path.join(ROOT, 'data/images/' + sec.id + '.json');
  if (!fs.existsSync(imPath)) { ok(false, 'صور القسم ' + sec.id + ' موجودة'); continue; }
  imgSections++;
  const im = readJson('data/images/' + sec.id + '.json');
  const dids = new Set(readJson('data/' + sec.id + '.json').diseases.map(d => d.id));
  let n = 0, bad = 0;
  for (const [did, arr] of Object.entries(im)) {
    if (!dids.has(did) || !Array.isArray(arr)) { bad++; continue; }
    if (arr.length > 20) bad++;
    for (const rec of arr) {
      n++;
      if (!rec.thumb || !rec.page || !rec.caption || !rec.license || !rec.credit) bad++;
      else if (!licOk.test(rec.license) || /NC|ND|fair use/i.test(rec.license)) bad++;
    }
  }
  imgTotal += n; imgBad += bad;
  ok(bad === 0, `صور ${sec.id}: ${n} صورة — كل السجلات مكتملة وبتراخيص حرة و≤20 لكل مرض`);
  const stPath = path.join(ROOT, 'data/images/' + sec.id + '.stats.json');
  if (fs.existsSync(stPath)) {
    const st = readJson('data/images/' + sec.id + '.stats.json');
    ok(st.section === sec.id && st.total === n, `إحصاء صور ${sec.id} يطابق عدد الصور (${n})`);
    if (st.audit && typeof st.audit.removed === 'number') audited++;
  } else ok(false, 'إحصاء صور ' + sec.id + ' موجود');
}
ok(imgSections === 13, 'الصور موجودة للأقسام الـ13');
ok(imgTotal > 0 && imgBad === 0, 'إجمالي الصور سليم: ' + imgTotal + ' صورة');
ok(audited === 13, `كل الأقسام الـ13 لها تدقيق صور (audit) — ${audited}/13`);

console.log('٧) المجسّم 3D أوفلاين (vendored three.js + SHELL)');
const eng = read('batinah3d/engine.js');
ok(!/cdn\\.jsdelivr\\.net|unpkg\\.com|cdnjs\\./.test(eng), 'engine.js لا يستورد three.js من أي CDN');
ok(eng.includes("from './vendor/three.module.min.js'"), 'engine.js يستورد three.js المحلي (./vendor/three.module.min.js)');
for (const f of ['batinah3d/vendor/three.module.min.js', 'batinah3d/vendor/three.LICENSE.txt', 'batinah3d/viewer.html', 'batinah3d/engine.js', 'batinah3d/assets/manifest.json', 'batinah3d/animations/heart.json', 'batinah3d/animations/chest.json']) ok(fs.existsSync(path.join(ROOT, f)), 'ملف 3D موجود: ' + f);
ok(fs.statSync(path.join(ROOT, 'batinah3d/vendor/three.module.min.js')).size > 400000, 'three.js المحلي حجمه كامل (>400KB)');
for (const u of ['./batinah3d/viewer.html', './batinah3d/engine.js', './batinah3d/vendor/three.module.min.js', './batinah3d/assets/manifest.json', './batinah3d/animations/heart.json', './batinah3d/animations/chest.json']) ok(shellList.includes(u), 'sw precache 3D: ' + u);

"""
    t = t[:i0] + new_img + t[i1:]
    open(p, 'w', encoding='utf-8').write(t)
    print('tests patched')
else:
    print('already: tests images')
print('ALL OK')
