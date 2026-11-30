// Shared helpers for the Flipside Rush test scripts. Requires Playwright with Chromium.
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium, devices } = require('playwright');

const ROOT = path.resolve(__dirname, '..');

// Simple --name value argument parsing.
function args(defaults) {
  const out = { ...defaults }, a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) {
    const k = a[i].slice(2), v = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : 'true';
    out[k] = typeof defaults[k] === 'number' ? Number(v) : v;
  }
  return out;
}

// Copy the site to a temp folder, optionally starting runs at a given progress
// (and its stage) and exposing obstacle seeds through window.__fs(). The game code
// lives in game.js, which every page loads, so the test hooks are applied there.
function prepare(page = 'index.html', { score = 0, seeds = false } = {}) {
  let s = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8');
  const sub = (a, b) => { if (!s.includes(a)) throw new Error(`game.js: test hook not found: ${a}`); s = s.replace(a, b); };
  if (score) {
    const len = +(s.match(/const STAGE_LEN = (\d+);/) || [0, 40])[1];
    sub('score = 0; progress = 0; newBest = false; crushed = false; side = 1;', `score = ${score}; progress = ${score}; newBest = false; crushed = false; side = 1;`);
    sub('shownStage = 1; tr = null;', `shownStage = ${Math.floor(score / len) + 1}; tr = null;`);
  }
  // Each obstacle is tagged with the stage that planned it (shownStage only changes partway
  // through the warp), and reports whether the player has passed it.
  if (seeds) {
    sub('o.passed=false;o.seed=genRandom()*1000;', 'o.passed=false;o.seed=genRandom()*1000;o.st=st;');
    sub('obs: obs.map(o => ({ ...rect(o), type: o.type,',
      'orbsGot: runStats ? runStats.orbs : 0, seeds: obs.map(o => [Math.round(o.seed * 1000), o.st, o.type, o.floor ? 1 : 0, o.passed ? 1 : 0]), obs: obs.map(o => ({ ...rect(o), type: o.type,');
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flipside-'));
  for (const f of ['index.html', 'world-preview.html', 'music-preview.html', 'game.css']) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  fs.writeFileSync(path.join(dir, 'game.js'), s);
  return 'file://' + path.join(dir, page);
}

// Start a normal run (skipping the first-run tutorial) or the daily challenge.
async function startRun(page, { daily = false } = {}) {
  if (daily) { await page.click('#daily-play'); await page.waitForTimeout(200); return; }
  await page.mouse.click(300, 300); await page.waitForTimeout(300);
  if (await page.isVisible('#tutorial-skip')) { await page.click('#tutorial-skip'); await page.waitForTimeout(300); }
  if (await page.evaluate(() => window.__fs().state) !== 'play') { await page.mouse.click(300, 300); await page.waitForTimeout(200); }
}

// In-page bot. It never flips while something overlaps the player or a floating
// hazard is near, flips for walls at the last safe moment, and (with probability
// `chase`) flips to collect orbs on the far surface. With `skip`, it passes up the first
// far-surface orb of each stage. It also keeps a short trace.
async function installBot(page, { chase = 1, skip = 0 } = {}) {
  await page.evaluate(([chase, skip]) => {
    const G = 5200, V = 380, tap = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    window.__trace = []; const decided = {}, skipped = {};
    setInterval(() => {
      const s = window.__fs(); if (s.state !== 'play') return;
      window.__trace.push({ y: Math.round(s.player.y), g: s.player.g, grounded: s.player.grounded, hh: Math.round(s.hh), world: s.world,
        near: s.obs.filter(r => r.x < 420 && r.x + r.w > 60).map(r => `${r.type}${r.sw ? '(switch)' : ''} x${Math.round(r.x)} y${Math.round(r.y)} h${Math.round(r.h)}`) });
      if (window.__trace.length > 20) window.__trace.shift();
    }, 50);
    setInterval(() => {
      const s = window.__fs(); if (s.state !== 'play' || s.paused) return;
      const pl = s.player; if (!pl.grounded) return;
      const x0 = s.PX, x1 = s.PX + s.PS, onFloor = pl.g === 1;
      // Sea currents change gravity mid-flip (the game's CURRENT_PUSH): quicker with the flow, slower against it.
      const toward = onFloor ? -1 : 1, near0 = x0 - 4, cur = (s.currents || []).find(c => c.x < x1 + 260 && c.x + c.w > near0);
      const gf = cur ? 1 + 0.5 * cur.dir * toward : 1, D = s.cBot - s.cTop - s.PS;
      const tf = (-V + Math.sqrt(V * V + 2 * G * gf * D)) / (G * gf), reach = s.speed * tf;
      if (s.obs.some(r => !r.off && r.x < x1 + 4 && r.x + r.w > x0 - 4)) return;
      const clear = !s.obs.some(r => !r.off && r.x < x1 + reach + 10 && r.x + r.w > x0 - 4);
      const wall = s.obs.filter(r => r.type === 'wall' && r.x + r.w > x0).sort((a, b) => a.x - b.x)[0];
      if (wall) {
        const blocks = onFloor ? wall.y + wall.h >= s.cBot - 1 : wall.y <= s.cTop + 1;
        const midNear = s.obs.some(r => r.type === 'mid' && !r.off && r.x < x1 + reach + 10 && r.x + r.w > x0 - 4);
        if (blocks && wall.x - x1 < reach + 45 && !midNear) { tap(); return; }
      }
      if (clear) {
        // Decide once per orb (this loop runs every 5 ms, so a per-tick roll would almost always chase).
        const far = onFloor ? -1 : 1, orb = s.orbs.find(o => o.pos === far && o.x > x0 && o.x - (x0 + s.PS / 2) < reach + 8);
        if (orb) { if (!(orb.b in decided)) decided[orb.b] = (skipped[s.stage] || 0) < skip ? (skipped[s.stage] = (skipped[s.stage] || 0) + 1, false) : Math.random() < chase; if (decided[orb.b]) tap(); }
      }
    }, 5);
  }, [chase, skip]);
}

module.exports = { ROOT, args, prepare, startRun, installBot, chromium, devices, path, fs };
