// 3D viewer behaviour in a real browser, no libraries: node tests/viewer3d-browser-test.mjs  (BROWSER=path to Edge or Chrome)
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXE = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && fs.existsSync(p));
if (!EXE) { console.log('no browser found, set BROWSER'); process.exit(2); }
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let blocked = '';
const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; if ((blocked && p.includes(blocked)) || p === '/sw.js') { r.writeHead(503); return r.end(); } fs.readFile(path.join(ROOT, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : d); }); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/`;
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'batinah3d-')), sleep = ms => new Promise(r => setTimeout(r, ms));
const proc = spawn(EXE, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--no-first-run', '--disable-extensions', '--window-size=1100,720', 'about:blank'], { stdio: 'ignore' });
let port; for (let i = 0; i < 150 && !port; i++) { await sleep(100); try { port = +fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) {} }
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'), ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
let n = 0, errors = []; const wait = new Map();
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { const f = wait.get(d.id); wait.delete(d.id); d.error ? f[1](new Error(d.error.message)) : f[0](d.result); } else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map(a => a.value || a.description).join(' ')); };
const send = (method, params = {}) => new Promise((a, b) => { wait.set(++n, [a, b]); ws.send(JSON.stringify({ id: n, method, params })); });
await send('Runtime.enable'); await send('Page.enable');
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const until = async (e, ms = 20000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(100)) if (await ev(e).catch(() => 0)) return true; return false; };
let pass = 0; const failed = []; const ok = (c, m) => { if (c) pass++; else { failed.push(m); console.log('  FAIL ' + m); } };
const READY = `!!document.getElementById('section') && document.getElementById('section').options.length > 0 && (document.getElementById('now').textContent !== '' || !document.getElementById('fallback').hidden)`;
const view = async (q, lang) => { await send('Page.navigate', { url: base + 'index.html' }); await until(`!!window.Batinah`); await ev(lang ? `localStorage.setItem('batinah_lang','${lang}')` : `localStorage.removeItem('batinah_lang')`); await send('Page.navigate', { url: base + 'batinah3d/viewer.html' + q }); return until(`location.pathname.endsWith('viewer.html') && ${READY}`); };
const S = () => ev(`(() => { const g = id => document.getElementById(id), f = g('fallback'); return { sel: g('disease').value, sec: g('section').value, search: location.search, back: g('back').getAttribute('href'), gl: !g('gl').hidden, na: g('naId') ? g('naId').textContent : '', naBack: g('naBack') ? g('naBack').getAttribute('href') : '', fb: f.hidden ? '' : f.textContent, info: g('info').textContent, now: g('now').textContent, dir: document.documentElement.dir, lang: document.documentElement.lang, organ: window.__engine && window.__engine.organ ? window.__engine.organ.id : null, dis: !!(window.__engine && window.__engine.stages && window.__engine.stages.length), title: document.title }; })()`);
const only = (process.argv[2] || '').split(',').filter(Boolean), T = async (name, f) => { if (only.length && !only.some(x => name.includes(x))) return; console.log(name); try { await f(); } catch (e) { ok(false, name + ': ' + e.message); } };
try {
  await T('missing animation', async () => {
    ok(await view('?section=chest&disease=influenza&from=chest%2Finfluenza%2Ftreatment'), 'page is ready'); await sleep(300); let s = await S();
    ok(s.na === 'chest/influenza' && s.sel === '' && !s.gl, 'influenza: unavailable state with its id, no model'); ok(s.back === '../index.html#/d/chest/influenza/treatment' && s.naBack === s.back, 'influenza: way back to the page and tab'); ok(s.search.includes('disease=influenza'), 'influenza: id stays in the address'); ok(/Influenza/.test(s.fb), 'influenza: name comes from the app data');
    ok(!s.dis && s.info === '', 'influenza: no other disease is loaded or described');
    for (const id of ['no-such-disease', 'constructor', '__proto__', '%3Cimg%20src%3Dx%3E']) { await view('?section=heart&disease=' + id); await sleep(300); s = await S(); ok(!!s.na && s.sel === '' && !s.gl && s.back === '../index.html#/s/heart', `${id}: unavailable, back to the section`); }
    ok(!await ev(`!!document.querySelector('#fallback img, #fallback script')`), 'an id with markup is shown as text');
    await view('?section=heart&disease=no-such-disease'); await ev(`(() => { const d = document.getElementById('disease'); d.value = 'vsd'; d.onchange({ target: d }); })()`); s = await S(); ok(s.gl && s.sel === 'vsd' && s.organ === 'heart' && s.fb === '' && s.search.includes('disease=vsd'), 'an available disease can be chosen afterwards');
  });
  await T('missing section', async () => {
    await view('?section=git&disease=cirrhosis'); await sleep(500); let s = await S(); ok(s.na === 'git/cirrhosis' && !s.gl && s.sec === 'git', 'git: not replaced by the heart'); ok(/#\/[ds]\/git/.test(s.back), 'git: back to the git section');
    await view('?section=xyz&disease=abc'); s = await S(); ok(!!s.na && !s.gl && s.back === '../index.html', 'unknown section: back to the app home');
  });
  await T('load failure', async () => {
    blocked = 'animations/chest.json'; await view('?section=chest&disease=copd'); let s = await S(); ok(!s.gl && s.na === '' && /connection/i.test(s.fb) && !s.dis, 'a failed download is not called a missing animation, and no heart is shown'); blocked = '';
    await ev(`document.getElementById('naRetry').click()`); ok(await until(`document.getElementById('disease').value === 'copd'`), 'try again opens the asked disease');
  });
  await T('direct access', async () => {
    await view(''); let s = await S(); ok(s.sel === '' && s.gl && s.organ === 'heart' && /Choose/.test(s.info), 'no disease asked: normal organ and a prompt'); ok(s.back === '../index.html#/s/heart', 'back goes to the section');
    await view('?section=heart&disease=vsd&stage=50'); s = await S(); ok(s.sel === 'vsd' && s.back === '../index.html#/d/heart/vsd', 'direct link: back goes to the disease page');
    await view('?section=heart&disease=pda'); s = await S(); ok(s.sel === 'pda' && s.back === '../index.html#/d/heart/adult-congenital-heart-disease', 'pda: back goes to the record that covers it');
    await view('?section=heart&disease=pericardial-effusion'); s = await S(); ok(s.sel === 'cardiac-tamponade' && s.back === '../index.html#/d/heart/cardiac-tamponade', 'former id pericardial-effusion opens cardiac-tamponade');
    for (const f of ['https%3A%2F%2Fevil.example', 'javascript%3Aalert(1)', 'heart%2F..%2F..%2Fx', 'nosection%2Fvsd']) { await view('?section=heart&disease=vsd&from=' + f); ok((await S()).back === '../index.html#/d/heart/vsd', 'a bad from= is ignored: ' + f); }
  });
  await T('app to viewer and back', async () => {
    await view(''); for (const lang of ['en', 'ar']) {
      await ev(`localStorage.setItem('batinah_lang','${lang}')`); await send('Page.navigate', { url: base + 'index.html?x=' + lang + '#/d/chest/copd/exam' }); ok(await until(`!!document.querySelector('a.btn-3d')`), lang + ': the page has a 3D button'); await ev(`document.querySelector('a.btn-3d').click()`);
      ok(await until(`location.pathname.endsWith('viewer.html') && document.getElementById('disease').value === 'copd'`), lang + ': the viewer opens the same disease'); let s = await S(); ok(s.lang === lang && s.dir === (lang === 'ar' ? 'rtl' : 'ltr'), lang + ': same language');
      await ev(`(() => { const d = document.getElementById('disease'); d.value = 'pneumothorax'; d.onchange({ target: d }); })()`); s = await S(); ok(s.back === '../index.html#/d/chest/copd/exam', lang + ': still leads to the page that launched it');
      if (lang === 'ar') await ev(`document.getElementById('bLang').click()`); await ev(`document.getElementById('back').click()`); ok(await until(`!location.pathname.includes('batinah3d') && location.hash === '#/d/chest/copd/exam' && !!document.querySelector('a.btn-3d')`), lang + ': back on the same page and tab'); ok(await until(`document.documentElement.lang === 'en'`, 3000), lang + ': the app takes the language set in the viewer');
    }
  });
  await T('language', async () => {
    await view('?section=heart&disease=vsd&stage=100'); let s = await S(); const ar = `(document.querySelector('header').textContent + [...document.querySelectorAll('.tabs,.tools,#axes,#steps,label,h2')].map(e => e.textContent).join(' '))`;
    ok(s.lang === 'en' && !/[\u0600-\u06ff]/.test((await ev(ar)).replace('عربي', '')), 'English is the default and its controls have no Arabic'); await ev(`document.getElementById('bLang').click()`); s = await S(); ok(s.lang === 'ar' && s.sel === 'vsd' && /[\u0600-\u06ff]/.test(s.now) && await ev(`localStorage.getItem('batinah_lang')`) === 'ar', 'switching keeps the disease and is remembered'); ok(await ev(`document.getElementById('rStage').value`) === '100', 'switching keeps the stage');
  });
  await T('without WebGL', async () => {
    await view('?section=chest&disease=copd&nogl=1'); let s = await S(); ok(!s.gl && await ev(`!!document.querySelector('#fallback img')`) && s.sel === 'copd', 'still image of the organ and the stages'); await view('?section=chest&disease=influenza&nogl=1'); s = await S(); ok(!!s.na && !await ev(`!!document.querySelector('#fallback img')`), 'missing disease: no picture of something else');
  });
  ok(!errors.length, 'no script errors: ' + [...new Set(errors)].slice(0, 3).join(' | '));
} finally { try { await send('Browser.close'); } catch (e) {} srv.close(); srv.closeAllConnections(); await sleep(600); try { proc.kill(); } catch (e) {} try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) {} }
console.log(`\n${pass} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
