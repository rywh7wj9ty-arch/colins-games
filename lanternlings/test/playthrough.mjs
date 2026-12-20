// Scripted playthrough of Glowmoth Hollow at iPhone landscape size.
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { pathToFileURL } from 'url';

const require = createRequire(import.meta.url);
let pw;
try {
  pw = await import('playwright');
} catch {
  const p = process.env.PLAYWRIGHT_PATH || '/home/ubuntu/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.js';
  pw = await import(pathToFileURL(p).href);
}
const { chromium, webkit } = pw.chromium ? pw : pw.default;

const OUT = process.env.LANTERN_OUT || '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.LANTERN_URL || 'http://127.0.0.1:8765/lanternlings/';

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file });
  console.log('shot', file);
}

async function runBot(page) {
  return page.evaluate(() => {
    const L = window.__lantern;
    L.hold(true);
    function plats() {
      return L.state.plats.filter((p) => !(p.gate && L.state.gateOpen));
    }
    function solid(px, py) {
      return plats().some((p) => px >= p.x && px <= p.x + p.w && py >= p.y - 6 && py <= p.y + 14);
    }
    function nextLedge(x, y) {
      let best = null;
      for (const p of plats()) {
        if (p.y < y - 24 && p.y > y - 160 && p.x + p.w > x - 40 && p.x < x + 220) {
          if (!best || p.y > best.y) best = p;
        }
      }
      return best;
    }
    let last = { x: 0, y: 0 };
    let stuck = 0;
    const marks = {};
    for (let i = 0; i < 12000; i++) {
      const s = L.snapshot();
      if (!marks[s.section]) marks[s.section] = { x: s.x, y: s.y, t: s.playT };
      if (s.swing && !marks.swing) marks.swing = { x: s.x, y: s.y };
      if (s.moth > 0.55 && !marks.moth) marks.moth = true;
      if (s.finished) return { ok: true, snap: s, marks, deaths: s.deaths };
      if (s.deaths > 8) return { ok: false, reason: 'deaths', snap: s, marks };
      if (Math.hypot(s.x - last.x, s.y - last.y) < 1.2) stuck++;
      else stuck = 0;
      last = { x: s.x, y: s.y };

      let x = 1, jump = false, grab = false, swap = false;
      if (s.grounded && !solid(s.x + 34, s.y + 24) && s.y < 1060) jump = true;
      if (s.y > 1000 && s.x > 2660 && s.x < 2820) jump = true;
      if (s.grounded && s.x > 2860 && s.x < 2960 && s.y > 900) jump = true;
      if (!s.lever && s.x > 3180 && s.x < 3520) { x = s.x < 3340 ? 1 : -1; grab = true; }
      if (!s.gateOpen && s.x > 3490) x = -1;
      if (s.gateOpen && s.x > 3480 && s.x < 3580 && s.grounded) jump = true;

      if (s.section === 'falls' && s.grounded && !solid(s.x + 42, s.y + 26)) jump = true;

      if (s.section === 'tree' && s.y > 450) {
        const ledge = nextLedge(s.x, s.y);
        if (ledge) {
          const cx = ledge.x + ledge.w * 0.5;
          x = cx > s.x + 8 ? 1 : cx < s.x - 8 ? -1 : 0.2;
          if (s.grounded && s.y > ledge.y + 28) jump = true;
        } else if (s.grounded) {
          jump = true;
          x = 1;
        }
      }

      if (s.section === 'finale') {
        x = 1;
        if (s.flowers < 7 && s.x > 5980 && s.x < 7520) {
          // small weave so the thread brushes every lantern flower
          x = (Math.floor(s.x / 70) % 2) ? 1 : 0.15;
        }
        if (s.grounded && !solid(s.x + 30, s.y + 24)) jump = true;
      }

      if (stuck > 28) jump = true;
      if (stuck > 70) swap = true;
      if (stuck > 150) return { ok: false, reason: 'stuck', snap: s, marks };

      L.setInput({ x, jump, jumpPressed: jump, grab, grabPressed: grab, swap, swapPressed: swap });
      L.tick(2);
      if (jump) {
        L.setInput({ x, jump: true });
        L.tick(16);
      }
    }
    return { ok: false, reason: 'timeout', snap: L.snapshot(), marks };
  });
}

async function run(browserType, name) {
  const errors = [];
  const browser = await browserType.launch({
    headless: true,
    args: name === 'chromium' ? ['--enable-unsafe-swiftshader'] : [],
  });
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: name === 'webkit',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  const t0 = Date.now();
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__lantern && window.__lantern.ready, null, { timeout: 20000 });

  if (name === 'chromium') {
    await shot(page, 'lanternlings_title.png');
    await page.click('#bSet');
    await page.waitForTimeout(150);
    await shot(page, 'lanternlings_settings.png');
    await page.click('#settings .back');
    await page.click('#bStats');
    await page.waitForTimeout(150);
    await shot(page, 'lanternlings_stats.png');
    await page.click('#stats .back');
  }

  await page.evaluate(() => window.__lantern.start());
  await page.waitForTimeout(200);

  // Drive the sim, pausing to photograph each section.
  await page.evaluate(() => { window.__lanternSeen = {}; });
  let result = null;
  for (let guard = 0; guard < 220; guard++) {
    result = await runBotChunk(page);
    if (result.shot) {
      await page.evaluate((cam) => {
        if (cam) window.__lantern.lookAt(cam.x, cam.y);
      }, result.cam);
      await page.waitForTimeout(80);
      if (name === 'chromium') await shot(page, result.shot);
    }
    if (result.done || result.fail) break;
  }

  const snap = await page.evaluate(() => window.__lantern.snapshot());
  if (name === 'chromium') {
    await page.waitForTimeout(80);
    // let finale timer finish if needed
    await page.evaluate(() => {
      const L = window.__lantern;
      for (let i = 0; i < 2000 && !L.snapshot().finished; i++) L.tick(8);
    });
    await page.waitForTimeout(100);
    await shot(page, 'lanternlings_results.png');
  }

    // performance sanity: a short real-time burst during play
  await page.evaluate(() => {
    if (window.__lantern.mode !== 'play') window.__lantern.start();
    window.__lantern.hold(false);
  });
  const perf = await page.evaluate(async () => {
    const L = window.__lantern;
    L.hold(false);
    const start = performance.now();
    let frames = 0;
    await new Promise((resolve) => {
      function f() {
        frames++;
        if (performance.now() - start < 1000) requestAnimationFrame(f);
        else resolve();
      }
      requestAnimationFrame(f);
    });
    return { fps: frames, quality: L.quality() };
  });

  await browser.close();
  const elapsed = Date.now() - t0;
  const ok = !!(result && result.done) && errors.length === 0 && snap.finished;
  console.log(JSON.stringify({ name, ok, errors, snap, result, perf, elapsed }, null, 2));
  return { ok, errors, snap, perf, name };
}

async function runBotChunk(page) {
  return page.evaluate(() => {
    const L = window.__lantern;
    const seenIn = window.__lanternSeen || (window.__lanternSeen = {});
    L.hold(true);
    function plats() {
      return L.state.plats.filter((p) => !(p.gate && L.state.gateOpen));
    }
    function solid(px, py) {
      return plats().some((p) => px >= p.x && px <= p.x + p.w && py >= p.y - 6 && py <= p.y + 14);
    }
    function nextLedge(x, y) {
      let best = null;
      for (const p of plats()) {
        if (p.oneWay && p.y < y - 24 && p.y > y - 150 && p.x + p.w > x - 80 && p.x < x + 280) {
          if (!best || p.y > best.y) best = p;
        }
      }
      return best;
    }
    const shots = {
      meadow: 'lanternlings_meadow.png',
      creek: 'lanternlings_creek.png',
      pulley: 'lanternlings_pulley.png',
      falls: 'lanternlings_falls.png',
      tree: 'lanternlings_tree.png',
      finale: 'lanternlings_finale.png',
    };
    let stuck = 0;
    let last = L.snapshot();
    for (let i = 0; i < 900; i++) {
      const s = L.snapshot();
      if (s.finished) return { done: true, snap: s };
      if (s.deaths > 24) return { fail: true, reason: 'deaths', snap: s };
      if (!seenIn[s.section]) {
        seenIn[s.section] = 1;
        return { shot: shots[s.section], cam: { x: s.x, y: s.y - 20 } };
      }
      if (s.swing && !seenIn.swing) {
        seenIn.swing = 1;
        return { shot: 'lanternlings_swing.png', cam: { x: s.x, y: s.y } };
      }
      if (s.section === 'falls' && !seenIn.fallsShot) {
        seenIn.fallsShot = 1;
        return { shot: 'lanternlings_waterfall.png', cam: { x: s.x, y: s.y - 10 } };
      }
      if (s.section === 'tree' && s.y < 900 && !seenIn.treeClimb) {
        seenIn.treeClimb = 1;
        return { shot: 'lanternlings_tree_climb.png', cam: { x: s.x, y: s.y } };
      }
      if (s.section === 'finale' && s.flowers >= 4 && !seenIn.constellation) {
        seenIn.constellation = 1;
        return { shot: 'lanternlings_constellation.png', cam: { x: s.x, y: s.y - 30 } };
      }
      if (s.moth > 0.72 && !s.finished && !seenIn.moth) {
        seenIn.moth = 1;
        return { shot: 'lanternlings_moth.png', cam: { x: 45600, y: 220 } };
      }
      if (Math.hypot(s.x - last.x, s.y - last.y) < 1.2) stuck++;
      else stuck = 0;
      last = s;
      let x = 1, jump = false, grab = false, swap = false;
      if (s.grounded && !solid(s.x + 36, s.y + 24) && s.y < 1460 && !(s.x > 34720 && s.x < 34920)) jump = true;
      if (s.y > 1180 && s.x > 17640 && s.x < 17940) jump = true;
      if (!s.lever && s.x > 20400 && s.x < 21600) { x = s.x < 20840 ? 1 : -1; grab = true; }
      if (!s.gateOpen && s.x > 21420) x = -1;
      if (s.gateOpen && s.x > 21380 && s.x < 21640 && s.grounded) jump = true;
      if (s.section === 'falls' && s.grounded && !solid(s.x + 44, s.y + 26) && s.x < 34720) jump = true;
      if (s.swing && s.x > 0 && s.vy > -30) jump = true;
      if (s.section === 'tree' && s.oy + 80 < s.y) {
        L.setInput({ swap: true, swapPressed: true, jump: s.wrap >= 0, jumpPressed: s.wrap >= 0 });
        L.tick(3);
        continue;
      }
      if (s.section === 'tree' && s.wrap >= 0) {
        L.setInput({ x: 0, jump: true, jumpPressed: true });
        L.tick(2);
      }
      if (s.section === 'tree' && s.y > 1460) {
        x = 1; jump = false;
      } else if (s.section === 'tree' && s.y > 400) {
        const ledge = nextLedge(s.x, s.y);
        if (ledge && s.grounded) {
          const cx = ledge.x + ledge.w * 0.5;
          x = cx > s.x + 8 ? 1 : cx < s.x - 8 ? -1 : 0;
          if (s.x < 34840 && x < 0) x = 1;
          L.setInput({ x, jump: true, jumpPressed: true });
          L.tick(1);
          for (let k = 0; k < 55; k++) {
            L.setInput({ x, jump: true });
            L.tick(1);
            if (L.snapshot().vy > 0) break;
          }
          for (let k = 0; k < 50; k++) {
            const a = L.snapshot();
            L.setInput({ x: cx > a.x + 4 ? 1 : cx < a.x - 4 ? -1 : 0, jump: false });
            L.tick(1);
            if (L.snapshot().grounded) break;
          }
          continue;
        }
        if (s.grounded) { jump = true; x = 1; }
        else { jump = false; x = s.x < 35240 ? 1 : -1; }
      }
      if (s.y < 420 && s.x < 36200) x = 1;
      if (s.section === 'finale') {
        if (s.flowers < 7) x = s.x < 44800 ? 1 : -1;
        else x = s.x < 45400 ? 1 : 0;
      }
      if (stuck > 28) jump = true;
      if (stuck > 70) swap = true;
      if (stuck > 180) return { fail: true, reason: 'stuck', snap: s };
      L.setInput({ x, jump, jumpPressed: jump, grab, grabPressed: grab, swap, swapPressed: swap });
      L.tick(2);
      if (jump) { L.setInput({ x, jump: true }); L.tick(16); }
    }
    return { cont: true, snap: L.snapshot() };
  });
}

const only = process.env.LANTERN_BROWSER;
const jobs = [];
if (!only || only === 'chromium') jobs.push(run(chromium, 'chromium'));
if (!only || only === 'webkit') jobs.push(run(webkit, 'webkit'));
const results = [];
for (const j of jobs) results.push(await j);
const bad = results.filter((r) => !r.ok);
if (bad.length) {
  console.error('PLAYTHROUGH FAILED', bad.map((b) => b.name));
  process.exit(1);
}
console.log('PLAYTHROUGH OK');
