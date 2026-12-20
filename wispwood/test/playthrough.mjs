// WISPWOOD playthrough: Chromium and WebKit, iPhone landscape 844x390.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const require = createRequire('/tmp/wispwood-tools/node_modules/playwright/package.json');
const { chromium, webkit } = require('playwright');

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });
const port = 8777;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  if (u.endsWith('/')) u += 'index.html';
  const fp = path.join(repo, u === '/' ? 'index.html' : u);
  if (!fp.startsWith(repo)) { res.writeHead(403); res.end(); return; }
  fs.readFile(fp, (err, data) => {
    if (err) { res.writeHead(404); res.end('no'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(fp)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  });
});
await new Promise((r) => server.listen(port, '127.0.0.1', r));
const PAGE = 'http://127.0.0.1:' + port + '/wispwood/';

const BOT = fs.readFileSync(path.join(repo, 'wispwood/test/bot.js'), 'utf8');

async function run(browserType, name, shots) {
  const errors = [];
  const browser = await browserType.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(PAGE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.WW && window.WW.version === 'v1.0');
  if (shots) await page.screenshot({ path: path.join(OUT, 'wispwood-title.png') });

  await page.evaluate(() => window.WW.start());
  await page.waitForTimeout(400);
  if (shots) await page.screenshot({ path: path.join(OUT, 'wispwood-root-ledge.png') });
  if (shots) await page.screenshot({ path: path.join(OUT, 'wispwood-awakening.png') });

  await page.addScriptTag({ content: BOT });
  const botPromise = page.evaluate(async () => window.__wispBot());
  const seen = {};
  const names = { grove: 'wispwood-glowgrove.png', cavern: 'wispwood-caverns.png', shrine: 'wispwood-flare-shrine.png', aim: 'wispwood-flare-aim.png', glide: 'wispwood-feather-chasm.png', escape: 'wispwood-rising.png', heart: 'wispwood-heart.png' };
  const started = Date.now();
  while (Date.now() - started < 180000) {
    const live = await page.evaluate(() => ({ shots: window.__wispShots || {}, st: window.__wispLive || null, mode: window.WW.state().mode }));
    if (shots) {
      for (const k of Object.keys(names)) {
        if (live.shots[k] && !seen[k]) {
          seen[k] = true;
          await page.screenshot({ path: path.join(OUT, names[k]) });
        }
      }
    }
    if (live.st && live.st.won) break;
    if (live.mode === 'results') break;
    await page.waitForTimeout(120);
  }
  const result = await botPromise;
  if (shots) {
    await page.screenshot({ path: path.join(OUT, 'wispwood-finale.png') });
    await page.waitForFunction(() => window.WW.state().mode === 'results', null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, 'wispwood-results.png') });
    await page.evaluate(() => window.WW.showSettings());
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, 'wispwood-settings.png') });
  }

  // performance sample on the title/play canvas
  const perf = await page.evaluate(() => new Promise((resolve) => {
    let n = 0; const t0 = performance.now();
    function tick() { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(tick); else resolve(n); }
    requestAnimationFrame(tick);
  }));

  await browser.close();
  return { name, result, errors, perf };
}

const only = process.env.WW_ONLY;
const jobs = [];
if (!only || only === 'chromium') jobs.push(run(chromium, 'chromium', true));
if (!only || only === 'webkit') jobs.push(run(webkit, 'webkit', false));
const reports = [];
for (const j of jobs) reports.push(await j);
server.close();

let failed = false;
for (const r of reports) {
  const ok = r.result && r.result.won && r.errors.length === 0;
  console.log(JSON.stringify({ browser: r.name, won: r.result && r.result.won, time: r.result && r.result.time, deaths: r.result && r.result.deaths, fps: r.perf, errors: r.errors, shots: r.result && r.result.shots }, null, 2));
  if (!ok) failed = true;
}
process.exit(failed ? 1 : 0);
