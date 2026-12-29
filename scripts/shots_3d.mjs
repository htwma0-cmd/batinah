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
const result = { at: new Date().toISOString(), shots: [], metrics: {}, checks: {}, consoleErrors: [] };
let browser;
try {
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage'] });
} catch (e) { result.fatal = 'browser launch: ' + e.message; }
if (browser) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 1120 }, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error') result.consoleErrors.push(m.text().slice(0, 300)); });
  page.on('pageerror', e => result.consoleErrors.push('pageerror: ' + String(e && e.message || e).slice(0, 300)));
  const shot = async (name, file) => { await page.screenshot({ path: path.join(OUT, file) }); result.shots.push({ name, file }); };
  const measure = (p) => p.evaluate(async () => {
    const eng = window.__engine; if (!eng) return { error: 'no engine' };
    const b = await eng.screenshot(); if (!b || b.size < 8000) return { error: 'blank canvas' };
    const ms = []; for (let i = 0; i < 60; i++) { const t0 = performance.now(); eng.render(); ms.push(performance.now() - t0); }
    const a = ms.slice(5).sort((x, y) => x - y), avg = a.reduce((s, v) => s + v, 0) / a.length, p95 = a[Math.floor(a.length * 0.95)];
    return { avgFrameMs: +avg.toFixed(2), p95FrameMs: +p95.toFixed(2), fps: +(1000 / avg).toFixed(1), info: eng.info && eng.info(), tris: eng.organ && eng.organ.tris, parts: eng.organ && eng.organ.parts.length };
  });
  const openRef = async (q) => { await page.goto(base + '/batinah3d/scene-ref.html?' + q, { waitUntil: 'load' }); await page.waitForFunction('window.__refReady === true', null, { timeout: 45000 }); await page.waitForTimeout(700); };
  try {
    for (const q of ['high', 'balanced', 'performance']) {
      await openRef('q=' + q + '&model=pub');
      await shot('ref-published-' + q, 'ref-published-' + q + '.png');
      result.metrics['published-' + q] = { ...(await measure(page)), ref: await page.evaluate('window.__refInfo') };
    }
    await openRef('q=high&model=pub&disease=acute-coronary-syndrome&stage=50');
    await shot('ref-published-acs-50', 'ref-published-acs-50.png');
    let hd = true; try { const r = await page.request.get(base + '/batinah3d/assets/heart-hd.json'); hd = r.ok(); } catch (e) { hd = false; }
    if (hd) {
      await openRef('q=high&model=hd');
      await shot('ref-hd-high', 'ref-hd-high.png');
      result.metrics['hd-high'] = { ...(await measure(page)), ref: await page.evaluate('window.__refInfo') };
      await page.goto(base + '/batinah3d/scene-compare.html?q=high', { waitUntil: 'load' });
      await page.waitForTimeout(4000);
      await shot('compare-published-vs-hd', 'compare-published-vs-hd.png');
    } else result.checks.hd = 'heart-hd.json missing in the repo';
  } catch (e) { result.checks.refError = String(e && e.message || e).slice(0, 300); }

  const vpage = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  vpage.on('console', m => { if (m.type() === 'error') result.consoleErrors.push('viewer: ' + m.text().slice(0, 300)); });
  vpage.on('pageerror', e => result.consoleErrors.push('viewer pageerror: ' + String(e && e.message || e).slice(0, 300)));
  try {
    await vpage.goto(base + '/batinah3d/viewer.html?section=heart&disease=acute-coronary-syndrome&from=heart/acute-coronary-syndrome/definition&lang=en', { waitUntil: 'load' });
    await vpage.waitForFunction('window.__engine && window.__engine.disease && window.__engine.organ', null, { timeout: 45000 });
    await vpage.waitForTimeout(800);
    await vpage.screenshot({ path: path.join(OUT, 'viewer-acs.png') }); result.shots.push({ name: 'viewer-acs', file: 'viewer-acs.png' });
    result.checks.viewer = await vpage.evaluate(() => {
      const eng = window.__engine, tl = document.getElementById('timeline');
      const out = { tris: eng.organ.tris, parts: eng.parts.size, quality: eng.quality };
      out.timeline = { scrollWidth: tl ? tl.scrollWidth : null, clientWidth: tl ? tl.clientWidth : null, clipped: !!tl && tl.scrollWidth > tl.clientWidth + 2 };
      out.hide = (() => { eng.setHidden('lad', true); const v = !eng.isVisible('lad'); eng.setHidden('lad', false); return v; })();
      out.alpha = (() => { eng.setAlpha('lv', 0.4); const ok = Math.abs(eng.parts.get('lv').u.uAlpha.value - 0.4) < 0.01; eng.setAlpha('lv', 1); return ok; })();
      out.imaging = (() => { try { const im = eng.disease.stages[0].imaging[0]; if (!im) return 'none'; const c = document.createElement('canvas'); c.width = 320; c.height = 300; eng.imaging(im, c); return 'ok'; } catch (e) { return 'err: ' + e.message; } })();
      out.compareBefore = !!document.getElementById('bCompare');
      return out;
    });
    const cb = await vpage.$('#bCompare'); if (cb) { await cb.click(); await vpage.waitForTimeout(900); }
    result.checks.compareAfter = await vpage.evaluate(() => ({ paneBVisible: !document.getElementById('paneB').hidden, labelB: document.getElementById('labB').textContent }));
    await vpage.screenshot({ path: path.join(OUT, 'viewer-acs-compare.png') }); result.shots.push({ name: 'viewer-acs-compare', file: 'viewer-acs-compare.png' });
    result.metrics['viewer-acs-high'] = await vpage.evaluate(async () => {
      const eng = window.__engine; const ms = []; for (let i = 0; i < 40; i++) { const t0 = performance.now(); eng.render(); ms.push(performance.now() - t0); }
      const a = ms.slice(5).sort((x, y) => x - y), avg = a.reduce((s, v) => s + v, 0) / a.length, p95 = a[Math.floor(a.length * 0.95)];
      return { avgFrameMs: +avg.toFixed(2), p95FrameMs: +p95.toFixed(2), fps: +(1000 / avg).toFixed(1) };
    });
  } catch (e) { result.checks.viewerError = String(e && e.message || e).slice(0, 300); }

  const mpage = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  try {
    await mpage.goto(base + '/batinah3d/viewer.html?section=heart&disease=acute-coronary-syndrome&lang=en', { waitUntil: 'load' });
    await mpage.waitForFunction('window.__engine && window.__engine.disease', null, { timeout: 45000 });
    await mpage.waitForTimeout(600);
    await mpage.screenshot({ path: path.join(OUT, 'viewer-acs-390.png') }); result.shots.push({ name: 'viewer-acs-390', file: 'viewer-acs-390.png' });
    result.checks.viewer390 = await mpage.evaluate(() => { const tl = document.getElementById('timeline'); return { timelineClipped: !!tl && tl.scrollWidth > tl.clientWidth + 2, scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }; });
  } catch (e) { result.checks.viewer390Error = String(e && e.message || e).slice(0, 200); }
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
