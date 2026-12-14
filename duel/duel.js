/* Flipside Duel: a neon artillery duel against the computer.
   Both sides fire at the same moment. While your shell flies, hold to flip gravity. */
(() => {
'use strict';

// ---- Constants (world units; the world is 1600 x 900 and scales to fit) ----
const W = 1600, H = 900, COL = 2, NC = W / COL;
const G = 520, DT = 1 / 120, FLIP_MAX = 0.9;
const TANK_R = 24, BLAST_R = 60, MIN_V = 220, MAX_V = 980;
const AIM_TIME = 15, MAX_WIND = 110;
const D2R = Math.PI / 180;
const CYAN = '#63e4ee', PINK = '#f04aa6', GOLD = '#ffd766';
const DIFF = {
  easy:   { ang: 7,   pow: 0.09,  flip: 0,    label: 'Easy' },
  normal: { ang: 3.5, pow: 0.045, flip: 0.35, label: 'Normal' },
  hard:   { ang: 1.6, pow: 0.02,  flip: 0.8,  label: 'Hard' },
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

// ---- Saved data ----
const store = (() => { try { return JSON.parse(localStorage.getItem('flipduel.v1')) || {}; } catch (e) { return {}; } })();
store.rec = store.rec || {};
for (const k in DIFF) store.rec[k] = store.rec[k] || { w: 0, l: 0, d: 0 };
const save = () => { try { localStorage.setItem('flipduel.v1', JSON.stringify(store)); } catch (e) {} };

// ---- Sound (synthesized, no files) ----
const sfx = (() => {
  let ac = null, master = null, nb = null, muted = !!store.muted;
  function init() {
    if (ac) return;
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.6; master.connect(ac.destination);
  }
  function tone(f0, f1, dur, type = 'sine', vol = 0.3, delay = 0) {
    if (!ac) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq) {
    if (!ac) return;
    if (!nb) { nb = ac.createBuffer(1, ac.sampleRate * 1.5 | 0, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nb; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(80, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur);
  }
  return {
    resume() { init(); if (ac && ac.state === 'suspended') ac.resume(); },
    fire() { tone(180, 45, 0.3, 'triangle', 0.35); noise(0.18, 0.25, 2500); },
    boom() { noise(0.7, 0.55, 1800); tone(90, 30, 0.5, 'sine', 0.4); },
    flip() { tone(300, 900, 0.25, 'sawtooth', 0.07); },
    tick() { tone(880, 880, 0.05, 'square', 0.05); },
    hit() { tone(660, 220, 0.25, 'square', 0.08); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.2, i * 0.12)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.98, 0.28, 'triangle', 0.2, i * 0.15)); },
    get muted() { return muted; },
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.6; },
  };
})();

// ---- Canvas and view ----
const cv = document.getElementById('c'), cx = cv.getContext('2d');
let cw = 0, ch = 0, dpr = 1, sc = 1, ox = 0, oy = 0;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2); cw = innerWidth; ch = innerHeight;
  cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  sc = Math.min(cw / W, ch / H); ox = (cw - W * sc) / 2; oy = (ch - H * sc) / 2;
  document.getElementById('rotate-note').hidden = !(coarse && ch > cw);
}
addEventListener('resize', resize);

// ---- State ----
const terrain = new Float32Array(NC + 1);
const tanks = [
  { x: 0, y: 0, hp: 100, shown: 100, color: CYAN, angle: 45 * D2R, power: 620, shownAngle: 45 * D2R, vy: 0, fall0: null },
  { x: 0, y: 0, hp: 100, shown: 100, color: PINK, angle: 135 * D2R, power: 620, shownAngle: 135 * D2R, vy: 0, fall0: null },
];
let mode = 'menu', diff = DIFF[store.diff] ? store.diff : 'normal';
let side = store.side === 'right' ? 'right' : 'left'; // which side the player's tank is on
const facing = i => (i === 0) === (side === 'left') ? 45 * D2R : 135 * D2R; // starting barrel angle for tank i
const elev = a => Math.round((side === 'left' ? a : Math.PI - a) / D2R); // player's angle, measured from the side they face
let round = 1, wind = 0, timer = AIM_TIME, lastTick = 0;
let shells = [], parts = [], rings = [], texts = [];
let shake = 0, flipHeld = false, aiPlan = null, settleT = 0, overT = 0, thinkT = 0, acc = 0;
let lastMark = null, drag = null, paused = false;
let practice = false, banner = null; // practice: no timer, full arc, computer is a still target
let ghost = null, path = [], lastShot = null; // last shot's path and its angle/power
let stars = [], ridge = [];

// ---- Terrain ----
function ground(x) {
  const f = clamp(x / COL, 0, NC), i = Math.floor(f), j = Math.min(NC, i + 1), t = f - i;
  return terrain[i] * (1 - t) + terrain[j] * t;
}
function genTerrain() {
  const r = Math.random;
  const p = [r() * 6.28, r() * 6.28, r() * 6.28];
  const a = [40 + r() * 50, 20 + r() * 30, 8 + r() * 10];
  const f = [(1 + r()) * Math.PI / W, (3 + r() * 3) * Math.PI / W, (9 + r() * 8) * Math.PI / W];
  const hillH = 120 + r() * 200, hillW = 150 + r() * 150, hillX = W * (0.42 + r() * 0.16), base = H * (0.66 + r() * 0.08);
  for (let i = 0; i <= NC; i++) {
    const x = i * COL; let y = base;
    for (let k = 0; k < 3; k++) y += a[k] * Math.sin(x * f[k] + p[k]);
    y -= hillH * Math.exp(-(((x - hillX) / hillW) ** 2));
    terrain[i] = clamp(y, H * 0.28, H * 0.9);
  }
  // Distant ridge, for looks only.
  const q = [r() * 6.28, r() * 6.28];
  ridge = [];
  for (let x = -800; x <= W + 800; x += 16) ridge.push([x, H * 0.5 - 60 * Math.sin(x * 0.004 + q[0]) - 30 * Math.sin(x * 0.011 + q[1]) - 20]);
}
function flatten(x, r) {
  const i0 = Math.max(0, Math.floor((x - r) / COL)), i1 = Math.min(NC, Math.ceil((x + r) / COL));
  let s = 0; for (let i = i0; i <= i1; i++) s += terrain[i];
  const avg = s / (i1 - i0 + 1), blend = 40;
  const j0 = Math.max(0, Math.floor((x - r - blend) / COL)), j1 = Math.min(NC, Math.ceil((x + r + blend) / COL));
  for (let i = j0; i <= j1; i++) {
    const w = clamp(1 - (Math.abs(i * COL - x) - r) / blend, 0, 1);
    terrain[i] = terrain[i] * (1 - w) + avg * w;
  }
}
function crater(x, y, r) {
  const i0 = Math.max(0, Math.floor((x - r) / COL)), i1 = Math.min(NC, Math.ceil((x + r) / COL));
  for (let i = i0; i <= i1; i++) {
    const dx = i * COL - x, s = Math.sqrt(Math.max(0, r * r - dx * dx)), ny = y + s;
    if (terrain[i] < ny) terrain[i] = Math.min(H - 6, ny);
  }
}
function placeTanks() {
  const lx = W * (0.08 + Math.random() * 0.06), rx = W * (0.92 - Math.random() * 0.06);
  tanks[0].x = side === 'left' ? lx : rx;
  tanks[1].x = side === 'left' ? rx : lx;
  for (const t of tanks) { flatten(t.x, 34); t.y = ground(t.x); t.vy = 0; t.fall0 = null; }
}

// ---- Shells (shared by live flight and the computer's planning) ----
function muzzle(t, a) { return { x: t.x + Math.cos(a) * 30, y: t.y - 18 - Math.sin(a) * 30 }; }
function makeShell(i, a, v, flipAt) {
  const m = muzzle(tanks[i], a);
  return { owner: i, x: m.x, y: m.y, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, t: 0, flipLeft: FLIP_MAX, flipping: false, flipAt, trail: [], done: false };
}
function stepShell(s, flipOn) {
  const on = flipOn && s.flipLeft > 0;
  s.flipping = on; if (on) s.flipLeft -= DT;
  s.vx += wind * DT; s.vy += (on ? -G : G) * DT;
  s.x += s.vx * DT; s.y += s.vy * DT; s.t += DT;
}
function hitTest(s) {
  for (let i = 0; i < 2; i++) {
    if (i === s.owner && s.t < 0.3) continue;
    const t = tanks[i], dx = s.x - t.x, dy = s.y - (t.y - 12);
    if (dx * dx + dy * dy < TANK_R * TANK_R) return { kind: 'tank', tank: i };
  }
  if (s.y >= ground(s.x)) return { kind: 'ground' };
  if (s.x < -400 || s.x > W + 400 || s.y > H + 80 || s.t > 15) return { kind: 'out' };
  return null;
}
function simulate(i, a, v, flipAt) {
  const s = makeShell(i, a, v, flipAt);
  for (let n = 0; n < 2400; n++) {
    stepShell(s, flipAt != null && s.t >= flipAt);
    const h = hitTest(s);
    if (h) { h.x = s.x; h.y = s.y; return h; }
  }
  return { kind: 'out', x: s.x, y: s.y };
}

// ---- Computer opponent ----
// Finds the best shot by simulation, then adds aiming error that shrinks each round.
function planAI() {
  const d = DIFF[diff], tg = tanks[0], me = tanks[1];
  const flips = Math.random() < d.flip ? [null, 0.3, 0.6, 0.9, 1.2, 1.5] : [null];
  let best = { score: 1e9, a: 135, v: 600, f: null };
  const evalShot = (a, v, f) => {
    const h = simulate(1, a * D2R, v, f);
    let s;
    if (h.kind === 'tank' && h.tank === 0) s = 0;
    else if (h.kind === 'out') s = 5000;
    else s = Math.hypot(h.x - tg.x, (h.y - tg.y) * 0.5);
    if (Math.abs(h.x - me.x) < BLAST_R * 1.4 && Math.abs(h.y - me.y) < BLAST_R * 1.5) s += 3000;
    if (f != null) s += 4;
    if (s < best.score) best = { score: s, a, v, f };
  };
  const a0 = tg.x < me.x ? 92 : 8;
  for (const f of flips) for (let a = a0; a <= a0 + 80; a += 3) for (let v = MIN_V; v <= MAX_V; v += 30) evalShot(a, v, f);
  const b = best;
  for (let a = b.a - 3; a <= b.a + 3; a += 0.5) for (let v = b.v - 30; v <= b.v + 30; v += 5) if (v >= MIN_V && v <= MAX_V) evalShot(a, v, b.f);
  const k = Math.max(0.35, Math.pow(0.82, round - 1));
  const a = best.a + gauss() * d.ang * k;
  const v = clamp(best.v * (1 + gauss() * d.pow * k), MIN_V, MAX_V);
  aiPlan = { a: (tg.x < me.x ? clamp(a, 92, 178) : clamp(a, 2, 88)) * D2R, v, f: best.f };
}

// ---- Match flow ----
function newMatch(prac) {
  if (typeof prac === 'boolean') practice = prac;
  genTerrain(); placeTanks();
  for (const t of tanks) { t.hp = 100; t.shown = 100; }
  tanks[0].angle = tanks[0].shownAngle = facing(0); tanks[0].power = 620;
  tanks[1].angle = tanks[1].shownAngle = facing(1);
  round = 1; shells = []; parts = []; rings = []; texts = []; lastMark = null; ghost = null; path = []; lastShot = null;
  showPanel(null); paused = false; startRound();
  cv.focus();
}
// Practice: after the target (or you) is destroyed, build a fresh field and keep going.
function practiceReset() {
  const won = tanks[1].hp <= 0;
  banner = { txt: won ? 'Target destroyed in ' + round + ' shot' + (round > 1 ? 's' : '') : 'You blew yourself up. New field', life: 2.5, color: won ? GOLD : PINK };
  if (won) sfx.win();
  genTerrain(); placeTanks();
  for (const t of tanks) { t.hp = 100; t.shown = 100; }
  tanks[1].angle = tanks[1].shownAngle = facing(1);
  lastMark = null; ghost = null; round = 1; startRound();
}
function startRound() {
  wind = (Math.random() * 2 - 1) * MAX_WIND * Math.min(1, 0.4 + round * 0.12);
  timer = AIM_TIME; lastTick = Math.ceil(timer); mode = 'aim'; flipHeld = false; drag = null;
  if (!practice) planAI();
}
function fire() {
  if (mode !== 'aim') return;
  const p = tanks[0];
  lastShot = { a: elev(p.angle), pct: powerPct(p.power) }; path = []; ghost = null;
  shells = [makeShell(0, p.angle, p.power, null)];
  if (!practice) { shells.push(makeShell(1, aiPlan.a, aiPlan.v, aiPlan.f)); tanks[1].angle = tanks[1].shownAngle = aiPlan.a; }
  mode = 'flight'; flipHeld = false; drag = null; acc = 0;
  for (const s of shells) burst(s.x, s.y, tanks[s.owner].color, 10, 160);
  sfx.fire();
}
function explode(s, h) {
  const x = s.x, y = s.y;
  crater(x, y, BLAST_R);
  tanks.forEach((t, i) => {
    const d = Math.hypot(t.x - x, (t.y - 12) - y), R = BLAST_R * 1.25;
    if (d >= R) return;
    const dmg = Math.round(44 * (1 - d / R) + (h.kind === 'tank' && h.tank === i ? 18 : 0));
    if (dmg <= 0) return;
    t.hp = Math.max(0, t.hp - dmg);
    texts.push({ x: t.x, y: t.y - 60, txt: '-' + dmg, color: i === 0 ? CYAN : PINK, life: 1.3, max: 1.3 });
    sfx.hit();
  });
  rings.push({ x, y, life: 0.5, max: 0.5, color: tanks[s.owner].color });
  burst(x, y, tanks[s.owner].color, 34, 380);
  burst(x, y, GOLD, 14, 260);
  shake = Math.min(22, shake + 11);
  if (s.owner === 0) lastMark = { x, y };
  sfx.boom();
}
function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7), life = 0.5 + Math.random() * 0.6;
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life, max: life, color, size: 2 + Math.random() * 3 });
  }
}
function endMatch() {
  const pDead = tanks[0].hp <= 0, aDead = tanks[1].hp <= 0, rec = store.rec[diff];
  let title, text;
  if (pDead && aDead) { title = 'Draw'; text = 'You took each other out in round ' + round + '.'; rec.d++; sfx.lose(); }
  else if (aDead) { title = 'You win'; text = 'You beat the ' + DIFF[diff].label + ' computer in ' + round + ' round' + (round > 1 ? 's' : '') + ', with ' + tanks[0].hp + ' health left.'; rec.w++; sfx.win(); }
  else { title = 'You lose'; text = 'The ' + DIFF[diff].label + ' computer got you in round ' + round + '. It had ' + tanks[1].hp + ' health left.'; rec.l++; sfx.lose(); }
  save();
  mode = 'over'; overT = 0;
  document.getElementById('end-title').textContent = title;
  document.getElementById('end-text').textContent = text;
  document.getElementById('end-record').textContent = recordText();
}
function recordText() {
  const r = store.rec[diff];
  return 'Record on ' + DIFF[diff].label + ': ' + r.w + ' win' + (r.w === 1 ? '' : 's') + ', ' + r.l + ' loss' + (r.l === 1 ? '' : 'es') + (r.d ? ', ' + r.d + ' draw' + (r.d === 1 ? '' : 's') : '');
}

// ---- Update ----
function update(dt) {
  thinkT += dt;
  if (mode === 'aim') {
    if (!practice) timer -= dt;
    if (!practice) tanks[1].shownAngle = facing(1) + Math.sin(thinkT * 1.3) * 0.35 + Math.sin(thinkT * 3.1) * 0.08;
    const c = Math.ceil(timer);
    if (c < lastTick) { lastTick = c; if (c <= 3 && c > 0) sfx.tick(); }
    if (timer <= 0) fire();
  }
  if (mode === 'flight') {
    acc += dt;
    while (acc >= DT) {
      acc -= DT;
      for (const s of shells) {
        if (s.done) continue;
        const want = s.owner === 0 ? flipHeld : (s.flipAt != null && s.t >= s.flipAt);
        const was = s.flipping;
        stepShell(s, want);
        if (s.flipping && !was && s.owner === 0) sfx.flip();
        const h = hitTest(s);
        if (h) { s.done = true; if (s.owner === 0) path.push(s.x, s.y, 0); if (h.kind !== 'out') explode(s, h); }
      }
    }
    const ps = shells[0]; if (ps && !ps.done) path.push(ps.x, ps.y, ps.flipping ? 1 : 0);
    for (const s of shells) if (!s.done) { s.trail.push(s.x, s.y, s.flipping ? 1 : 0); if (s.trail.length > 180) s.trail.splice(0, 3); }
    if (shells.every(s => s.done)) { mode = 'settle'; settleT = 0; ghost = path; }
  }
  // Tanks fall into craters.
  let settled = true;
  for (const t of tanks) {
    const gy = ground(t.x);
    if (t.y < gy - 0.5) {
      if (t.fall0 == null) t.fall0 = t.y;
      t.vy += 900 * dt; t.y = Math.min(gy, t.y + t.vy * dt); settled = false;
    } else {
      t.y = gy;
      if (t.fall0 != null) {
        const dist = t.y - t.fall0, dmg = Math.round(Math.max(0, dist - 40) / 8);
        if (dmg > 0) { t.hp = Math.max(0, t.hp - dmg); texts.push({ x: t.x, y: t.y - 60, txt: '-' + dmg, color: t.color, life: 1.2, max: 1.2 }); }
        t.fall0 = null; t.vy = 0;
      }
    }
    t.shown += (t.hp - t.shown) * Math.min(1, dt * 6);
  }
  if (mode === 'settle') {
    settleT += dt;
    if (settleT > 1.1 && settled) {
      if (practice && (tanks[0].hp <= 0 || tanks[1].hp <= 0)) practiceReset();
      else if (tanks[0].hp <= 0 || tanks[1].hp <= 0) endMatch();
      else { round++; startRound(); }
    }
  }
  if (mode === 'over') {
    overT += dt;
    if (overT > 1.2 && document.getElementById('end').hidden && !paused) showPanel('end');
    if (Math.random() < dt * 6) for (const t of tanks) if (t.hp <= 0) burst(t.x, t.y - 14, '#ff8a5c', 2, 90);
  }
  for (const p of parts) { p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  parts = parts.filter(p => p.life > 0);
  for (const r of rings) r.life -= dt; rings = rings.filter(r => r.life > 0);
  if (banner && (banner.life -= dt) <= 0) banner = null;
  for (const t of texts) { t.life -= dt; t.y -= 40 * dt; } texts = texts.filter(t => t.life > 0);
  shake = Math.max(0, shake - dt * 40);
}

// ---- Drawing ----
function initStars() {
  stars = [];
  for (let i = 0; i < 140; i++) stars.push({ x: Math.random(), y: Math.random() * 0.75, r: Math.random() * 1.3 + 0.3, p: Math.random() * 6.28 });
}
function draw() {
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sky = cx.createLinearGradient(0, 0, 0, ch);
  sky.addColorStop(0, '#05060f'); sky.addColorStop(0.55, '#0e0a26'); sky.addColorStop(1, '#22103a');
  cx.fillStyle = sky; cx.fillRect(0, 0, cw, ch);
  for (const s of stars) {
    cx.globalAlpha = 0.4 + 0.4 * Math.sin(thinkT * 1.5 + s.p);
    cx.fillStyle = '#cfe9ff'; cx.fillRect(s.x * cw, s.y * ch, s.r, s.r);
  }
  cx.globalAlpha = 1;

  const k = reduced ? 0 : shake;
  const shx = (Math.random() - 0.5) * k, shy = (Math.random() - 0.5) * k;
  cx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * (ox + shx), dpr * (oy + shy));
  const xl = -ox / sc - 30, xr = (cw - ox) / sc + 30, yb = (ch - oy) / sc + 30;

  drawSun(); drawRidge(xl, xr, yb); drawTerrain(xl, xr, yb);
  if (ghost && ghost.length > 3 && mode === 'aim') {
    cx.lineWidth = 2.5; cx.lineCap = 'round'; cx.setLineDash([2, 9]); cx.globalAlpha = 0.45;
    for (let i = 3; i < ghost.length; i += 3) {
      cx.strokeStyle = ghost[i + 2] ? GOLD : CYAN;
      cx.beginPath(); cx.moveTo(ghost[i - 3], ghost[i - 2]); cx.lineTo(ghost[i], ghost[i + 1]); cx.stroke();
    }
    cx.setLineDash([]); cx.globalAlpha = 1;
  }
  if (lastMark && mode === 'aim') {
    cx.strokeStyle = CYAN; cx.globalAlpha = 0.5; cx.lineWidth = 2.5; cx.beginPath();
    cx.moveTo(lastMark.x - 8, lastMark.y - 8); cx.lineTo(lastMark.x + 8, lastMark.y + 8);
    cx.moveTo(lastMark.x + 8, lastMark.y - 8); cx.lineTo(lastMark.x - 8, lastMark.y + 8); cx.stroke(); cx.globalAlpha = 1;
  }
  if (mode === 'aim') drawPreview();
  tanks.forEach(drawTank);
  for (const s of shells) if (!s.done || s.trail.length) drawShell(s);
  for (const r of rings) {
    const t = 1 - r.life / r.max;
    if (t < 0.25) { cx.globalAlpha = (0.25 - t) * 3; cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(r.x, r.y, BLAST_R * 0.9, 0, 7); cx.fill(); }
    cx.globalAlpha = r.life / r.max; cx.strokeStyle = r.color; cx.lineWidth = 4;
    cx.beginPath(); cx.arc(r.x, r.y, BLAST_R * 1.25 * Math.sqrt(t), 0, 7); cx.stroke();
  }
  for (const p of parts) { cx.globalAlpha = p.life / p.max; cx.fillStyle = p.color; cx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
  cx.globalAlpha = 1;
  cx.font = '800 30px system-ui,sans-serif'; cx.textAlign = 'center';
  for (const t of texts) { cx.globalAlpha = Math.min(1, t.life / t.max * 2); cx.fillStyle = t.color; cx.fillText(t.txt, t.x, t.y); }
  cx.globalAlpha = 1;

  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawHUD();
  drawBanner(clamp(Math.min(cw / 55, ch / 26), 12, 20));
}
function drawSun() {
  const sx = W * 0.5, sy = H * 0.46, r = 150;
  cx.save(); cx.beginPath(); cx.arc(sx, sy, r, 0, 7); cx.clip();
  const g = cx.createLinearGradient(0, sy - r, 0, sy + r);
  g.addColorStop(0, '#ffd766'); g.addColorStop(0.55, '#f04aa6'); g.addColorStop(1, '#6a1f8a');
  cx.fillStyle = g; cx.globalAlpha = 0.75;
  let y = sy - r;
  for (let n = 0; y < sy + r; n++) {
    const gap = n < 5 ? 0 : (n - 4) * 1.6, h = 22 - gap * 0.4;
    cx.fillRect(sx - r, y, r * 2, Math.max(4, h)); y += Math.max(4, h) + gap;
  }
  cx.restore(); cx.globalAlpha = 1;
}
function drawRidge(xl, xr, yb) {
  cx.beginPath(); cx.moveTo(xl, yb);
  for (const [x, y] of ridge) if (x >= xl - 20 && x <= xr + 20) cx.lineTo(x, y);
  cx.lineTo(xr, yb); cx.closePath();
  cx.fillStyle = '#140f33'; cx.fill();
  cx.strokeStyle = 'rgba(240,74,166,.35)'; cx.lineWidth = 2; cx.stroke();
}
function terrainPath(xl, xr, yb) {
  cx.beginPath(); cx.moveTo(xl, yb);
  for (let x = xl; x <= xr; x += 4) cx.lineTo(x, ground(x));
  cx.lineTo(xr, ground(xr)); cx.lineTo(xr, yb); cx.closePath();
}
function drawTerrain(xl, xr, yb) {
  terrainPath(xl, xr, yb);
  const g = cx.createLinearGradient(0, H * 0.3, 0, H);
  g.addColorStop(0, '#11214a'); g.addColorStop(1, '#060814');
  cx.fillStyle = g; cx.fill();
  cx.save(); cx.clip();
  cx.strokeStyle = 'rgba(99,228,238,.07)'; cx.lineWidth = 1.5; cx.beginPath();
  for (let x = Math.floor(xl / 50) * 50; x <= xr; x += 50) { cx.moveTo(x, H * 0.25); cx.lineTo(x, yb); }
  for (let y = H * 0.3; y <= yb; y += 50) { cx.moveTo(xl, y); cx.lineTo(xr, y); }
  cx.stroke(); cx.restore();
  cx.beginPath();
  for (let x = xl; x <= xr; x += 4) cx.lineTo(x, ground(x));
  cx.lineJoin = 'round';
  cx.strokeStyle = 'rgba(99,228,238,.18)'; cx.lineWidth = 8; cx.stroke();
  cx.strokeStyle = CYAN; cx.lineWidth = 2.4; cx.stroke();
}
function drawTank(t, i) {
  const dead = t.hp <= 0, c = dead ? '#5b6478' : t.color, a = i === 0 ? t.angle : t.shownAngle;
  cx.save(); cx.translate(t.x, t.y);
  cx.lineCap = 'round';
  const bx = Math.cos(a) * 32, by = -18 - Math.sin(a) * 32;
  cx.strokeStyle = c; cx.globalAlpha = 0.25; cx.lineWidth = 9;
  cx.beginPath(); cx.moveTo(0, -18); cx.lineTo(bx, by); cx.stroke();
  cx.globalAlpha = 1; cx.lineWidth = 4; cx.stroke();
  cx.fillStyle = '#0b1427'; cx.lineWidth = 2.5;
  cx.beginPath(); cx.arc(0, -14, 13, Math.PI, 0); cx.closePath(); cx.fill(); cx.stroke();
  cx.beginPath(); cx.moveTo(-26, -14); cx.lineTo(26, -14); cx.lineTo(20, 0); cx.lineTo(-20, 0); cx.closePath();
  cx.fill();
  cx.globalAlpha = 0.3; cx.lineWidth = 7; cx.stroke(); cx.globalAlpha = 1; cx.lineWidth = 2.5; cx.stroke();
  cx.fillStyle = c;
  for (const wx of [-13, 0, 13]) { cx.beginPath(); cx.arc(wx, -6, 2.6, 0, 7); cx.fill(); }
  cx.restore();
}
function drawPreview() {
  const p = tanks[0];
  if (practice) { // exact path, wind included, to where it lands
    const s = makeShell(0, p.angle, p.power, null);
    cx.fillStyle = CYAN; cx.globalAlpha = 0.75;
    for (let n = 1; n < 2400; n++) {
      stepShell(s, false);
      const h = hitTest(s);
      if (h) {
        if (h.kind !== 'out') {
          cx.globalAlpha = 1; cx.strokeStyle = GOLD; cx.lineWidth = 3; cx.beginPath();
          cx.arc(s.x, s.y, BLAST_R, 0, 7); cx.globalAlpha = 0.35; cx.stroke(); cx.globalAlpha = 1;
          cx.beginPath(); cx.moveTo(s.x - 9, s.y - 9); cx.lineTo(s.x + 9, s.y + 9); cx.moveTo(s.x + 9, s.y - 9); cx.lineTo(s.x - 9, s.y + 9); cx.stroke();
        }
        break;
      }
      if (n % 5 === 0) { cx.beginPath(); cx.arc(s.x, s.y, 3, 0, 7); cx.fill(); }
    }
    cx.globalAlpha = 1;
    return;
  }
  const m = muzzle(p, p.angle);
  let x = m.x, y = m.y, vx = Math.cos(p.angle) * p.power, vy = -Math.sin(p.angle) * p.power;
  cx.fillStyle = CYAN;
  for (let i = 1; i <= 14; i++) {
    const dt = 0.035;
    vy += G * dt; x += vx * dt; y += vy * dt;
    cx.globalAlpha = 0.8 * (1 - i / 15);
    cx.beginPath(); cx.arc(x, y, 3.2, 0, 7); cx.fill();
  }
  cx.globalAlpha = 1;
}
function drawShell(s) {
  const c = tanks[s.owner].color, tr = s.trail;
  cx.lineCap = 'round';
  for (let i = 3; i < tr.length; i += 3) {
    cx.globalAlpha = (i / tr.length) * (s.done ? 0.3 : 0.9);
    cx.strokeStyle = tr[i + 2] ? GOLD : c; cx.lineWidth = tr[i + 2] ? 4 : 3;
    cx.beginPath(); cx.moveTo(tr[i - 3], tr[i - 2]); cx.lineTo(tr[i], tr[i + 1]); cx.stroke();
  }
  cx.globalAlpha = 1;
  if (s.done) { if (tr.length) tr.splice(0, 6); return; }
  cx.fillStyle = s.flipping ? GOLD : c; cx.globalAlpha = 0.3;
  cx.beginPath(); cx.arc(s.x, s.y, s.flipping ? 14 : 10, 0, 7); cx.fill();
  cx.globalAlpha = 1; cx.fillStyle = '#fff';
  cx.beginPath(); cx.arc(s.x, s.y, 5, 0, 7); cx.fill();
}
function drawBanner(f) {
  if (!banner) return;
  cx.globalAlpha = Math.min(1, banner.life * 2); cx.textAlign = 'center';
  cx.font = '800 ' + Math.round(f * 1.6) + 'px system-ui,sans-serif';
  cx.lineWidth = 5; cx.strokeStyle = 'rgba(5,6,15,.8)'; cx.lineJoin = 'round';
  cx.strokeText(banner.txt, cw / 2, ch * 0.32); cx.fillStyle = banner.color; cx.fillText(banner.txt, cw / 2, ch * 0.32);
  cx.globalAlpha = 1;
}
function drawHUD() {
  const f = clamp(Math.min(cw / 55, ch / 26), 12, 20), pad = Math.max(10, f * 0.7);
  const barW = clamp(cw * 0.24, 110, 300), barH = Math.max(8, f * 0.55);
  if (mode === 'menu') return;
  cx.textBaseline = 'alphabetic';
  // Health bars
  const bar = (x, label, t, color, right) => {
    cx.font = '700 ' + f * 0.8 + 'px system-ui,sans-serif'; cx.textAlign = right ? 'right' : 'left';
    cx.fillStyle = color; cx.fillText(label, right ? x + barW : x, pad + f * 0.8);
    cx.fillStyle = '#eafaff'; cx.textAlign = right ? 'left' : 'right';
    cx.fillText(Math.ceil(t.hp), right ? x : x + barW, pad + f * 0.8);
    const y = pad + f * 1.15;
    cx.fillStyle = '#ffffff18'; cx.fillRect(x, y, barW, barH);
    const w = barW * clamp(t.shown / 100, 0, 1);
    cx.fillStyle = color; cx.fillRect(right ? x + barW - w : x, y, w, barH);
  };
  const lxb = pad + (cw > ch ? ox * 0.3 : 0), rxb = cw - pad - barW - (cw > ch ? ox * 0.3 : 0), cpu = practice ? 'TARGET' : 'CPU ' + DIFF[diff].label.toUpperCase();
  if (side === 'left') { bar(lxb, 'YOU', tanks[0], CYAN, false); bar(rxb, cpu, tanks[1], PINK, true); }
  else { bar(lxb, cpu, tanks[1], PINK, false); bar(rxb, 'YOU', tanks[0], CYAN, true); }

  // Wind and round, top center
  const mx = cw / 2;
  cx.textAlign = 'center'; cx.fillStyle = '#a5bccb'; cx.font = '700 ' + f * 0.7 + 'px system-ui,sans-serif';
  cx.fillText((practice ? 'PRACTICE  SHOT ' : 'ROUND ') + round + '   WIND ' + Math.round(Math.abs(wind) / 10), mx, pad + f * 0.75);
  const aw = f * 5 * Math.abs(wind) / MAX_WIND, ay = pad + f * 1.45, dir = Math.sign(wind) || 1;
  cx.strokeStyle = '#eafaff'; cx.lineWidth = 3; cx.lineCap = 'round';
  cx.beginPath(); cx.moveTo(mx - aw * dir, ay); cx.lineTo(mx + aw * dir, ay);
  if (aw > 2) { cx.moveTo(mx + aw * dir, ay); cx.lineTo(mx + (aw - 7) * dir, ay - 6); cx.moveTo(mx + aw * dir, ay); cx.lineTo(mx + (aw - 7) * dir, ay + 6); }
  cx.stroke();
  if (aw <= 2) { cx.fillStyle = '#eafaff'; cx.beginPath(); cx.arc(mx, ay, 3, 0, 7); cx.fill(); }

  // Aim timer
  if (mode === 'aim' && !practice) {
    const tw = f * 9, ty = pad + f * 2.2, frac = clamp(timer / AIM_TIME, 0, 1);
    cx.fillStyle = '#ffffff18'; cx.fillRect(mx - tw / 2, ty, tw, 5);
    cx.fillStyle = timer < 5 ? GOLD : '#eafaff'; cx.fillRect(mx - tw / 2, ty, tw * frac, 5);
  }

  // Aim readout: large and above the finger while dragging, small under the tank otherwise
  if (mode === 'aim') {
    const p = tanks[0], now = elev(p.angle) + '°  ' + powerPct(p.power) + '%';
    const last = lastShot ? 'last ' + lastShot.a + '°  ' + lastShot.pct + '%' : '';
    cx.textAlign = 'center';
    if (drag) {
      const big = Math.round(f * 2), small = Math.round(f * 0.9), lift = coarse ? 70 : 34;
      const x = clamp(drag.x, big * 3, cw - big * 3);
      const y = Math.max(pad + big + (last ? small * 1.5 : 0), drag.y - lift);
      cx.font = '800 ' + big + 'px system-ui,sans-serif';
      cx.lineWidth = 5; cx.strokeStyle = 'rgba(5,6,15,.8)'; cx.lineJoin = 'round';
      cx.strokeText(now, x, y); cx.fillStyle = CYAN; cx.fillText(now, x, y);
      if (last) { cx.font = '700 ' + small + 'px system-ui,sans-serif'; cx.globalAlpha = 0.75; cx.strokeText(last, x, y - big * 1.05); cx.fillStyle = '#eafaff'; cx.fillText(last, x, y - big * 1.05); cx.globalAlpha = 1; }
    } else {
      const sx = ox + p.x * sc, sy = oy + (p.y + 34) * sc;
      cx.font = '800 ' + f * 1.05 + 'px system-ui,sans-serif'; cx.fillStyle = CYAN;
      cx.fillText(now, sx, sy + f * 0.8);
      if (last) { cx.globalAlpha = 0.7; cx.font = '700 ' + f * 0.85 + 'px system-ui,sans-serif'; cx.fillText(last, sx, sy + f * 1.85); cx.globalAlpha = 1; }
    }
  }
  // Slingshot band
  if (drag && mode === 'aim') {
    cx.strokeStyle = 'rgba(234,250,255,.35)'; cx.lineWidth = 2; cx.setLineDash([6, 6]);
    cx.beginPath(); cx.moveTo(drag.sx, drag.sy); cx.lineTo(drag.x, drag.y); cx.stroke(); cx.setLineDash([]);
    cx.fillStyle = 'rgba(234,250,255,.5)'; cx.beginPath(); cx.arc(drag.sx, drag.sy, 6, 0, 7); cx.fill();
  }
  // Shells above the top of the screen
  for (const s of shells) {
    if (s.done) continue;
    const sx = ox + s.x * sc, sy = oy + s.y * sc;
    if (sy < 0 && sx > 0 && sx < cw) {
      cx.fillStyle = s.flipping ? GOLD : tanks[s.owner].color;
      cx.beginPath(); cx.moveTo(sx, 4); cx.lineTo(sx - 7, 16); cx.lineTo(sx + 7, 16); cx.closePath(); cx.fill();
    }
  }
  // Bottom hint and flip meter
  const by = ch - Math.max(pad, 14) - f * 0.6;
  cx.textAlign = 'center'; cx.font = '700 ' + f * 0.8 + 'px system-ui,sans-serif';
  if (mode === 'aim') {
    cx.fillStyle = '#eafaff';
    cx.fillText(drag ? 'Let go to fire' : practice ? 'Practice: no timer. Take your time' : (coarse ? 'Drag back and let go to fire' : 'Drag back and let go, or arrows + Space'), mx, by);
  } else if (mode === 'flight') {
    const s = shells[0];
    if (s && !s.done) {
      const mw = f * 10, frac = clamp(s.flipLeft / FLIP_MAX, 0, 1);
      cx.fillStyle = s.flipping ? GOLD : '#eafaff';
      cx.fillText(s.flipping ? 'GRAVITY FLIPPED' : (frac > 0 ? (coarse ? 'Hold to flip gravity' : 'Hold mouse or Space to flip gravity') : 'Flip used up'), mx, by - 12);
      cx.fillStyle = '#ffffff18'; cx.fillRect(mx - mw / 2, by - 2, mw, 6);
      cx.fillStyle = GOLD; cx.fillRect(mx - mw / 2, by - 2, mw * frac, 6);
      if (s.flipping) { cx.strokeStyle = 'rgba(255,215,102,.25)'; cx.lineWidth = 6; cx.strokeRect(3, 3, cw - 6, ch - 6); }
    }
  }
}

// ---- Loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!paused) update(dt);
  draw();
  requestAnimationFrame(frame);
}

// ---- Input ----
function maxDrag() { return clamp(Math.min(cw, ch) * 0.38, 110, 320); }
function powerPct(v) { return Math.round((v - MIN_V) / (MAX_V - MIN_V) * 100); }
function applyDrag() {
  const p = tanks[0], dx = drag.sx - drag.x, dyUp = drag.y - drag.sy, len = Math.hypot(dx, dyUp);
  if (len < 14) { p.angle = drag.a0; p.power = drag.p0; return; }
  let a = Math.atan2(dyUp, dx);
  if (a < 0) a = a < -Math.PI / 2 ? Math.PI - 3 * D2R : 3 * D2R;
  p.angle = Math.round(clamp(a, 3 * D2R, 177 * D2R) / D2R) * D2R;
  p.power = MIN_V + (MAX_V - MIN_V) * Math.round(Math.min(1, len / maxDrag()) * 100) / 100;
}
const panelOpen = () => !['menu', 'pause', 'end'].every(id => document.getElementById(id).hidden);
cv.addEventListener('pointerdown', e => {
  sfx.resume();
  if (paused || panelOpen()) return;
  e.preventDefault();
  if (mode === 'aim' && !drag) {
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, a0: tanks[0].angle, p0: tanks[0].power };
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  } else if (mode === 'flight') flipHeld = true;
});
cv.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.x = e.clientX; drag.y = e.clientY; applyDrag();
});
const endPointer = cancel => e => {
  if (drag && e.pointerId === drag.id) {
    const len = Math.hypot(drag.sx - drag.x, drag.sy - drag.y);
    if (cancel || len < 14) { tanks[0].angle = drag.a0; tanks[0].power = drag.p0; drag = null; }
    else { drag = null; fire(); return; }
  }
  if (mode === 'flight') flipHeld = false;
};
cv.addEventListener('pointerup', endPointer(false));
cv.addEventListener('pointercancel', endPointer(true));
cv.addEventListener('contextmenu', e => e.preventDefault());

const isFireKey = e => e.code === 'Space' || e.key === 'Enter';
addEventListener('keydown', e => {
  sfx.resume();
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (['aim', 'flight', 'settle'].includes(mode)) { e.preventDefault(); paused ? resume() : pause(); } return; }
  if (paused || panelOpen()) return;
  const p = tanks[0];
  if (mode === 'aim') {
    const st = e.shiftKey ? 5 : 1;
    if (e.key === 'ArrowLeft') p.angle = clamp(p.angle + st * D2R, 3 * D2R, 177 * D2R);
    else if (e.key === 'ArrowRight') p.angle = clamp(p.angle - st * D2R, 3 * D2R, 177 * D2R);
    else if (e.key === 'ArrowUp') p.power = clamp(p.power + st * (MAX_V - MIN_V) / 100, MIN_V, MAX_V);
    else if (e.key === 'ArrowDown') p.power = clamp(p.power - st * (MAX_V - MIN_V) / 100, MIN_V, MAX_V);
    else if (isFireKey(e)) { if (!e.repeat) fire(); }
    else return;
    e.preventDefault();
  } else if (mode === 'flight' && isFireKey(e)) {
    e.preventDefault();
    if (!e.repeat) flipHeld = true;
  }
});
addEventListener('keyup', e => { if (isFireKey(e)) flipHeld = false; });

// ---- Panels and buttons ----
function showPanel(id) {
  for (const k of ['menu', 'pause', 'end']) document.getElementById(k).hidden = k !== id;
  if (id) { const b = document.querySelector('#' + id + ' .primary'); if (b) b.focus(); }
}
function pause() { paused = true; flipHeld = false; drag = null; showPanel('pause'); }
function resume() { paused = false; showPanel(null); last = performance.now(); cv.focus(); }
function toMenu() { paused = false; mode = 'menu'; shells = []; refreshMenu(); showPanel('menu'); }
function refreshMenu() {
  document.querySelectorAll('.side button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.side === side)));
  document.querySelectorAll('.diff:not(.side) button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.diff === diff)));
  document.getElementById('record').textContent = recordText();
}
document.querySelectorAll('.side button').forEach(b => b.addEventListener('click', () => { side = b.dataset.side; store.side = side; save(); refreshMenu(); placeTanks(); tanks[0].angle = facing(0); tanks[1].angle = tanks[1].shownAngle = facing(1); }));
document.querySelectorAll('.diff:not(.side) button').forEach(b => b.addEventListener('click', () => { diff = b.dataset.diff; store.diff = diff; save(); refreshMenu(); }));
const on = (id, fn) => document.getElementById(id).addEventListener('click', () => { sfx.resume(); fn(); });
on('play', () => newMatch(false));
on('practice', () => newMatch(true));
on('rematch', () => newMatch());
on('restart', () => newMatch());
on('resume', resume);
on('to-menu', toMenu);
on('end-menu', toMenu);
on('pause-btn', () => { if (['aim', 'flight', 'settle'].includes(mode)) pause(); else if (mode === 'over') showPanel('end'); });
const soundBtn = document.getElementById('sound-btn');
const paintSound = () => { soundBtn.textContent = sfx.muted ? 'Sound off' : 'Sound on'; soundBtn.setAttribute('aria-pressed', String(sfx.muted)); };
on('sound-btn', () => { sfx.setMuted(!sfx.muted); store.muted = sfx.muted; save(); paintSound(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && !paused && ['aim', 'flight', 'settle'].includes(mode)) pause(); });

// ---- Start ----
resize(); initStars(); genTerrain(); placeTanks(); refreshMenu(); paintSound();
requestAnimationFrame(frame);

// Small hook for automated checks.
window.__duel = { setAim(a, v) { tanks[0].angle = a * D2R; tanks[0].power = v; }, findHit() { for (let a = 5; a < 175; a++) for (let v = MIN_V; v <= MAX_V; v += 5) { const h = simulate(0, a * D2R, v, null); if (h.kind === 'tank' && h.tank === 1) return [a, v]; } return null; }, aiTest(d, r) { const od = diff, orr = round; diff = d; round = r; planAI(); const h = simulate(1, aiPlan.a, aiPlan.v, aiPlan.f); diff = od; round = orr; return Math.hypot(h.x - tanks[0].x, h.y - tanks[0].y); }, simulate: (a, v) => simulate(0, a * D2R, v, null), get state() { return { mode, round, wind, hp: tanks.map(t => t.hp), aiPlan }; } };
})();
