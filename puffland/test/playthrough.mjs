// Puffland full clear: Chromium and WebKit, iPhone landscape 844x390.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); }
catch { pw = require('/home/ubuntu/.local/lib/python3.12/site-packages/playwright/driver/package/index.js'); }

const { chromium, webkit } = pw;
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = process.env.PUFF_OUT || '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });
const port = 8791;

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.ttf': 'font/ttf',
};
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  if (u.endsWith('/')) u += 'index.html';
  const fp = path.join(repo, u.replace(/^\//, ''));
  if (!fp.startsWith(repo)) { res.writeHead(403); res.end(); return; }
  fs.readFile(fp, (err, data) => {
    if (err) { res.writeHead(404); res.end('no'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(fp)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  });
});
await new Promise((r) => server.listen(port, '127.0.0.1', r));
const PAGE = 'http://127.0.0.1:' + port + '/puffland/?nosw=1';

async function run(browserType, name, shots) {
  const errors = [];
  const launch = { headless: true };
  if (name === 'chromium') {
    launch.args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
  }
  const browser = await browserType.launch(launch);
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(PAGE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.PUFF && window.PUFF.version === 'v1.1' && window.__booted && window.PUFF.artReady);
  if (shots) await page.screenshot({ path: path.join(OUT, 'puffland-title.png') });

  await page.evaluate(() => window.PUFF.start());
  await page.waitForTimeout(200);
  if (shots) {
    await page.evaluate(() => window.PUFF.closeup(true));
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(OUT, 'puffland-hero.png') });
    await page.evaluate(() => window.PUFF.closeup(false));
  }
  await page.waitForTimeout(400);
  if (shots) await page.screenshot({ path: path.join(OUT, 'puffland-opening.png') });

  await page.evaluate(() => { window.PUFF.enableBot(true); window.PUFF.frozen = true; });
  const marks = { enemies: false, power: false, cave: false, sky: false, goal: false, shaft: false };
  const started = Date.now();
  let last = null;
  while (Date.now() - started < 360000) {
    const live = await page.evaluate(() => { window.PUFF.simOnce(10); return { s: window.PUFF.state(), m: window.PUFF.mode(), fps: window.PUFF.fps() }; });
    last = live;
    const s = live.s;
    if (shots) await page.waitForTimeout(40);
    if (shots) {
      if (!marks.enemies && s.x > 53 && s.x < 58) {
        marks.enemies = true;
        await page.screenshot({ path: path.join(OUT, 'puffland-enemies.png') });
      }
      if (!marks.power && (s.balloon || (s.x > 142 && s.x < 150))) {
        marks.power = true;
        await page.screenshot({ path: path.join(OUT, 'puffland-powerup.png') });
      }
      if (!marks.cave && s.section === 'grotto' && s.x > 228 && s.onG) {
        marks.cave = true;
        await page.evaluate(() => window.PUFF.ensureCave && window.PUFF.ensureCave());
        await page.waitForTimeout(1100);
        await page.screenshot({ path: path.join(OUT, 'puffland-grotto.png') });
      }
      if (!marks.shaft && s.x > 80 && s.x < 90 && s.y > 5) {
        marks.shaft = true;
        await page.screenshot({ path: path.join(OUT, 'puffland-shaft.png') });
      }
      if (!marks.sky && s.section === 'finale' && s.x > 312 && s.x < 336) {
        marks.sky = true;
        await page.waitForTimeout(700);
        await page.screenshot({ path: path.join(OUT, 'puffland-finale.png') });
      }
      if (!marks.goal && (s.mode === 'goal' || live.m === 'results')) {
        marks.goal = true;
        await page.screenshot({ path: path.join(OUT, 'puffland-goal.png') });
      }
    }
    if (live.m === 'results' || s.won || s.mode === 'results') break;
    if (live.m === 'over') break;
    await page.waitForTimeout(80);
  }
  if (shots) {
    await page.waitForFunction(() => window.PUFF.mode() === 'results', null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'puffland-results.png') });
  }

  const perf = await page.evaluate(() => new Promise((resolve) => {
    let n = 0; const t0 = performance.now();
    function tick() { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(tick); else resolve({ frames: n, fps: window.PUFF.fps() }); }
    requestAnimationFrame(tick);
  }));

  await browser.close();
  return { name, last, errors, perf, marks };
}

const only = process.env.PUFF_ONLY;
const jobs = [];
if (!only || only === 'chromium') jobs.push(run(chromium, 'chromium', true));
if (!only || only === 'webkit') jobs.push(run(webkit, 'webkit', false));
const reports = [];
for (const j of jobs) reports.push(await j);
server.close();

let failed = false;
for (const r of reports) {
  const won = r.last && (r.last.m === 'results' || (r.last.s && r.last.s.won) || (r.last.s && r.last.s.mode === 'goal'));
  const cleared = r.last && (r.last.m === 'results' || (r.last.s && r.last.s.mode === 'results'));
  console.log(JSON.stringify({
    browser: r.name, cleared, won, mode: r.last && r.last.m,
    state: r.last && r.last.s, fps: r.perf, errors: r.errors, marks: r.marks,
  }, null, 2));
  const realErrors = r.errors.filter((e) => !/audio device/i.test(e));
  if (!cleared || realErrors.length) failed = true;
  if (r.name === 'chromium' && !(r.marks.enemies && r.marks.power && r.marks.cave && r.marks.sky && r.marks.goal && r.marks.shaft)) failed = true;
  if (r.name === 'chromium' && !fs.existsSync(path.join(OUT, 'puffland-hero.png'))) failed = true;
}
process.exit(failed ? 1 : 0);
