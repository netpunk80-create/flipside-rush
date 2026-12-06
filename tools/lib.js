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
    // World hazards (geysers, lava, gates, darts, ...) are pushed straight from planNext too.
    s = s.split('passed:false,seed:genRandom()*1000,phrase:patternName').join('passed:false,st,seed:genRandom()*1000,phrase:patternName');
    sub('obs: obs.map(o => ({ ...rect(o), type: o.type,',
      'orbsGot: runStats ? runStats.orbs : 0, seeds: obs.map(o => [Math.round(o.seed * 1000), o.st, o.type, o.floor ? 1 : 0, o.passed ? 1 : 0]), obs: obs.map(o => ({ ...rect(o), type: o.type,');
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flipside-'));
  for (const f of ['index.html', 'world-preview.html', 'music-preview.html', 'pond-preview.html', 'game.css']) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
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
      const pl = s.player, x0 = s.PX, x1 = s.PX + s.PS, onFloor = pl.g === 1;
      // One-shot Volcano geysers: predict the hot footprint, including a charging vent.
      // Do not flip through the preceding jet while it still overlaps the player.
      const vents=s.obs.filter(r=>r.geyser);
      const vent=vents.filter(r=>r.x+r.w>x0-4).sort((a,b)=>a.x-b.x)[0];
      if(pl.grounded&&vent&&vent.geyser.floor===onFloor&&vent.x-x1<s.speed*.65){
        const busy=s.obs.some(r=>!r.off&&r.x<x1+4&&r.x+r.w>x0-4);
        if(!busy){tap();return;}
      }
      // Space zero-g (the game's ZERO_DRIFT): inside a zone, steer toward the next gate's gap by reversing the
      // drift; just before a zone, start from the surface nearer the first gap.
      const gates = s.obs.filter(r => r.gate); s.obs = s.obs.filter(r => !r.gate);
      const zone = (s.zero || []).find(z => z.x - 1.2 * s.speed < x1 && z.x + z.w > x0);
      if (zone) {
        const I = s.cBot - s.cTop, yc = pl.y + s.PS / 2, inside = zone.x <= x0 + s.PS / 2;
        const next = gates.filter(r => r.x + r.w > x0 - 2).sort((a, b) => a.x - b.x)[0];
        if (inside) {
          if (next) { const target = s.cTop + next.gate.gc * I, want = target > yc ? 1 : -1; if (Math.abs(target - yc) > 8 && pl.g !== want) tap(); }
          return;
        }
        // before the zone: start from the surface nearer the first gap, but only when nothing else is in the way
        const busy = s.obs.some(r => !r.off && r.x < x1 + 0.4 * s.speed && r.x + r.w > x0 - 4);
        if (next && pl.grounded && !busy) { const target = s.cTop + next.gate.gc * I, want = target > yc ? 1 : -1;
          if (pl.g !== want && Math.abs(target - yc) > I / 2) { tap(); return; } }
      }
      if (!pl.grounded) return;
      // Factory pistons (the game's PRESS_* values): flip off your surface before its pistons slam over you,
      // but only when the far side stays quiet for the whole flip.
      const presses = s.obs.filter(r => r.press); s.obs = s.obs.filter(r => !r.press);
      if (presses.length) {
        const bp = s.bpm / 60, Dp = s.cBot - s.cTop - s.PS, tfp = (-V + Math.sqrt(V * V + 2 * G * Dp)) / G;
        const out = (pr, tau) => { const ph = (((s.beat + tau * bp - pr.press.at) % 6) + 6) % 6; return ph < 0.5 || ph > 5.96; };   // the game's PRESS_CYCLE and PRESS_OUT
        const over = (pr, tau) => pr.pzx - s.speed * tau < x1 + 6 && pr.pzx + pr.pzw - s.speed * tau > x0 - 6;
        const hits = (floor, a, b) => presses.some(pr => pr.press.floor === floor && [...Array(21)].some((_, i) => { const tau = a + (b - a) * i / 20; return over(pr, tau) && out(pr, tau); }));
        if (hits(onFloor, 0, tfp * 0.6 + 0.12) && !hits(!onFloor, tfp * 0.4, tfp + 0.05) && !hits(onFloor, 0, 0.04)) { tap(); return; }
        if (presses.some(pr => over(pr, 0))) return;   // inside the gauntlet the pistons decide when to flip
      }
      // Jungle darts: a locked trap fires down your lane, so leave it; never flip into a lane a dart is headed down.
      const darts = s.obs.filter(r => r.dart); s.obs = s.obs.filter(r => !r.dart);
      const myLane = onFloor ? 1 : -1, live = d => d.dart.aim && (!d.dart.fired || d.x + d.w > x0 - 4);
      if (darts.some(d => live(d) && d.dart.aim === myLane)) { tap(); return; }
      const dartBlocked = darts.some(d => live(d) && d.dart.aim === -myLane);
      // Candy gobstoppers: the ring marks the surface a ball strikes as it reaches you. Get to the other one in good
      // time, and never flip onto the struck side while a strike is close.
      const gobs = s.obs.filter(r => r.gob); s.obs = s.obs.filter(r => !r.gob);
      const nextGob = gobs.filter(r => r.gob.meet > s.beat - 0.05).sort((a, b) => a.gob.meet - b.gob.meet)[0];
      const gobToward = nextGob && nextGob.gob.meet - s.beat < 2.5 ? nextGob.gob.side : 0;   // surface to stay off
      if (pl.grounded && gobToward === myLane && !s.obs.some(r => !r.off && r.x < x1 + 0.45 * s.speed && r.x + r.w > x0 - 4)
          && !gobs.some(r => r.x < x1 + 0.5 * s.speed && r.x + r.w > x0 - 10)) { tap(); return; }
      // Sky sun pendulums (the game's SUN_* values): ride the side the next weight hangs from, and only flip
      // when the weight's swing stays clear of the whole flip and a moment after landing.
      const suns = s.obs.filter(r => r.sun); s.obs = s.obs.filter(r => !r.sun);
      let flipOK = () => !dartBlocked && gobToward !== -myLane && !gobs.some(r => r.x < x1 + 0.5 * s.speed && r.x + r.w > x0 - 10);
      if (suns.length) {
        const bp = s.bpm / 60, ppb = s.speed / bp, I = s.cBot - s.cTop, R = Math.min(36, I * 0.09), L = I - R - 2, SW = (k => k >= 1 ? 0 : Math.min(70 * Math.PI / 180, Math.acos(k)))((s.PS + R + 8) / (I - R - 2)), Dd = I - s.PS;
        const pivotX = sn => s.PX + s.PS / 2 + (sn.sun.pivot - s.beat) * ppb;
        const bobAt = (sn, tau) => { const th = SW * Math.sin(2 * Math.PI * (s.beat + tau * bp - sn.sun.pivot) / 2), y = L * Math.cos(th);
          return { x: pivotX(sn) + L * Math.sin(th) - s.speed * tau, y: sn.sun.top ? s.cTop + y : s.cBot - y }; };
        const tfl = (-V + Math.sqrt(V * V + 2 * G * Dd)) / G;
        flipOK = () => { for (let tau = 0; tau <= tfl + 0.25; tau += 0.004) {
          const d = Math.min(Dd, V * tau + G * tau * tau / 2), py = onFloor ? s.cBot - s.PS - d : s.cTop + d;
          for (const sn of suns) { const b = bobAt(sn, tau), cx = Math.max(x0 + 4, Math.min(b.x, x1 - 4)), cy = Math.max(py + 4, Math.min(b.y, py + s.PS - 4));
            if ((cx - b.x) ** 2 + (cy - b.y) ** 2 < (R + 4) ** 2) return false; } } return true; };
        const next = suns.filter(sn => pivotX(sn) > x0 - 10).sort((a, b) => pivotX(a) - pivotX(b))[0];
        if (next && pivotX(next) - x1 < 3.6 * ppb) { if (next.sun.top === onFloor && flipOK()) tap(); return; }
      }
      // Sea currents change gravity mid-flip (the game's CURRENT_PUSH): quicker with the flow, slower against it.
      const toward = onFloor ? -1 : 1, near0 = x0 - 4, cur = (s.currents || []).find(c => c.x < x1 + 260 && c.x + c.w > near0);
      const gf = cur ? 1 + 0.65 * cur.dir * toward : 1, D = s.cBot - s.cTop - s.PS;
      const tf = (-V + Math.sqrt(V * V + 2 * G * gf * D)) / (G * gf), reach = s.speed * tf;
      if (s.obs.some(r => !r.off && r.x < x1 + 4 && r.x + r.w > x0 - 4)) return;
      const clear = !s.obs.some(r => !r.off && r.x < x1 + reach + 10 && r.x + r.w > x0 - 4);
      const wall = s.obs.filter(r => r.type === 'wall' && !(r.pad && r.off) && r.x + r.w > x0).sort((a, b) => a.x - b.x)[0];
      if (wall) {
        // a loose cave rock blocks the surface it will land on, not the one it hangs from
        const blocks = wall.rock ? wall.rock === (onFloor ? 1 : -1) : onFloor ? wall.y + wall.h >= s.cBot - 1 : wall.y <= s.cTop + 1;
        const midNear = s.obs.some(r => r.type === 'mid' && !r.off && r.x < x1 + reach + 10 && r.x + r.w > x0 - 4);
        if (blocks && wall.x - x1 < reach + 45 && !midNear && flipOK()) { tap(); return; }
      }
      if (clear) {
        // Decide once per orb (this loop runs every 5 ms, so a per-tick roll would almost always chase).
        const far = onFloor ? -1 : 1, orb = s.orbs.find(o => o.pos === far && o.x > x0 && o.x - (x0 + s.PS / 2) < reach + 8);
        if (orb) { if (!(orb.b in decided)) decided[orb.b] = (skipped[s.stage] || 0) < skip ? (skipped[s.stage] = (skipped[s.stage] || 0) + 1, false) : Math.random() < chase; if (decided[orb.b] && flipOK()) tap(); }
      }
    }, 5);
  }, [chase, skip]);
}

module.exports = { ROOT, args, prepare, startRun, installBot, chromium, devices, path, fs };
