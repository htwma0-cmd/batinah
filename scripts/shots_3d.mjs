// node scripts/shots_3d.mjs — headless Chromium (SwiftShader WebGL) comparison package for Phase A.
// Writes results/3d-compare/*.png + metrics.json + summary.md. Never fails the build on a WebGL miss: it writes the reason.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd(), OUT = path.join(ROOT, 'results/3d-compare');
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + srv.address().port;
const GO = { waitUntil: 'domcontentloaded', timeout: 120000 };
const result = { at: new Date().toISOString(), shots: [], metrics: {}, checks: {}, consoleErrors: [] };
let browser;
try {
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage'] });
} catch (e) { result.fatal = 'browser launch: ' + e.message; }
if (browser) {
  const newPage = async (vp) => { const p = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 }); p.on('console', m => { if (m.type() === 'error') result.consoleErrors.push(m.text().slice(0, 300)); }); p.on('pageerror', e => result.consoleErrors.push('pageerror: ' + String(e && e.message || e).slice(0, 300))); return p; };
  const measure = (p) => p.evaluate(async () => {
    const eng = window.__engine; if (!eng) return { error: 'no engine' };
    const b = await eng.screenshot(); if (!b || b.size < 8000) return { error: 'blank canvas' };
    const ms = []; for (let i = 0; i < 40; i++) { const t0 = performance.now(); eng.render(); ms.push(performance.now() - t0); }
    const a = ms.slice(5).sort((x, y) => x - y), avg = a.reduce((s, v) => s + v, 0) / a.length, p95 = a[Math.floor(a.length * 0.95)];
    return { avgFrameMs: +avg.toFixed(2), p95FrameMs: +p95.toFixed(2), fps: +(1000 / avg).toFixed(1), info: eng.info && eng.info(), tris: eng.organ && eng.organ.tris, parts: eng.organ && eng.organ.parts.length };
  });
  const refShot = async (name, file, query) => {
    const p = await newPage({ width: 1000, height: 1120 });
    try {
      await p.goto(base + '/batinah3d/scene-ref.html?' + query, GO);
      await p.waitForFunction('window.__refReady === true', null, { timeout: 120000 });
      await p.waitForTimeout(600);
      await p.screenshot({ path: path.join(OUT, file) }); result.shots.push({ name, file });
      result.metrics[name] = { ...(await measure(p)), ref: await p.evaluate('window.__refInfo') };
    } catch (e) { result.checks['err_' + name] = String(e && e.message || e).slice(0, 200); }
    finally { await p.close(); }
  };
  await refShot('published-high', 'ref-published-high.png', 'q=high&model=pub');
  await refShot('published-balanced', 'ref-published-balanced.png', 'q=balanced&model=pub');
  await refShot('published-performance', 'ref-published-performance.png', 'q=performance&model=pub');
  await refShot('published-acs-50', 'ref-published-acs-50.png', 'q=high&model=pub&disease=acute-coronary-syndrome&stage=50');
  let hd = false; try { hd = fs.existsSync(path.join(ROOT, 'batinah3d/assets/heart-hd.json')); } catch (e) {}
  if (hd) {
    await refShot('hd-high', 'ref-hd-high.png', 'q=high&model=hd');
    const cp = await newPage({ width: 1400, height: 860 });
    try {
      await cp.goto(base + '/batinah3d/scene-compare.html?q=high', GO);
      await cp.waitForTimeout(12000);
      await cp.screenshot({ path: path.join(OUT, 'compare-published-vs-hd.png') }); result.shots.push({ name: 'compare-published-vs-hd', file: 'compare-published-vs-hd.png' });
    } catch (e) { result.checks.compareError = String(e && e.message || e).slice(0, 200); }
    finally { await cp.close(); }
  } else result.checks.hd = 'heart-hd.json missing in the repo';

  const vp = await newPage({ width: 1280, height: 800 });
  try {
    await vp.goto(base + '/batinah3d/viewer.html?section=heart&disease=acute-coronary-syndrome&from=heart/acute-coronary-syndrome/definition&lang=en', GO);
    await vp.waitForFunction('window.__engine && window.__engine.disease && window.__engine.organ', null, { timeout: 120000 });
    await vp.waitForTimeout(1200);
    await vp.screenshot({ path: path.join(OUT, 'viewer-acs.png') }); result.shots.push({ name: 'viewer-acs', file: 'viewer-acs.png' });
    result.checks.viewer = await vp.evaluate(() => {
      const eng = window.__engine, tl = document.getElementById('timeline');
      const out = { tris: eng.organ.tris, parts: eng.parts.size, quality: eng.quality };
      out.timeline = { scrollWidth: tl ? tl.scrollWidth : null, clientWidth: tl ? tl.clientWidth : null, clipped: !!tl && tl.scrollWidth > tl.clientWidth + 2 };
      out.hide = (() => { eng.setHidden('lad', true); const v = !eng.isVisible('lad'); eng.setHidden('lad', false); return v; })();
      out.alpha = (() => { eng.setAlpha('lv', 0.4); const ok = Math.abs(eng.parts.get('lv').u.uAlpha.value - 0.4) < 0.01; eng.setAlpha('lv', 1); return ok; })();
      out.imaging = (() => { try { const im = eng.disease.stages[0].imaging[0]; if (!im) return 'none'; const c = document.createElement('canvas'); c.width = 320; c.height = 300; eng.imaging(im, c); return 'ok'; } catch (e) { return 'err: ' + e.message; } })();
      out.compareBefore = !!document.getElementById('bCompare');
      return out;
    });
    const cb = await vp.$('#bCompare'); if (cb) { await cb.click(); await vp.waitForTimeout(1500); }
    result.checks.compareAfter = await vp.evaluate(() => ({ paneBVisible: !document.getElementById('paneB').hidden, labelB: document.getElementById('labB').textContent }));
    await vp.screenshot({ path: path.join(OUT, 'viewer-acs-compare.png') }); result.shots.push({ name: 'viewer-acs-compare', file: 'viewer-acs-compare.png' });
    result.metrics['viewer-acs-high'] = await vp.evaluate(async () => {
      const eng = window.__engine; const ms = []; for (let i = 0; i < 30; i++) { const t0 = performance.now(); eng.render(); ms.push(performance.now() - t0); }
      const a = ms.slice(5).sort((x, y) => x - y), avg = a.reduce((s, v) => s + v, 0) / a.length, p95 = a[Math.floor(a.length * 0.95)];
      return { avgFrameMs: +avg.toFixed(2), p95FrameMs: +p95.toFixed(2), fps: +(1000 / avg).toFixed(1) };
    });
  } catch (e) { result.checks.viewerError = String(e && e.message || e).slice(0, 300); }
  finally { await vp.close(); }

  const mp = await newPage({ width: 390, height: 844 });
  try {
    await mp.goto(base + '/batinah3d/viewer.html?section=heart&disease=acute-coronary-syndrome&lang=en', GO);
    await mp.waitForFunction('window.__engine && window.__engine.disease', null, { timeout: 120000 });
    await mp.waitForTimeout(800);
    await mp.screenshot({ path: path.join(OUT, 'viewer-acs-390.png') }); result.shots.push({ name: 'viewer-acs-390', file: 'viewer-acs-390.png' });
    result.checks.viewer390 = await mp.evaluate(() => { const tl = document.getElementById('timeline'); return { timelineClipped: !!tl && tl.scrollWidth > tl.clientWidth + 2, scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }; });
  } catch (e) { result.checks.viewer390Error = String(e && e.message || e).slice(0, 200); }
  finally { await mp.close(); }
  await browser.close();
}
srv.close();
fs.writeFileSync(path.join(OUT, 'metrics.json'), JSON.stringify(result, null, 2));
const L = ['# 3D compare package (Phase A)', '', 'Generated: ' + result.at, ''];
if (result.fatal) L.push('**Fatal:** ' + result.fatal, '');
if (result.shots.length) L.push('## Screenshots', ...result.shots.map(s => '- `' + s.file + '` — ' + s.name), '');
L.push('## Metrics (SwiftShader headless — relative timings, not phone FPS)', '```json', JSON.stringify(result.metrics, null, 2), '```', '', '## Viewer checks', '```json', JSON.stringify(result.checks, null, 2), '```', '');
if (result.consoleErrors.length) L.push('## Console errors', ...result.consoleErrors.slice(0, 15).map(e => '- ' + e), '');
if (!result.shots.length) L.push('**Headless WebGL did not run in this environment** — no PNGs were produced. Open `batinah3d/scene-ref.html` (and `scene-compare.html`) in a browser and press “Save PNG”.');
fs.writeFileSync(path.join(OUT, 'summary.md'), L.join('\n') + '\n');
console.log('shots:', result.shots.length, 'errors:', result.consoleErrors.length, result.fatal ? ('fatal: ' + result.fatal) : '');
