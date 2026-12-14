// Flipside Rush: the whole game, shared by index.html, world-preview.html and music-preview.html.
(() => {
'use strict';
// One game, three pages: <body data-mode="game"> (index.html), "world" (world-preview.html,
// practice runs in any world) or "music" (music-preview.html, soundtrack only, no obstacles).
const MODE = document.body.dataset.mode || 'game';

// ---------- Canvas & scaling ----------
const cv = document.getElementById('c');
let ctx = cv.getContext('2d');   // swapped briefly to paint world badges for the Worlds panel
// Small vector assets keep the title identical across desktop and phone fonts.
const brandWide = new Image(), brandStacked = new Image();
brandWide.src='img/wordmark.svg';brandStacked.src='img/wordmark-stacked.svg';
const H = 600, CY = 300, HH0 = 230, PS = 28, PX = 130, PPB = 180; // PPB = pixels per beat
let W = 800, scale = 1, offY = 0, dpr = 1;
// Upright screens play vertically: the world is drawn rotated (track runs up the screen,
// floor on the right), while score, cards and menus stay upright in their own pass.
let vertical = false, uiScale = 1, uiW = 800, uiOffY = 0;

function resize() {
  // phones: cap resolution a bit lower to keep GPU/memory load light
  const coarse = matchMedia('(pointer:coarse)').matches;
  dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
  const iw = innerWidth, ih = innerHeight;
  cv.width = Math.round(iw * dpr); cv.height = Math.round(ih * dpr);
  cv.style.width = iw + 'px'; cv.style.height = ih + 'px';
  vertical = ih > iw * 1.05;
  const gw = vertical ? ih : iw, gh = vertical ? iw : ih;   // screen size along / across the track
  scale = Math.min(gh / H, gw / 520);
  W = gw / scale;
  offY = (gh / scale - H) / 2;
  uiScale = Math.min(ih / H, iw / 520); uiW = iw / uiScale; uiOffY = (ih / uiScale - H) / 2;
  const tbEl = document.querySelector('.toolbar');   // a preview bar tucks under the toolbar, however tall it wraps
  if (tbEl) document.documentElement.style.setProperty('--bar-bottom', Math.round(tbEl.getBoundingClientRect().bottom) + 'px');
}
addEventListener('resize', resize);
resize();

// ---------- Tuning ----------
const G = 5200, FLIP_V = 380;
const TRAVEL = 2 * HH0 - PS;
const TFLIP = (-FLIP_V + Math.sqrt(FLIP_V * FLIP_V + 2 * G * TRAVEL)) / G; // seconds to cross full corridor
const ORB_PUSH = 30;              // corridor half-height regained per orb
const diff = () => 1 - Math.exp(-progress / 40);
const STAGE_LEN = 40;
const stageOf = s => Math.floor(s / STAGE_LEN) + 1;
let dispHue = 190, banner = null, dust = [];
// The Lily Pond is a preview world: it only exists as the Pond button on world-preview.html, which switches
// the page to a pond-only course with setPond (every stage is the pond).
const MAIN_WORLDS = ['neon','cave','sea','factory','sky','jungle','candy','space','volcano','nightmare'];   // Nightmare stays last: the finale
let POND = false;
let WORLDS = MAIN_WORLDS;
function setPond(on) { POND = on; WORLDS = on ? ['pond'] : MAIN_WORLDS; }
const worldOf = st => WORLDS[(st - 1) % WORLDS.length];
const worldNow = () => (state === 'menu' ? 'neon' : worldOf(shownStage));
const WORLD_TITLE = { neon:'NEON GRID',cave:'CRYSTAL CAVE',sea:'DEEP SEA',factory:'CLOCKWORK FACTORY',sky:'SKY RUINS',jungle:'JUNGLE RUINS',space:'SPACE STATION',candy:'CANDY FACTORY',volcano:'VOLCANO CORE',nightmare:'NIGHTMARE',pond:'LILY POND' };
// "3" on the first loop through the worlds, "3-2" on the second, "3-3" on the third...
const stageLabel = st => { const n = (st - 1) % WORLDS.length + 1, loop = Math.floor((st - 1) / WORLDS.length) + 1; return loop > 1 ? n + '-' + loop : String(n); };
const STAGE_TIP = {2:'cracked rocks drop to the far side · solid ones stay put',3:'currents shift your flips · walls can switch sides',4:'pistons slam on the beat · flip between slams',5:'sun pendulums sweep the far surface · ride the side they hang from',6:'glowing idols fire darts down your lane · flip away',7:'gobstoppers bounce toward you · be opposite the pink ring',8:'zero-g zones · tap mid-air to steer through the gaps',9:'vents charge, then erupt · clear the jet before flipping back',10:'your headlight fades · grab glowing orbs to recharge it'};
// warp timeline (seconds): card 0-1.4, warp 1.4-2.4, whiteout peak 2.4 (world swaps), title 2.4-4.2
const TR_WARP = 1.4, TR_SWAP = 2.4, TR_END = 4.4;
let shownStage = 1, tr = null, stageOrbs = 0, stageT0 = 0, warpScroll = 0, dropUntil = -1;
const NEON_HUES = [190, 330, 140];
const WORLD_HUE = {cave:290,sea:195,factory:35,sky:43,jungle:142,space:265,candy:328,volcano:14,nightmare:228,pond:150};
const hueFor = st => { const w = worldOf(st); return w === 'neon' ? NEON_HUES[Math.floor((st - 1) / WORLDS.length) % 3] : WORLD_HUE[w]; };
const TAPER_W = { cave: 1, sea: 1 };   // worlds whose walls are tapered spikes
const ROUND_M = { cave: 1, sea: 1 };   // worlds whose floating blocks are round
const DUST_COL = {cave:'170,150,200',sea:'200,230,255',factory:'231,176,102',sky:'230,231,202',jungle:'190,211,147',space:'192,187,240',candy:'255,213,229',volcano:'255,150,80',nightmare:'130,140,180',pond:'246,240,170'};
const AUD = {neon:{echo:.13,cut:18000,delay:.75},cave:{echo:.36,cut:14000,delay:.75},sea:{echo:.28,cut:5200,delay:1.5},factory:{echo:.17,cut:11000,delay:.75},sky:{echo:.25,cut:14000,delay:.75},jungle:{echo:.15,cut:10000,delay:.5},space:{echo:.34,cut:7500,delay:1.5},candy:{echo:.16,cut:15000,delay:.75},volcano:{echo:.22,cut:9000,delay:.75},nightmare:{echo:.42,cut:3800,delay:1.5},pond:{echo:.14,cut:12000,delay:.75}};
const WORLD_NAME = {neon:'back on the grid',cave:'the crystal caves',sea:'the deep sea',factory:'the clockwork factory',sky:'the sky ruins',jungle:'the jungle ruins',space:'the space station',candy:'the candy factory',volcano:'the volcano core',nightmare:'the nightmare',pond:'the lily pond'};
const stageInfo = st => WORLD_NAME[worldOf(st)] + (st>WORLDS.length?' · faster now':'');
let lightning = 0;
const hash = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const shrinkRate = () => 5.5 + 5.5 * diff(); // px/s per side

// ---------- State ----------
let state = 'menu', crushed = false;
// score = points shown (near misses pay 3); progress = obstacles passed + orbs, which drives stages, speed and difficulty
let score = 0, progress = 0, best = 0, newBest = false, bestStage = 0;
try { bestStage = +(localStorage.getItem('flipside_rush_best_stage') || 0); } catch (e) {}
let muted = false;
try { best = +localStorage.getItem('flipside_best') || 0; muted = localStorage.getItem('flipside_mute') === '1'; } catch (e) {}
let player, obs, orbs, parts, popups, rings, trail;
let side, genEnd, beatPos, bpm, step, hh, push, cTop, cBot, lastPlannedMid = false;
let shake, deadT, flash, buffer, bgOff = 0, t = 0, scorePop = 0, orbFlash = 0;
let orbFeedback = null;

// ---------- Preferences, progress, and run helpers ----------
const readStore = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; } };
const writeStore = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };
const clamp01 = value => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 1;
const savedSettings = readStore('flipside_rush_settings_v1', {});
const settings = {
  music: clamp01(savedSettings?.music), effects: clamp01(savedSettings?.effects),
  reducedMotion: typeof savedSettings?.reducedMotion === 'boolean' ? savedSettings.reducedMotion : matchMedia('(prefers-reduced-motion: reduce)').matches,
  tips: savedSettings?.tips !== false,
  upright: savedSettings?.upright === true   // chose to play upright on a phone: stop asking them to turn sideways
};
const GOALS = [
  { id:'first-world', title:'Through the grid', copy:'Reach Crystal Cave.', trail:'Amber', hue:42, target:2, value:c => c.maxStage },
  { id:'orb-chain', title:'In the flow', copy:'Collect five orbs in a row without missing one.', trail:'Mint', hue:158, target:5, value:c => c.bestChain },
  { id:'orb-collector', title:'Little by little', copy:'Collect 25 orbs across your runs.', trail:'Rose', hue:332, target:25, value:c => c.totalOrbs },
  { id:'night-visitor', title:'Shift starter', copy:'Reach Clockwork Factory.', trail:'Copper', hue:28, target:4, value:c => c.maxStage },
  { id:'clean-world', title:'Perfect passage', copy:'Finish a world with at least three orbs collected and none missed.', trail:'Pearl', hue:204, target:1, value:c => c.cleanWorld ? 1 : 0 },
  { id:'world-walker', title:'World walker', copy:'Complete the original four worlds.', trail:'Sunset', hue:18, target:5, value:c => c.maxStage },
  {id:'sky-arrival',title:'Above it all',copy:'Reach Sky Ruins.',trail:'Sunlight',hue:50,target:1,value:c=>c.visited.includes('sky')?1:0},
  {id:'jungle-arrival',title:'Into the canopy',copy:'Reach Jungle Ruins.',trail:'Fern',hue:142,target:1,value:c=>c.visited.includes('jungle')?1:0},
  {id:'space-arrival',title:'Orbital',copy:'Reach Space Station.',trail:'Ion',hue:265,target:1,value:c=>c.visited.includes('space')?1:0},
  {id:'candy-arrival',title:'Sweet arrival',copy:'Reach Candy Factory.',trail:'Sherbet',hue:328,target:1,value:c=>c.visited.includes('candy')?1:0},
  {id:'volcano-arrival',title:'Trial by fire',copy:'Reach Volcano Core.',trail:'Magma',hue:16,target:1,value:c=>c.visited.includes('volcano')?1:0},
  {id:'nightmare-arrival',title:'Into the dark',copy:'Reach Nightmare.',trail:'Ember',hue:22,target:1,value:c=>c.visited.includes('nightmare')?1:0},
  {id:'grand-tour',title:'The grand tour',copy:'Visit every world.',trail:'Aurora',hue:185,target:WORLDS.length,value:c=>c.visited.length},
  {id:'upright-sea',title:'Standing tall',copy:'Reach Deep Sea in one run played upright the whole way.',trail:'Violet',hue:290,target:1,value:c=>c.uprightSea?1:0}
];
const savedCareer = readStore('flipside_rush_progress_v1', {});
const safeCount = n => Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
const savedWorldCount=savedCareer?.worldSet===8?8:4;
const migrateStage=n=>n>0?Math.floor((n-1)/savedWorldCount)*WORLDS.length+(n-1)%savedWorldCount+1:0;
const career = {
  worldSet:8,visited:Array.isArray(savedCareer?.visited)?[...new Set(savedCareer.visited.filter(w=>WORLDS.includes(w)))]:WORLDS.slice(0,Math.min(4,Math.max(1,safeCount(savedCareer?.maxStage)))),
  maxStage: Math.max(1,migrateStage(safeCount(savedCareer?.maxStage))), totalOrbs:safeCount(savedCareer?.totalOrbs),
  bestChain:safeCount(savedCareer?.bestChain), cleanWorld: savedCareer?.cleanWorld === true, uprightSea: savedCareer?.uprightSea === true,
  unlocked:Array.isArray(savedCareer?.unlocked) ? savedCareer.unlocked.filter(id => GOALS.some(g => g.id === id)) : [],
  equipped:typeof savedCareer?.equipped === 'string' ? savedCareer.equipped : ''
};
if (!career.unlocked.includes(career.equipped)) career.equipped = '';
if(savedWorldCount!==8){bestStage=migrateStage(bestStage);try{localStorage.setItem('flipside_rush_best_stage',bestStage);}catch(_){}writeStore('flipside_rush_progress_v1',career);}
let lessonComplete = readStore('flipside_rush_tutorial_v1', false) === true;
let paused = false, openDialog = '', previousFocus = null, retryQueued = false, deathHit = null, practice = false;
let practiceWorld = 0;   // the stage a Worlds-panel practice run started from (0: not practicing a world)
let tutorial = null, runStats, currents = [], patternQueue = [], patternName = '', dryWalls = 0, generated = 0;
let freshSide = false; // after a warp the player may be on either surface
// ----- Daily challenge: same course for everyone on the same local date -----
const DAILY_EPOCH = Date.UTC(2026, 10, 29);                 // Daily #1
const GAME_URL = 'https://netpunk80-create.github.io/flipside-rush/';
// Colored symbols in plain-text shares; illustrated badges use the same world colors in-game.
const WORLD_EMOJI = {neon:'🟦',cave:'🟪',sea:'🟩',factory:'🟧',sky:'🟨',jungle:'🟫',space:'⬜',candy:'🟥',volcano:'🌋',nightmare:'🌑',pond:'🐸'};
const WORLD_TILE = {pond:'#4fbf5a',neon:'#3d8bff',cave:'#a35cff',sea:'#2fbf71',factory:'#ff8a2a',sky:'#ffd23f',jungle:'#a0703c',space:'#e8ecf5',candy:'#ff4d5e',volcano:'#ff6a1f',nightmare:'#5a5f86'};
function worldBadge(world,x,y,size,reached,here){
 ctx.save();ctx.translate(x,y);ctx.scale(size/22,size/22);ctx.shadowBlur=0;
 const color=WORLD_TILE[world],g=ctx.createLinearGradient(0,0,22,22);g.addColorStop(0,reached?color:'#333b4b');g.addColorStop(1,reached?'#18263b':'#151c2a');
 ctx.beginPath();ctx.roundRect?ctx.roundRect(0,0,22,22,5):ctx.rect(0,0,22,22);ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=here?'#fff3cc':reached?color:'#465063';ctx.lineWidth=here?1.8:.8;ctx.stroke();
 ctx.beginPath();ctx.moveTo(5,2);ctx.lineTo(17,2);ctx.strokeStyle=reached?'rgba(255,255,255,.32)':'rgba(255,255,255,.08)';ctx.lineWidth=1;ctx.stroke();
 ctx.globalAlpha=reached?1:.28;ctx.translate(11,11);ctx.strokeStyle='#edf4ee';ctx.fillStyle='#e1efe9';ctx.lineWidth=1.1;ctx.lineJoin='round';ctx.lineCap='round';
 if(world==='neon'){
  artPoly([[0,-6],[6,-3],[6,4],[0,7],[-6,4],[-6,-3]],'#72c4fb','#ebfaff',.9);artPoly([[0,0],[6,-3],[6,4],[0,7]],'#2575c1');ctx.beginPath();ctx.moveTo(-6,-3);ctx.lineTo(0,0);ctx.lineTo(6,-3);ctx.moveTo(0,0);ctx.lineTo(0,7);ctx.stroke();
 }else if(world==='cave'){
  artPoly([[-5,5],[-7,-1],[-4,-4],[-1,0],[-1,6]],'#bd97ea');artPoly([[-2,6],[-2,-4],[1,-8],[4,-3],[4,6]],'#d2f9ff','#e8ffff',.7);artPoly([[4,6],[4,0],[7,-3],[8,1],[6,6]],'#9479da');ctx.strokeStyle='#70bbd4';ctx.beginPath();ctx.moveTo(1,-6);ctx.lineTo(1,5);ctx.stroke();
 }else if(world==='sea'){
  ctx.strokeStyle='#bef8f0';ctx.lineWidth=1.5;for(const yy of [0,5]){ctx.beginPath();ctx.moveTo(-7,yy);ctx.quadraticCurveTo(-4,yy-4,0,yy);ctx.quadraticCurveTo(4,yy+4,7,yy);ctx.stroke();}ctx.fillStyle='#defff7';ctx.beginPath();ctx.arc(3,-5,1.5,0,Math.PI*2);ctx.fill();
 }else if(world==='factory'){
  ctx.strokeStyle='#ffdc99';ctx.lineWidth=2.7;for(let k=0;k<8;k++){const a=k*Math.PI/4;ctx.beginPath();ctx.moveTo(Math.cos(a)*4.7,Math.sin(a)*4.7);ctx.lineTo(Math.cos(a)*6.8,Math.sin(a)*6.8);ctx.stroke();}ctx.fillStyle='#ffcf8f';ctx.beginPath();ctx.arc(0,0,5.7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#4d3e3b';ctx.beginPath();ctx.arc(0,0,2.4,0,Math.PI*2);ctx.fill();
 }else if(world==='sky'){
  ctx.strokeStyle='#fff3c7';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-5,6);ctx.lineTo(-5,-1);ctx.arc(0,-1,5,Math.PI,0);ctx.lineTo(5,6);ctx.moveTo(-7,7);ctx.lineTo(7,7);ctx.stroke();ctx.fillStyle='#fff1b5';ctx.beginPath();ctx.arc(0,-2,1.6,0,Math.PI*2);ctx.fill();
 }else if(world==='jungle'){
  artPoly([[0,-7],[6,-3],[7,3],[0,7],[-7,3],[-6,-3]],'#58835e','#e5d38e',.8);ctx.strokeStyle='#d2e39f';ctx.beginPath();ctx.moveTo(-4,4);ctx.quadraticCurveTo(-2,-3,5,-5);ctx.moveTo(-2,1);ctx.lineTo(2,1);ctx.moveTo(0,-2);ctx.lineTo(0,-5);ctx.stroke();
 }else if(world==='candy'){
  artPoly([[-3,0],[-8,-4],[-8,4]],'#f4e3bc');artPoly([[3,0],[8,-4],[8,4]],'#f4e3bc');ctx.fillStyle='#adf0d8';ctx.beginPath();ctx.roundRect?ctx.roundRect(-4,-4,8,8,2):ctx.rect(-4,-4,8,8);ctx.fill();ctx.strokeStyle='#fffce7';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(-2,-3);ctx.lineTo(2,3);ctx.stroke();
 }else if(world==='space'){
  ctx.fillStyle='#d2c5f1';ctx.beginPath();ctx.arc(0,0,4.5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#7189ba';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(0,0,8,2.7,-.45,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#f4ffff';ctx.fillRect(5,-7,1.7,1.7);
 }else if(world==='volcano'){
  artPoly([[-8,7],[-3,-3],[2,-3],[8,7]],'#432f3d','#ffcf8d',.7);artPoly([[-3,-3],[2,-3],[4,1],[0,0],[-2,2]],'#ffc45f');ctx.fillStyle='#fff2b9';ctx.beginPath();ctx.moveTo(0,-4);ctx.quadraticCurveTo(-4,-7,0,-9);ctx.quadraticCurveTo(4,-6,0,-4);ctx.fill();
 }else if(world==='pond'){   // a lily pad with its notch, and a lotus bud
  ctx.fillStyle='#8fe06f';ctx.beginPath();ctx.moveTo(0,1);ctx.arc(0,1,7,-1.2,Math.PI*1.75);ctx.closePath();ctx.fill();ctx.strokeStyle='#2f7d45';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,1);ctx.lineTo(-5,4);ctx.moveTo(0,1);ctx.lineTo(4,5);ctx.stroke();
  ctx.fillStyle='#ffb3cf';ctx.beginPath();ctx.ellipse(3,-4,2.4,3.2,.3,0,Math.PI*2);ctx.fill();
 }else{
  ctx.fillStyle='#eff1db';ctx.beginPath();ctx.arc(0,0,6.2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#383e5b';ctx.beginPath();ctx.arc(3,-2,5.6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d6ecff';ctx.fillRect(-6,-6,1.5,1.5);ctx.fillRect(5,4,1.5,1.5);
 }
 ctx.restore();
}
function worldTiles(st, cx, y) {   // worlds reached, with a loop count on repeat visits
  ctx.save();const n = WORLDS.length, s = 22, gap = 5, w = n * s + (n - 1) * gap, x0 = cx - w / 2, loops = Math.floor((st - 1) / n) + 1;
  for (let k = 1; k <= n; k++) {
    const x = x0 + (k - 1) * (s + gap), reached = loops > 1 || k <= st, here = (st - 1) % n + 1 === k;
    worldBadge(WORLDS[k-1],x,y,s,reached,here);
  }
  if (loops > 1) { ctx.font = '700 13px system-ui,sans-serif'; ctx.fillStyle = '#c7d5e1'; ctx.textAlign = 'left'; ctx.fillText('\u00d7' + loops, x0 + w + 8, y + s / 2 + 1); ctx.textAlign = 'center'; }
  ctx.restore();
}
const dailyNumber = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - DAILY_EPOCH) / 86400000) + 1;
// Reseeded at every stage so the course stays identical even though players reach each stage at different moments.
function dailySeed(n, st) { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(st + 0x27d4eb2f, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) || 1; }
let daily = false, dailyN = dailyNumber(), dailyRec = readStore('flipside_rush_daily_eight_v1', {});
// The record for daily #n: today's, or a stand-alone one for a run that started before midnight.
function dailyFor(n) { if (dailyRec.n === n) return dailyRec; if (n === dailyNumber()) return dailyToday(); return { n, best: 0, stage: 1, tries: 0, past: true }; }
function dailyToday() { const n = dailyNumber(); if (dailyRec.n !== n) dailyRec = { n, best: 0, stage: 1, tries: 0 }; return dailyRec; }
// ----- Daily leaderboard: a Cloudflare Worker + D1 database (see server/) -----
// Players are anonymous: a random device ID plus the nickname they choose. The server keeps
// each device's best score per day and checks that scores are plausible.
const LEADERBOARD_URL = 'https://flipside-leaderboard.flipside-rush.workers.dev';
const DAILY_KEY = 'flipside_rush_daily_eight_v1';
let board = null, boardError = '';   // last standing for today from the server: { day, total, top, me }
function deviceId() {
  let id = ''; try { id = localStorage.getItem('flipside_rush_device') || ''; } catch (e) {}
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(id)) {
    const a = new Uint8Array(20), abc = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    crypto.getRandomValues(a); id = Array.from(a, b => abc[b % 62]).join('');
    try { localStorage.setItem('flipside_rush_device', id); } catch (e) {}
  }
  return id;
}
const playerName = () => { try { return localStorage.getItem('flipside_rush_name') || ''; } catch (e) { return ''; } };
async function boardCall(day, body) {
  const res = await fetch(`${LEADERBOARD_URL}/daily/${day}` + (body ? '' : `?device=${deviceId()}`),
    body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const err = new Error(data.message || 'The leaderboard is not reachable right now.'); err.code = data.error; throw err; }
  return data;
}
// Sends today's best run if it has not been sent yet. Returns an error code, or '' when done.
async function submitBest(r = dailyToday()) {
  const name = playerName();
  if (MODE !== 'game' || !name || !r.run || r.run.sent) return '';
  try {
    board = await boardCall(r.n, { device: deviceId(), name, score: r.run.score, progress: r.run.progress, stage: r.run.stage, duration: r.run.duration, upright: !!r.run.upright });
    boardError = ''; r.run.sent = true; if (!r.past) writeStore(DAILY_KEY, r); syncUI(); renderBoard(); return '';
  } catch (e) { return e.code || 'offline'; }
}
function renderBoard() {
  const list = document.getElementById('board-list'); if (!list) return;
  const r = dailyToday(), sub = document.getElementById('board-sub');
  document.getElementById('board-title').textContent = `Daily #${r.n} leaderboard`;
  list.replaceChildren();
  if (!board || board.day !== r.n) { sub.textContent = boardError || 'Loading…'; return; }
  sub.textContent = board.total ? `${board.total} player${board.total === 1 ? '' : 's'} today` + (board.me ? ` · you are #${board.me.rank}` : playerName() ? '' : ' · pick a name to join') : 'No scores yet today. Be the first!';
  const row = (e, cls = '') => {
    const li = document.createElement('li'); if (cls) li.className = cls;
    for (const [c, v] of [['rank', '#' + e.rank], ['name', e.name], ['score', e.score], ['stage', 'Stage ' + stageLabel(e.stage)]]) {
      const span = document.createElement('span'); span.className = c; span.textContent = v; li.append(span);   // names are player text: never HTML
      if (c === 'name' && e.upright) {   // the name shortens before the badge does
        const n = document.createElement('span'); n.textContent = v; span.className = 'name has-tag'; span.replaceChildren(n);
        const tag = document.createElement('small'); tag.className = 'upright-tag'; tag.textContent = 'UPRIGHT'; tag.title = 'Played upright the whole run (harder)'; span.append(tag);
      }
    }
    list.append(li);
  };
  for (const e of board.top) row(e, e.me ? 'me' : '');
  if (board.me && !board.top.some(e => e.me)) { const gap = document.createElement('li'); gap.className = 'gap'; gap.textContent = '⋯'; list.append(gap); row(board.me, 'me'); }
}
async function openBoard() {
  showPanel('board'); boardError = ''; renderBoard();
  if (dailyToday().run && !dailyToday().run.sent) await submitBest();
  try { board = await boardCall(dailyToday().n); } catch (e) { boardError = e.code ? e.message : 'The leaderboard needs an internet connection.'; }
  renderBoard(); syncUI();
}
function showPanel(name) {
  previousFocus = document.activeElement; openDialog = name;
  if (state === 'play') setPaused(true);
  document.getElementById(name + '-panel').hidden = false; syncUI();
  (document.getElementById(name === 'name' ? 'name-input' : 'board-close') || {}).focus?.({ preventScroll: true });
}
function openNamePanel(message = '') {
  document.getElementById('name-input').value = playerName();
  document.getElementById('name-error').textContent = message;
  showPanel('name');
}
function setupBoardUI() {
  if (MODE !== 'game' || document.getElementById('board-panel')) return;
  const card = document.getElementById('daily');
  const btn = document.createElement('button'); btn.id = 'daily-board'; btn.textContent = 'Leaderboard';
  card.insertBefore(btn, document.getElementById('daily-share'));
  document.body.insertAdjacentHTML('beforeend', `
<section id="board-panel" class="veil" role="dialog" aria-modal="true" aria-labelledby="board-title" hidden><div class="panel">
  <button class="close-panel" id="board-close-top" aria-label="Close leaderboard">×</button>
  <h1 id="board-title">Today's leaderboard</h1><p id="board-sub"></p><ol id="board-list"></ol>
  <footer><button id="board-name">Change name</button><button id="board-close" class="primary">Done</button></footer>
</div></section>
<section id="name-panel" class="veil" role="dialog" aria-modal="true" aria-labelledby="name-title" hidden><div class="panel">
  <h1 id="name-title">Join the daily leaderboard</h1><p>Pick a name to show next to your daily scores. No account needed.</p>
  <form id="name-form"><input id="name-input" maxlength="16" autocomplete="nickname" spellcheck="false" aria-describedby="name-error" placeholder="Your name">
  <p id="name-error" role="alert"></p>
  <footer><button type="button" id="name-skip">Not now</button><button type="submit" class="primary">Save</button></footer></form>
</div></section>`);
  btn.onclick = () => { audio(); openBoard(); };
  document.getElementById('board-close').onclick = closeDialog;
  document.getElementById('board-close-top').onclick = closeDialog;
  document.getElementById('board-name').onclick = () => { closeDialog(); openNamePanel(); };
  document.getElementById('name-skip').onclick = closeDialog;
  document.getElementById('name-form').onsubmit = async e => {
    e.preventDefault();
    const input = document.getElementById('name-input'), err = document.getElementById('name-error');
    const name = input.value.normalize('NFKC').replace(/\s+/g, ' ').trim();
    if (!/^[\p{L}\p{N} _.\-]{2,16}$/u.test(name)) { err.textContent = 'Use 2-16 letters, numbers, spaces, . _ or -.'; return; }
    const old = playerName();
    try { localStorage.setItem('flipside_rush_name', name); } catch (e2) {}
    const r = dailyToday(); if (r.run && old !== name) r.run.sent = false;   // a new name is sent with today's best
    const code = await submitBest();
    if (code === 'name') { try { localStorage.setItem('flipside_rush_name', old); } catch (e2) {} err.textContent = 'That name is not allowed. Please choose another.'; return; }
    closeDialog(); if (code && code !== 'name') notify('Name saved. Your score will be sent when the leaderboard is reachable.');
    else if (board && board.me) notify(`You are #${board.me.rank} of ${board.total} today.`);
  };
}

function shareText() {
  const r = dailyToday(), st = r.stage || 1;
  let row = ''; for (let k = 1; k <= Math.max(WORLDS.length, st); k++) row += k <= st ? WORLD_EMOJI[worldOf(k)] : '\u2B1B';
  const rank = board && board.day === r.n && board.me ? ` \u00b7 #${board.me.rank} of ${board.total}` : '';
  return `Flipside Rush Daily #${r.n}\n${row}\n${r.best} pts \u00b7 Stage ${stageLabel(st)}${rank}\n${GAME_URL}`;
}
let genSeed = 1, noticeTimer = 0, worldChallengeStage = 0;
let volcanoPlanStage = 0, volcanoPhrase = 0;
// Lily Pond: once the frog lands on a pad it starts to sink, and goes under o.sinkB beats past the pad's start.
// A blocker on the other side (reeds over a lily pad, a puddle under a leaf perch) starts a full hop plus half a
// beat in, so you must land before it and stay until it passes. The pad goes PAD_SPARE beats after the blocker
// ends (OLD_SPARE for old, yellowed pads), so you can leave any time in a window of a hop plus the spare beats.
const REED_LEN = 0.5, PAD_SPARE = 1.25, OLD_SPARE = 0.5;
let pondPhrase = 0, pondTongue = null;
const SAFE_TFLIP = (-FLIP_V + Math.sqrt(FLIP_V * FLIP_V + 2 * G * 0.82 * TRAVEL)) / (G * 0.82);
// One-shot geysers: charge, erupt across 68% of the corridor, then collapse.
// Reserve all escape gaps at the maximum tempo, so an accelerating run remains fair.
const GEYSER_BP = 190 / 60, GEYSER_WARN = 1.15 * GEYSER_BP;
const GEYSER_RISE = 0.22, GEYSER_TAIL = 0.25, GEYSER_FALL = 0.32;
const geyserExt = (o, beat = beatPos) => beat < o.erupt ? 0 : beat < o.erupt + GEYSER_RISE ? (beat - o.erupt) / GEYSER_RISE : beat < o.end ? 1 : Math.max(0, 1 - (beat - o.end) / GEYSER_FALL);
const geyserHeight = () => Math.max(0, Math.min((cBot - cTop) * 0.68, cBot - cTop - PS - 18));
// Sea currents change gravity by this fraction while you are mid-flip: flips with the flow are
// quicker, flips against it clearly slower. Walls reached against the flow get just enough room for
// the slow flip plus reaction time, so you must commit early.
const CURRENT_PUSH = 0.65;
const flipTimeAt = f => (-FLIP_V + Math.sqrt(FLIP_V * FLIP_V + 2 * G * f * TRAVEL)) / (G * f);
const AGAINST_TFLIP = flipTimeAt(1 - CURRENT_PUSH);
let currentZone = null;   // the current being planned; it grows to cover its walls
// Candy gobstoppers: a ball rolls toward you at GOB_VX times the scroll speed, bouncing between the surfaces
// every GOB_H beats, timed so it strikes surface o.side just as it reaches you. Be on the other side.
const GOB_VX = 0.5, GOB_H = 1.2;
const gobR = () => Math.min(26, (cBot - cTop) * 0.07);
const gobPos = (o, beat) => {   // world beat x and screen y of the ball at a given beat
  const I = cBot - cTop, R = gobR(), ph = (((o.meet - beat) / GOB_H) % 2 + 2) % 2, f = ph < 1 ? ph : 2 - ph;
  return { xb: o.meet + GOB_VX * (o.meet - beat), y: o.side === 1 ? cBot - R - f * (I - 2 * R) : cTop + R + f * (I - 2 * R) };
};
// Space zero-gravity zones: inside, gravity is off, you drift at ZERO_DRIFT px/s, and a tap reverses your drift
// even mid-air. Debris gates inside leave one gap (high, middle or low) to steer through.
const ZERO_DRIFT = 200, GATE_SPOTS = [0.2, 0.5, 0.8];
const gateGap = () => { const I = cBot - cTop; return Math.min(I - 8, Math.max(PS + 26, Math.min(5 * PS, I * 0.55))); };
let zeroZones = [];
const zeroAt = beat => zeroZones.find(z => beat >= z.b && beat <= z.e);
// Sticky gaps: lined up with the next gate's gap, your drift slows to ZERO_STICKY of normal so you can stay in it.
const ZERO_STICKY = 0.4;
const nextGate = () => { let g = null; for (const o of obs) if (o.gate && o.floor && o.b + o.wb > beatPos - PS / 2 / PPB && (!g || o.b < g.b)) g = o; return g; };
const linedUp = (g, py) => g && Math.abs(py + PS / 2 - (cTop + g.gc * (cBot - cTop))) <= gateGap() / 2 - PS / 2;
// Nightmare: the world is dark. Your headlight lights a cone ahead whose reach follows `light` (1 full, 0 empty).
// Light drains over LIGHT_DRAIN seconds and each orb (a wisp) restores LIGHT_ORB; wisps also glow. Lightning on
// every 4th beat lifts the dark for a moment, and pairs of eyes mark every obstacle, so nothing is ever invisible.
const LIGHT_DRAIN = 20, LIGHT_ORB = 0.3;
let light = 1, inNightmare = false, darkCv = null, dctx = null, lastBolt = -1;
let ghostCycle = -1;
function nightmareGhostState(){
 if(worldNow()!=='nightmare'||state!=='play'||tr)return null;
 const age=Math.max(0,t-stageT0),cycle=Math.floor(age/8),phase=age%8-2;
 if(phase<0||phase>2.8)return null;
 const fade=Math.min(1,phase/.4,(2.8-phase)/.65),flicker=settings.reducedMotion?1:phase<.5?(phase<.12||phase>.27?1:.2):1;
 const alpha=Math.max(0,fade)*flicker*.65,drift=settings.reducedMotion?0:Math.sin(phase*2)*5;
 const x=vertical?W*(.4+.22*hash(cycle*5+8)):PX+PS+80+Math.max(30,W-PX-PS-180)*(.3+.4*hash(cycle*5+8));
 return {cycle,alpha,x,y:CY+(hash(cycle*7+3)-.5)*(cBot-cTop)*.38+drift};
}
const boltAt = () => { const ph = beatPos % 4; return settings.reducedMotion ? Math.max(0, 1 - Math.abs(ph - 0.25) / 0.6) * 0.7 : Math.max(0, 1 - ph / 0.35); };
function drawDarkness() {
  if (!darkCv || darkCv.width !== cv.width || darkCv.height !== cv.height) { darkCv = document.createElement('canvas'); darkCv.width = cv.width; darkCv.height = cv.height; dctx = darkCv.getContext('2d'); }
  const m = ctx.getTransform(), bolt = state === 'play' ? boltAt() : 0.35;
  dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.globalCompositeOperation = 'source-over'; dctx.clearRect(0, 0, darkCv.width, darkCv.height);
  dctx.fillStyle = `rgba(2,3,9,${0.95 * (1 - 0.82 * bolt)})`; dctx.fillRect(0, 0, darkCv.width, darkCv.height);
  dctx.setTransform(m); dctx.globalCompositeOperation = 'destination-out';
  dctx.save(); dctx.beginPath(); dctx.rect(-60, cTop, W + 120, cBot - cTop); dctx.clip();   // light stays inside the corridor
  const hole = (x, y, rad, a) => { const g = dctx.createRadialGradient(x, y, 1, x, y, rad); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); dctx.fillStyle = g; dctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
  const px = PX + PS * 0.85, py = player.y + PS / 2, reach = 85 + 340 * light, half = 0.42;
  const beam = dctx.createRadialGradient(px, py, 2, px, py, reach); beam.addColorStop(0, 'rgba(0,0,0,.97)'); beam.addColorStop(0.55, `rgba(0,0,0,${0.6 + 0.3 * light})`); beam.addColorStop(1, 'rgba(0,0,0,0)');
  dctx.fillStyle = beam; dctx.beginPath(); dctx.moveTo(px, py); dctx.arc(px, py, reach, -half, half); dctx.closePath(); dctx.fill();
  hole(PX + PS / 2, py, 50, 0.7);   // a little spill around the ship
  for (const o of orbs) if (!o.got) { const ox = sx(o.b); if (ox > -120 && ox < W + 120) hole(ox, orbY(o), 105, 0.9); }
  const ghost=nightmareGhostState();if(ghost)hole(ghost.x,ghost.y,68,.75*ghost.alpha);
  dctx.restore();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(darkCv, 0, 0); ctx.restore();
  // eyes in the dark: every obstacle shows a faint outline and a blinking pair of eyes
  ctx.save(); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(148,169,211,0.25)';
  for (const o of obs) {
    const r = rect(o); if (r.off || r.x > W + 10 || r.x + r.w < -10 || r.h < 4) continue;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    const tipY=o.type==='wall'?(o.floor?r.y:r.y+r.h):r.y;ctx.strokeStyle='rgba(183,193,229,.43)';ctx.beginPath();ctx.moveTo(r.x+1,tipY);ctx.lineTo(r.x+r.w-1,tipY);ctx.stroke();ctx.strokeStyle='rgba(148,169,211,.25)';
    const open = settings.reducedMotion || hash(o.seed + Math.floor(t * 1.3 + o.seed)) > 0.12; if (!open) continue;
    const ey = o.type === 'wall' ? (o.floor ? r.y + 14 : r.y + r.h - 14) : r.y + r.h / 2, ex = r.x + r.w / 2;
    glow('#ff5a4f', 8); ctx.fillStyle = 'rgba(255,110,95,0.9)';
    ctx.beginPath(); ctx.ellipse(ex - 7, ey, 3.4, 2.1, 0, 0, Math.PI * 2); ctx.ellipse(ex + 7, ey, 3.4, 2.1, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.shadowBlur = 0; ctx.restore();
}
// Jungle dart traps: carved heads sit in both surfaces. When the trap is DART_LEAD seconds away, the head on
// your side locks on and glows; DART_WARN seconds later it fires a dart down that lane, flying at
// DART_SPEED times the scroll speed. From lock to impact is about 0.8 s: flip out of the lane.
const DART_LEAD = 1.15, DART_WARN = 0.45, DART_SPEED = 1, DART_W = 46;
// Sky sun pendulums: a weight on a chain from one surface swings through a wide arc (SUN_SWING each way,
// SUN_PERIOD beats a full swing) and sweeps the far surface at the bottom, just as you pass the pivot.
const SUN_SWING = 70 * Math.PI / 180, SUN_PERIOD = 2;
const sunR = () => Math.min(36, (cBot - cTop) * 0.09);
// In a narrow corridor the swing is capped so the weight never rises into the anchor side's riding lane.
const sunSwing = () => { const R = sunR(), L = cBot - cTop - R - 2, k = (PS + R + 8) / L; return k >= 1 ? 0 : Math.min(SUN_SWING, Math.acos(k)); };
const sunAngle = (o, beat = beatPos) => sunSwing() * Math.sin(2 * Math.PI * (beat - o.pivot) / SUN_PERIOD);
let sunAnchor = 1;
// Factory piston gauntlet: ceiling pistons slam at cycle beat 0, floor pistons at beat 3 (a 6-beat cycle counted
// on the music's beat). A slam is fully out until PRESS_HOLD and gone by PRESS_OUT, leaving ~2.5 beats to flip
// across. Two countdown ticks on the beats before each slam, and the housing glows for PRESS_WARN beats.
const PRESS_CYCLE = 6, PRESS_HALF = 3, PRESS_HOLD = 0.3, PRESS_OUT = 0.45, PRESS_LEN = 9, PRESS_WARN = 1.5;
const pressPhase = (o, beat = beatPos) => (((beat - o.pressAt) % PRESS_CYCLE) + PRESS_CYCLE) % PRESS_CYCLE;
const pressExt = (o, beat) => { const ph = pressPhase(o, beat); return ph < 0.06 ? ph / 0.06 : ph < PRESS_HOLD ? 1 : ph < PRESS_OUT ? (PRESS_OUT - ph) / (PRESS_OUT - PRESS_HOLD) : 0; };
function genRandom() { genSeed = (Math.imul(genSeed,1664525) + 1013904223) >>> 0; return genSeed / 4294967296; }
function notify(message) {
  const el = document.getElementById('notice'); el.textContent = message; el.hidden = false;
  clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { el.hidden = true; }, 3400);
}
function checkGoals() {
  if (practice || tutorial) return;
  const earned = GOALS.filter(g => !career.unlocked.includes(g.id) && g.value(career) >= g.target);
  for (const goal of earned) career.unlocked.push(goal.id);
  writeStore('flipside_rush_progress_v1', career);
  if (earned.length) notify(earned.length === 1 ? `${earned[0].title} · ${earned[0].trail} trail unlocked` : `${earned.length} goals complete · new trails unlocked`);
}
function recordOrb() {
  runStats.orbs++; runStats.chain++; runStats.bestChain = Math.max(runStats.bestChain,runStats.chain);
  if (!practice && !tutorial) { career.totalOrbs++; career.bestChain = Math.max(career.bestChain,runStats.chain); checkGoals(); }
}
function recordStage(st) {
  if (practice || tutorial) return;
  career.maxStage = Math.max(career.maxStage,st);
  const visitedWorld=worldOf(st);if(!career.visited.includes(visitedWorld))career.visited.push(visitedWorld);
  if (stageOrbs >= 3 && runStats.stageMisses === 0) career.cleanWorld = true;
  if (runStats.upright && st >= 3) career.uprightSea = true;
  checkGoals();
}
function applyAudioSettings() {
  if (!ac) return;
  const n = ac.currentTime;
  master.gain.cancelScheduledValues(n); master.gain.setTargetAtTime(muted || paused ? 0.0001 : 0.8,n,0.025);
  musicOutput.gain.setTargetAtTime(settings.music,n,0.03);
  sfxBus.gain.setTargetAtTime(0.85 * settings.effects,n,0.03);
}
// Phones: go full screen where the browser allows it (Android). Either orientation plays; turning the phone mid-run pauses.
const coarse = matchMedia('(pointer: coarse)'), portraitPhone = matchMedia('(orientation: portrait) and (pointer: coarse)');
// Facebook, Instagram and Messenger open links in a built-in browser that usually stays upright, so the game
// cannot switch to landscape there. On the start screen, offer the phone's own browser instead.
const inAppBrowser = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger/i.test(navigator.userAgent);
let inAppDismissed = false; try { inAppDismissed = sessionStorage.getItem('flipside_inapp_ok') === '1'; } catch (e) {}
function initInApp() {
  const box = document.getElementById('inapp'); if (!box || !inAppBrowser) return;
  const android = /Android/i.test(navigator.userAgent), open = document.getElementById('inapp-open');
  if (android) {   // hand the page to the default browser
    open.href = `intent://${location.host}${location.pathname}${location.search}${location.hash}#Intent;scheme=https;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(location.href)};end`;
    open.hidden = false;
  } else document.getElementById('inapp-copy').textContent = "This browser can't turn sideways, and landscape is much easier. Tap \u2022\u2022\u2022 (top right) and choose Open in external browser.";
  document.getElementById('inapp-dismiss').onclick = () => { inAppDismissed = true; try { sessionStorage.setItem('flipside_inapp_ok', '1'); } catch (e) {} syncUI(); cv.focus({preventScroll:true}); };
}
function goLandscape() {
  if (!coarse.matches || document.fullscreenElement || !document.fullscreenEnabled) return;
  try { document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch (e) {}
}
// Upright play is harder (less of the track is in view). A run only counts as upright if it is played upright
// the whole way; turning sideways mid-run drops that for the rest of the run.
addEventListener('resize', () => {
  if (state === 'play' && !tutorial && runStats?.upright && !vertical) { runStats.upright = false; runStats.leftUpright = true; }
  if (openDialog === 'rotate' && !vertical) { const go = pendingStart; closeDialog(); pendingStart = null; go?.(); }
});
matchMedia('(orientation: portrait)').addEventListener?.('change', e => {
  if (state !== 'play' || paused) return;
  const lost = !e.matches && !tutorial && (runStats?.upright || runStats?.leftUpright);
  if (lost) { runStats.upright = false; runStats.leftUpright = true; }
  setPaused(true, lost ? 'Screen turned. This run no longer counts as upright.' : 'Screen turned. Resume when you are ready.');
});
// New phone players holding the phone upright are asked to turn it sideways before a run starts.
// Turning the phone starts the run; "Play upright (harder)" is remembered (Settings can bring the reminder back).
let pendingStart = null;
function gateStart(go) {
  if (MODE !== 'game' || !coarse.matches || !vertical || settings.upright || inAppBrowser || !document.getElementById('rotate-panel')) return go();
  pendingStart = go; previousFocus = document.activeElement; openDialog = 'rotate';
  document.getElementById('rotate-panel').hidden = false; syncUI();
  document.getElementById('rotate-upright').focus({preventScroll:true});
}
const narrowBar = matchMedia('(max-width: 450px)'), shortLandscape = matchMedia('(orientation: landscape) and (max-height: 520px)'), INVITE_AT = 0.5;   // seconds after dying before the feedback invitation shows
narrowBar.addEventListener?.('change', () => syncUI());
function syncUI() {
  const ia = document.getElementById('inapp'); if (ia) ia.hidden = !(inAppBrowser && MODE === 'game' && state === 'menu' && !inAppDismissed && !openDialog);
  document.getElementById('pause-button').hidden = state !== 'play';
  const fb = document.getElementById('feedback-open'); if (fb) { fb.textContent = narrowBar.matches ? '\u{1F4AC}' : 'Feedback'; fb.hidden = state === 'play' || MODE !== 'game'; }
  // After every death, a big invitation sits just under TAP TO RETRY (it appears once the end screen has settled).
  const inv = document.getElementById('feedback-invite');
  if (inv) {
    inv.hidden = !(MODE === 'game' && state === 'dead' && deadT >= INVITE_AT && !openDialog && !tutorial);
    if (!inv.hidden) {   // short sideways phones: CSS tucks it into the bottom-left corner instead
      const sc = vertical ? uiScale : scale; inv.style.top = shortLandscape.matches ? '' : Math.round(innerHeight / 2 + (H / 2 + 112 - CY) * sc + 22 + inv.offsetHeight / 2) + 'px'; inv.classList.toggle('calm', settings.reducedMotion); }
  }
  // Narrow phones: Sound and Feedback show as icons so the toolbar fits (their aria-labels keep the full names).
  const sound = document.getElementById('sound-button'); sound.textContent = narrowBar.matches ? (muted ? '\u{1F507}' : '\u{1F50A}') : muted ? 'Sound off' : 'Sound on';
  sound.setAttribute('aria-pressed',String(muted)); sound.setAttribute('aria-label',muted ? 'Unmute sound' : 'Mute sound');
  document.getElementById('pause-panel').hidden = !paused || !!openDialog;
  document.getElementById('lesson').hidden = !tutorial || paused;
  const dc = document.getElementById('daily'), onMenu = state === 'menu', onDead = state === 'dead' && daily;
  if (dc) dc.hidden = MODE !== 'game' || !(onMenu || onDead) || !!openDialog || !!tutorial || paused;   // daily challenge lives on the main game page
  if (dc && !dc.hidden) {
    const r = dailyToday();
    document.getElementById('daily-title').textContent = onDead ? `Daily #${r.n} \u00b7 today's best ${r.best}` : `Daily challenge #${r.n}`;
    const rank = board && board.day === r.n && board.me ? `#${board.me.rank} of ${board.total} today` : '';
    document.getElementById('daily-sub').textContent = onDead ? (rank ? rank + ' \u00b7 tap the game to try again' : 'Tap the game to try again. Same course all day.')
      : r.best ? `Today's best: ${r.best} \u00b7 Stage ${stageLabel(r.stage)}` + (rank ? ' \u00b7 ' + rank : '') : 'Same course for everyone today. Unlimited tries.';
    document.getElementById('daily-share').hidden = !(r.best > 0);
    document.getElementById('daily-share').className = onDead ? 'primary' : '';
    document.getElementById('daily-menu').hidden = !onDead;
    document.getElementById('daily-play').hidden = onDead;
  }
}
function setPaused(value, reason = 'Take a breath. Your run is waiting.') {
  if (state !== 'play') return;
  paused = value; buffer = 0; retryQueued = false;
  if (value) { resetMusic(); previousFocus = document.activeElement; }
  else { last = performance.now(); audio(); }
  applyAudioSettings(); document.getElementById('pause-reason').textContent = reason;
  syncUI();
  if (value && !openDialog) document.getElementById('resume-button').focus();
  else if (!value) cv.focus({preventScroll:true});
}
// ----- Feedback: a toolbar button on the title and end screens opens a short form. It goes to the
// leaderboard server with a few details about the last run, shown to the player before sending.
let lastRun = null, feedbackRating = 0;
const hitKind = h => !h ? '' : h.perch ? 'tearing leaf' : h.oldpad ? 'old lily pad' : h.pad ? 'sinking lily pad' : h.water ? 'open water' : h.reeds ? 'reeds' : h.geyser ? 'geyser' : h.lava ? 'lava' : h.gob ? 'gobstopper' : h.gate ? 'zero-g gate' : h.dart ? 'dart' : h.sun ? 'sun weight' : h.press ? 'piston' : h.rock ? 'rock' : h.type === 'mid' ? 'floating hazard' : h.type || 'wall';
function feedbackContext() {
  const ctx = { from: state === 'dead' ? 'end screen' : 'menu', device: coarse.matches ? 'touch' : 'mouse', upright: vertical, screen: `${innerWidth}x${innerHeight}`,
    browser: navigator.userAgent.slice(0, 200), reducedMotion: settings.reducedMotion, best, bestStage };
  if (lastRun) ctx.run = lastRun;
  return ctx;
}
function prepareFeedback() {
  const r = lastRun, ctxText = r ? `Stage ${stageLabel(r.stage)}, score ${r.score}, ${r.end === 'crushed' ? 'crushed' : 'hit ' + (/^[aeiou]/.test(r.hit) ? 'an ' : 'a ') + r.hit}${r.daily ? `, Daily #${r.daily}` : r.practice ? ', practice' : ''}` : '';
  document.getElementById('feedback-context').textContent = 'Sent along to help: ' + (ctxText ? 'your last run (' + ctxText + '), ' : '') +
    `your ${coarse.matches ? 'device held ' + (vertical ? 'upright' : 'sideways') : 'browser'}, and screen size.` + (playerName() ? ` Your leaderboard name, ${playerName()}.` : ' No name or account.');
  document.getElementById('feedback-error').textContent = '';
}
function setFeedbackRating(n) {
  feedbackRating = n;
  for (const b of document.querySelectorAll('#feedback-rating button')) b.setAttribute('aria-checked', String(+b.dataset.rate === n));
}
async function sendFeedback() {
  const text = document.getElementById('feedback-text').value.trim(), err = document.getElementById('feedback-error'), btn = document.getElementById('feedback-send');
  if (!text && !feedbackRating) { err.textContent = 'Pick a face or write a few words first.'; return; }
  btn.disabled = true; btn.textContent = 'Sending…'; err.textContent = '';
  try {
    const res = await fetch(`${LEADERBOARD_URL}/feedback`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ device: deviceId(), name: playerName(), rating: feedbackRating || null, text, context: feedbackContext() }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Could not send right now. Your note is still here; try again in a moment.');
    document.getElementById('feedback-text').value = ''; setFeedbackRating(0); closeDialog(); notify('Thanks! Your feedback was sent.');
  } catch (e) {
    err.textContent = e instanceof TypeError ? 'Could not reach the server. Check your connection and try again; your note is still here.' : e.message;
  } finally { btn.disabled = false; btn.textContent = 'Send'; }
}
function showDialog(name) {
  previousFocus = document.activeElement; openDialog = name;
  if (state === 'play') setPaused(true);
  document.getElementById('settings-panel').hidden = name !== 'settings';
  document.getElementById('goals-panel').hidden = name !== 'goals';
  const wp = document.getElementById('worlds-panel'); if (wp) wp.hidden = name !== 'worlds';
  const fp = document.getElementById('feedback-panel'); if (fp) fp.hidden = name !== 'feedback';
  if (name === 'goals') renderGoals();
  if (name === 'worlds') renderWorlds();
  if (name === 'feedback') prepareFeedback();
  syncUI();document.getElementById(name+'-panel').querySelector('.panel').scrollTop=0;
  document.getElementById(name === 'settings' ? 'music-volume' : name + '-title').focus({preventScroll:true});
}
function syncUprightSetting() { const b = document.getElementById('upright-setting'); if (b) b.checked = !settings.upright; }
function closeDialog() {
  document.getElementById('settings-panel').hidden = true; document.getElementById('goals-panel').hidden = true; document.getElementById('share-panel').hidden = true;
  for (const id of ['board-panel', 'name-panel', 'worlds-panel', 'rotate-panel', 'feedback-panel']) { const el = document.getElementById(id); if (el) el.hidden = true; }
  openDialog = ''; syncUI();
  if (paused) document.getElementById('resume-button').focus();
  else cv.focus({preventScroll:true});   // Space starts/retries instead of reopening the toolbar menu.
  previousFocus = null;
}
// Worlds panel: every world you have reached can be practiced from its start.
function badgeCanvas(world, reached) {
  const c = document.createElement('canvas'), k = 2; c.width = c.height = 44 * k;
  const saved = ctx; ctx = c.getContext('2d'); ctx.scale(k, k);
  try { worldBadge(world, 0, 0, 44, reached, false); } finally { ctx = saved; }
  return c;
}
function renderWorlds() {
  const list = document.getElementById('world-list'); list.innerHTML = '';
  WORLDS.forEach((w, i) => {
    const reached = career.visited.includes(w) || i === 0, card = document.createElement('article');
    card.className = 'world-card' + (reached ? '' : ' locked');
    card.append(badgeCanvas(w, reached));
    const name = document.createElement('strong'); name.textContent = `${i + 1} · ${reached ? WORLD_TITLE[w].toLowerCase().replace(/(^|\s)\S/g, m => m.toUpperCase()) : '???'}`; card.append(name);
    if (reached) { const b = document.createElement('button'); b.textContent = 'Practice'; b.onclick = () => { closeDialog(); audio(); goLandscape(); gateStart(() => { startPractice(i + 1); cv.focus({preventScroll:true}); }); }; card.append(b); }
    else { const s = document.createElement('small'); s.textContent = 'Reach it in a run'; card.append(s); }
    list.append(card);
  });
}
function startPractice(st) {
  reset(); daily = false; practice = true; practiceWorld = st;
  score = progress = (st - 1) * STAGE_LEN; shownStage = st; dispHue = hueFor(st); state = 'play'; stageT0 = t;
  syncUI(); applyAudioSettings();
}
function renderGoals() {
  document.getElementById('career-summary').textContent = `Best stage ${stageLabel(career.maxStage)} · ${career.totalOrbs} orbs · best chain ${career.bestChain}`;
  document.getElementById('goal-list').innerHTML = GOALS.map(g => {
    const won = career.unlocked.includes(g.id), equipped = career.equipped === g.id;
    const progress = g.id.includes('world') || g.id === 'night-visitor' ? '' : ` · ${Math.min(g.target,g.value(career))}/${g.target}`;
    return `<article class="goal"><strong>${won ? '✓ ' : ''}${g.title}</strong><small>${g.copy}${won ? '' : progress}</small><small>${g.trail} trail</small>${won ? `<button data-equip="${g.id}" ${equipped ? 'disabled' : ''}>${equipped ? 'Equipped' : 'Equip trail'}</button>` : ''}</article>`;
  }).join('');
}
const LESSON = [
  ['One tap changes gravity','Tap or press Space to move from the floor to the ceiling.'],
  ['Touch down, then flip','You can flip again when you reach a surface. Tap to return to the floor.'],
  ['Orbs give you breathing room','Tap to collect this orb on your way up. Watch the corridor open.'],
  ['A little more space','Every orb pushes the floor and ceiling apart.'],
  ['Read the path ahead','The ceiling is blocked. Tap to move to the floor and pass the wall.']
];
function lessonPhase(phase) {
  tutorial.phase = phase; tutorial.waiting = phase !== 3; tutorial.since = t;
  // Upright play: the floor is the right wall and the ceiling the left wall.
  const say = str => vertical ? str.replace(/floor and ceiling/g, 'two walls').replace(/the floor/g, 'the right wall').replace(/the ceiling/g, 'the left wall').replace(/The ceiling/g, 'The left wall').replace(/on your way up/g, 'on your way across').replace(/and pass the wall/g, 'and get past it') : str;
  document.getElementById('lesson-title').textContent = say(LESSON[phase][0]);
  document.getElementById('lesson-copy').textContent = say(LESSON[phase][1]); syncUI();
  if (phase === 2) {
    hh = 185; cTop = CY-hh; cBot = CY+hh; player.y = cBot-PS;
    const travel=(-FLIP_V+Math.sqrt(FLIP_V*FLIP_V+2*G*(hh-PS/2)))/G;
    orbs=[{b:beatPos+travel*bpm/60,pos:0,got:false}];
  }
  if (phase === 4) {
    hh = HH0; cTop = CY-hh; cBot = CY+hh; player.y = cTop; player.g = -1; player.grounded = true; player.vy = 0;
    obs = [{type:'wall',b:beatPos+2.3,wb:0.36,frac:0.4,floor:false,seed:77,passed:false}]; orbs = [];
  }
}
// ----- First-time tips: the first time each new thing appears, slow the game and point at it -----
const TIPS = {
  switch: ['Switching wall', 'Dashed walls jump to the other side. Watch the ghost outline.'],
  mid: ['Floating block', 'Floating blocks only hit you mid-flip. Stay on a surface to pass.'],
  bounce: ['Gobstopper', 'It bounces toward you. The pink ring marks where it lands as it reaches you: be on the other side.'],
  sinkpad: ['Sinking lily pads', 'Drop onto the pad before the reeds, wait for them to pass, then hop up before your pad sinks.'],
  oldpad: ['Old lily pads', 'Yellowed pads sink much sooner. Once the reeds pass, hop straight off.'],
  perch: ['Leaf perches', 'Hop up onto the leaf before the puddle below, wait for it to pass, then drop before the leaf tears loose.'],
  pondwater: ['Open water', 'Frogs can\'t land in open water. Ride the other side, and hop past the water and reeds.'],
  lava: ['Lava', 'Glowing pools cover the floor or ceiling. Ride the other side, and flip as each pool ends so you land just past it. You can fly over lava.'],
  geyser: ['Lava geyser', 'Sparks and a rising hiss mean a vent will erupt. Ride the opposite surface. Let each jet pass behind you before flipping back for the next one.'],
  dark: ['Lights out', 'Your headlight fades. Grab the glowing wisps to recharge it. Lightning lights the way for a moment, and eyes mark every wall.'],
  zerog: ['Zero gravity', 'You float slowly, and a tap reverses your drift even mid-air. Steer through the gaps.'],
  dart: ['Dart trap', 'When a carved head glows on your side, a dart is coming down your lane. Flip out of the way.'],
  sunswing: ['Sun pendulum', 'The weight sweeps the far surface at the bottom of its swing. Ride the side it hangs from, and flip while it swings away.'],
  piston: ['Pistons', 'Ceiling and floor pistons take turns slamming. Listen for tick, tick, SLAM, and flip to the quiet side between slams.'],
  rockfall: ['Cracked rock', 'Glowing cracks mean it will drop to the far side. Ride the side it hangs from. Solid rocks stay put.'],
  blink: ['Blink wall', 'It swaps sides on every beat, then locks. Watch where it settles and get to the open side.'],
  current: ['Current', 'Flips with the arrows are quick; against them, slow. Flip early against the flow.'],
  squeeze: ['Closing in', 'The walls are closing in. Grab orbs to push them back.']
};
const TIP_TIME = 2.2;                       // real seconds a tip stays up
let tipsSeen = readStore('flipside_rush_tips_v1', {}), tip = null;
// Game speed while a tip is up: eases down to about a third, then back. Everything slows together, so timing stays fair.
function tipScale() { if (!tip) return 1; const k = TIP_TIME - tip.life; return 1 - 0.68 * Math.min(1, k / 0.25, tip.life / 0.5); }
function checkTips() {
  if (!settings.tips || tip || tutorial || tr || state !== 'play') return;
  const inView = x => x > PX + PS + 60 && x < Math.min(W - 40, PX + 620);
  let found = null;
  for (const o of obs) {
    const id = o.pad ? (!o.floor ? 'perch' : o.old ? 'oldpad' : 'sinkpad') : o.water || o.reeds ? 'pondwater' : o.geyser ? 'geyser' : o.lava ? 'lava' : o.dart ? 'dart' : o.press ? 'piston' : o.rock && !o.landed ? 'rockfall' : o.blink && !o.locked ? 'blink' : o.sw && !o.done ? 'switch' : o.type === 'mid' ? (o.kind || o.motion || 'mid') : null;
    if (!id || tipsSeen[id] || !TIPS[id]) continue;
    const r = o.dart ? { x: sx(o.sb) } : rect(o); if ((r.off && !o.dart && !o.geyser && !o.pad) || !inView(r.x)) continue;
    found = { id, ref: o }; break;
  }
  if (!found && !tipsSeen.dark && worldNow() === 'nightmare' && !tr) found = { id: 'dark' };
  if (!found && !tipsSeen.zerog) for (const z of zeroZones) if (inView(sx(z.b))) { found = { id: 'zerog', zone: z }; break; }
  if (!found && !tipsSeen.current) for (const c of currents) if (inView(sx(c.b))) { found = { id: 'current', cur: c }; break; }
  if (!found && !tipsSeen.squeeze && hh < 95) found = { id: 'squeeze' };
  if (!found) return;
  tipsSeen[found.id] = 1; writeStore('flipside_rush_tips_v1', tipsSeen);
  tip = { ...found, life: TIP_TIME };
  if (ac && !muted) { const n = ac.currentTime; osc('sine', 880, 880, n, 0.25, 0.06, sfxBus); osc('sine', 1320, 1320, n + 0.08, 0.3, 0.05, sfxBus); }
}
function beginTutorial() {
  closeDialog(); paused = false; reset(); state = 'play'; practice = true; tutorial = {phase:0,waiting:true,since:t};
  lessonPhase(0); syncUI(); applyAudioSettings(); cv.focus({preventScroll:true});
}
function finishTutorial(skipped = false) {
  lessonComplete = true; writeStore('flipside_rush_tutorial_v1',true); tutorial = null;
  start(true); notify(skipped ? 'Ready when you are · tap to flip' : 'You’re ready · keep moving, keep collecting');
}
function updateTutorial() {
  if (!tutorial) return;
  if (tutorial.phase === 0 && !tutorial.waiting && player.grounded && player.g === -1) lessonPhase(1);
  else if (tutorial.phase === 1 && !tutorial.waiting && player.grounded && player.g === 1) lessonPhase(2);
  else if (tutorial.phase === 2 && tutorial.launched && orbs.some(o => o.got)) lessonPhase(3);
  else if (tutorial.phase === 2 && tutorial.launched && orbs.some(o => sx(o.b) < PX-40)) { orbs=[]; player.g=1;player.y=cBot-PS;player.grounded=true;lessonPhase(2);tutorial.launched=false; }
  else if (tutorial.phase === 3 && t-tutorial.since>1.2 && player.grounded) lessonPhase(4);
  else if (tutorial.phase === 4 && obs[0]?.passed) finishTutorial();
}
function initUI() {
  initInApp();
  document.getElementById('pause-button').onclick = () => setPaused(!paused);
  document.getElementById('resume-button').onclick = () => { if (!document.hidden) setPaused(false); };
  document.getElementById('sound-button').onclick = toggleMute;
  document.getElementById('settings-open').onclick = () => showDialog('settings');
  document.getElementById('pause-settings').onclick = () => showDialog('settings');
  const quit = document.getElementById('pause-quit');   // ends the run without saving its score
  if (quit) quit.onclick = () => { practiceWorld = 0; reset(); daily = false; state = 'menu'; syncUI(); cv.focus({preventScroll:true}); };
  document.getElementById('goals-open').onclick = () => showDialog('goals');
  const wo = document.getElementById('worlds-open');
  if (wo) {
    if (MODE !== 'game') wo.hidden = true;
    wo.onclick = () => showDialog('worlds');
    document.getElementById('worlds-close').onclick = closeDialog; document.getElementById('worlds-close-top').onclick = closeDialog;
    document.getElementById('worlds-full-run').onclick = () => { practiceWorld = 0; closeDialog(); audio(); goLandscape(); start(true, false); cv.focus({preventScroll:true}); };
  }
  document.getElementById('settings-close').onclick = closeDialog;
  if (document.getElementById('feedback-panel')) {
    document.getElementById('feedback-open').onclick = () => showDialog('feedback');
    document.getElementById('feedback-invite').onclick = () => showDialog('feedback');
    addEventListener('resize', () => { if (state === 'dead') syncUI(); });
    document.getElementById('feedback-close-top').onclick = closeDialog;
    document.getElementById('feedback-cancel').onclick = closeDialog;
    document.getElementById('feedback-send').onclick = sendFeedback;
    document.getElementById('feedback-rating').onclick = e => { const b = e.target.closest('[data-rate]'); if (b) setFeedbackRating(+b.dataset.rate === feedbackRating ? 0 : +b.dataset.rate); };
  }
  document.getElementById('goals-close').onclick = closeDialog;
  document.getElementById('settings-close-top').onclick = closeDialog;
  document.getElementById('goals-close-top').onclick = closeDialog;
  document.getElementById('tutorial-replay').onclick = () => { closeDialog(); gateStart(() => { tipsSeen = {}; writeStore('flipside_rush_tips_v1', tipsSeen); beginTutorial(); }); };
  document.getElementById('tutorial-skip').onclick = () => finishTutorial(true);
  document.getElementById('daily-play').onclick = () => { practiceWorld = 0; audio(); goLandscape(); gateStart(() => { start(true, true); cv.focus({preventScroll:true}); }); };
  const rotateUp = document.getElementById('rotate-upright');
  if (rotateUp) rotateUp.onclick = () => { settings.upright = true; writeStore('flipside_rush_settings_v1', settings); syncUprightSetting(); const go = pendingStart; pendingStart = null; closeDialog(); go?.(); cv.focus({preventScroll:true}); };
  const uprightBox = document.getElementById('upright-setting');
  if (uprightBox) { uprightBox.closest('label').hidden = !coarse.matches; uprightBox.onchange = () => { settings.upright = !uprightBox.checked; writeStore('flipside_rush_settings_v1', settings); }; }
  syncUprightSetting();
  document.getElementById('daily-menu').onclick = () => { practiceWorld = 0; reset(); daily = false; state = 'menu'; syncUI(); cv.focus({preventScroll:true}); };
  document.getElementById('daily-share').onclick = async () => {
    const text = shareText();
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); notify('Result copied. Paste it anywhere to share.'); return; } catch (e) {}
    const box = document.getElementById('share-box'); box.value = text;
    previousFocus = document.activeElement; openDialog = 'share'; document.getElementById('share-panel').hidden = false; syncUI();
    box.focus(); box.select();
  };
  document.getElementById('share-copy').onclick = () => { const box = document.getElementById('share-box'); box.focus(); box.select(); try { document.execCommand('copy'); notify('Copied.'); } catch (e) {} };
  document.getElementById('share-close').onclick = closeDialog;
  document.getElementById('trail-default').onclick = () => { career.equipped='';writeStore('flipside_rush_progress_v1',career);renderGoals(); };
  document.getElementById('goal-list').onclick = e => { const id=e.target.closest('[data-equip]')?.dataset.equip;if(career.unlocked.includes(id)){career.equipped=id;writeStore('flipside_rush_progress_v1',career);renderGoals();} };
  for (const [name,key] of [['music','music'],['effects','effects']]) {
    const slider=document.getElementById(name+'-volume');slider.value=Math.round(settings[key]*100);
    document.getElementById(name+'-value').value=slider.value+'%';
    slider.oninput=()=>{settings[key]=+slider.value/100;document.getElementById(name+'-value').value=slider.value+'%';writeStore('flipside_rush_settings_v1',settings);applyAudioSettings();};
  }
  const tipsBox=document.getElementById('tips-setting');tipsBox.checked=settings.tips;
  tipsBox.onchange=()=>{settings.tips=tipsBox.checked;writeStore('flipside_rush_settings_v1',settings);};
  const motion=document.getElementById('motion-setting');motion.checked=settings.reducedMotion;
  motion.onchange=()=>{settings.reducedMotion=motion.checked;if(motion.checked){shake=0;flash=0;lightning=0;}writeStore('flipside_rush_settings_v1',settings);};
  addEventListener('keydown',e=>{
    if(e.key==='Tab'&&(openDialog||paused)){
      const panel=document.getElementById(openDialog ? openDialog+'-panel' : 'pause-panel');
      const focusable=[...panel.querySelectorAll('button:not(:disabled), input, textarea')];const first=focusable[0],end=focusable.at(-1);
      if(!focusable.includes(document.activeElement)){e.preventDefault();(e.shiftKey?end:first).focus();}
      else if(e.shiftKey&&document.activeElement===first){e.preventDefault();end.focus();}
      else if(!e.shiftKey&&document.activeElement===end){e.preventDefault();first.focus();}
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)setPaused(true,'Your run paused while you were away.');});
  addEventListener('blur',()=>{if(state==='play'&&!openDialog)setPaused(true,'Your run paused while you were away.');});
  syncUI();
}

function reset() {
  resetMusic();
  paused=false;retryQueued=false;deathHit=null;tutorial=null;practice=false;
  currents=[];zeroZones=[];currentZone=null;patternQueue=[];patternName='';dryWalls=0;generated=0;worldChallengeStage=0;
  volcanoPlanStage=0;volcanoPhrase=0;pondPhrase=0;
  ghostCycle=-1;
  genSeed=(Math.random()*4294967296)>>>0;
  runStats={orbs:0,chain:0,bestChain:0,stageMisses:0};
  nextWarning = 0;
  if (ac && musicBus) { musicBus.gain.cancelScheduledValues(ac.currentTime); musicBus.gain.setTargetAtTime(0.55, ac.currentTime, 0.05); }
  player = { y: CY + HH0 - PS, vy: 0, g: 1, grounded: true, rot: 0, rotT: 0, sq: 0 };
  obs = []; orbs = []; parts = []; popups = []; rings = []; trail = [];
  score = 0; progress = 0; newBest = false; crushed = false; side = 1; lastPlannedMid = false;
  genEnd = 3; beatPos = 0; bpm = 115; step = 0;
  hh = HH0; push = 0; cTop = CY - hh; cBot = CY + hh;
  shake = 0; deadT = 0; flash = 0; buffer = 0; scorePop = 0; orbFlash = 0; banner = null; dust = [];
  orbFeedback = null;
  shownStage = 1; tr = null; stageOrbs = 0; stageT0 = t; warpScroll = 0; dropUntil = -1;
}

// Short authored phrases, shuffled with a dedicated random stream. Visual effects
// cannot change the obstacle sequence. Timing uses the slowest current-assisted flip.
const PATTERNS = [
  {name:'Switchback',steps:['flip','flip','hold','flip']},
  {name:'Breathing room',steps:['hold','detour','hold']},
  {name:'Orb weave',steps:['detour','flip','hold','flip']},
  {name:'Thread the gap',steps:['mid','hold','flip']}
];
function planNext() {
  const st=stageOf(progress), world=worldOf(st), k=diff(), bp=bpm/60;
  const react=(0.5-0.15*k)*bp, tf=SAFE_TFLIP*bp, clr=(PS+18)/PPB;
  const opening=st===1&&generated<6;
  if(!patternQueue.length) {
    let pattern;
    if(opening) pattern={name:'First steps',steps:['flip','hold','flip','detour','hold','flip']};
    else if(world==='volcano') {
      if(volcanoPlanStage!==st){volcanoPlanStage=st;volcanoPhrase=0;}
      const phrases=[
        {name:'First eruption',steps:['geyserIntro','hold','flip','detour']},
        {name:'Vent switchback',steps:['geyserPair','lava','hold']},
        {name:'Eruption gauntlet',steps:['geyserRun','flip','hold']},
        {name:'Caldera rush',steps:['geyserRun','lava','detour']}
      ];
      pattern=phrases[Math.min(volcanoPhrase,3)];volcanoPhrase++;
    }
    else if(world==='pond') {
      // Pond phrases alternate with the ordinary ones: cattails and willow vines are the pond's walls.
      // the phrase count runs through the whole run, so every pond phrase comes up (the intro only once)
      const phrases=[
        {name:'First hops',steps:['pads2','hold','detour']},
        {name:'Lily hop',steps:['pads','hold','flip']},
        {name:'Open water',steps:['lava','hold','detour']},
        {name:'Pad chain',steps:['pads','detour']},
        {name:'Leaf perches',steps:['perches','hold','detour']},
        {name:'Pads and perches',steps:['pads2','perches2']}
      ];
      pattern=pondPhrase===0?phrases[0]:pondPhrase%2?PATTERNS[Math.floor(genRandom()*PATTERNS.length)]:phrases[1+(pondPhrase/2-1)%5];pondPhrase++;
    }
    else if((world!=='neon'||st>WORLDS.length)&&(worldChallengeStage!==st||genRandom()<0.32)) {
      pattern=world==='neon'?{name:'Blink gates',steps:['blink','hold','blink','detour']}:{name:({cave:'Rockfall',sea:'Tidal passage',factory:'Piston gauntlet',sky:'Sunstone passage',jungle:'Dart gallery',space:'Zero-g field',candy:'Gobstopper barrage',volcano:'Lava run',nightmare:'Lights out'})[world],steps:({
        cave:['rockfall','rockfall','hold','rockfall','detour'],sea:['current','hold','flip','detour'],factory:['pistons','hold','flip','detour'],sky:['sun','sun2','hold','detour'],
        jungle:['dart','dart','hold','dart','detour'],space:['zerog','hold','detour'],candy:['gob','gob','gob','hold','detour'],volcano:['lava','hold','detour'],nightmare:['flip','detour','flip','hold','detour']})[world]};worldChallengeStage=st;
    }
    else pattern=PATTERNS[Math.floor(genRandom()*PATTERNS.length)];
    patternName=pattern.name;patternQueue=pattern.steps.slice();
  }
  let intent=patternQueue.shift();
  if(dryWalls>=3&&intent==='hold') intent='detour';
  if(intent==='geyserIntro'||intent==='geyserPair'||intent==='geyserRun') {
    const count=intent==='geyserIntro'?1:intent==='geyserPair'?2:volcanoPhrase>3?4:3;
    let surf=side,at=genEnd;
    for(let j=0;j<count;j++){
      // Nothing overlaps the crossing window. Later vents alternate but vary their hold length.
      const recovery=(SAFE_TFLIP+(intent==='geyserIntro'?.5:.26))*GEYSER_BP;
      const b=Math.ceil((at+clr+recovery)*2)/2,wb=intent==='geyserIntro'?.65:.7+Math.floor(genRandom()*3)*.15;
      const erupt=b-.45,end=b+wb+GEYSER_TAIL;
      obs.push({type:'wall',geyser:true,floor:surf===1,b,wb,erupt,end,warnAt:erupt-GEYSER_WARN,frac:.68,passed:false,seed:genRandom()*1000,phrase:patternName});
      orbs.push({b:b+wb*.5,pos:-surf,got:false});
      at=end+GEYSER_FALL;side=-surf;surf=-surf;
    }
    genEnd=at;dryWalls=0;freshSide=false;lastPlannedMid=false;generated++;return;
  }
  if(intent==='pads'||intent==='pads2'||intent==='perches'||intent==='perches2') {
    // Lily pads on the floor (with reeds on the branch above each) or, mirrored, leaf perches on the branch (with
    // a puddle in the bank below each). Between them is open water (or a reed tangle on the branch), so you ride
    // the other side over it. Each pad: drop on (the hop may start over the hazard) and land before the blocker,
    // stay until it passes, then leave before the pad goes. Old pads (after the first few phrases) go much sooner.
    // A pad is longer than its sinking time, so it always goes before it ends. A fly waits over each gap.
    const up=intent.startsWith('perches'),S=up?-1:1,count=intent.endsWith('2')?2:3,reedAt=Math.ceil((tf+0.5)*4)/4;
    const oldOK=st>1||pondPhrase>3;let x=Math.ceil((genEnd+clr+tf+react)*2)/2;
    const hazard=(b,wb,surf)=>obs.push({type:'wall',lava:true,floor:surf===1,water:surf===1,reeds:surf!==1,b,wb,frac:0,passed:false,st,seed:genRandom()*1000,phrase:patternName});
    for(let k=0;k<count;k++){
      const old=oldOK&&k>0&&genRandom()<0.4,sinkB=reedAt+REED_LEN+(old?OLD_SPARE:PAD_SPARE);
      const gap=Math.round((0.75+genRandom()*0.5)*4)/4,len=sinkB+Math.round((0.5+genRandom()*0.5)*4)/4;
      hazard(x,gap,S);orbs.push({b:x+gap/2,pos:-S,got:false});x+=gap;
      obs.push({type:'wall',pad:true,old,sinkB,floor:S===1,b:x,wb:len,frac:0,passed:false,st,seed:genRandom()*1000,phrase:patternName});
      hazard(x+reedAt,REED_LEN,-S);
      x+=len;
    }
    hazard(x,0.75,S);
    genEnd=x+0.75;side=-S;dryWalls=0;lastPlannedMid=false;freshSide=false;generated++;return;
  }
  if(intent==='lava') {
    // Three lava pools in a row, alternating floor and ceiling. You ride the far side and may fly over lava;
    // between pools you flip so you land past one pool and leave before the next begins. That window is the
    // gap plus your flight time, so a 0.5+ beat gap stays fair at top speed.
    let S=genRandom()<0.5?-1:1,x=Math.ceil((genEnd+clr+tf+react)*2)/2,surf=S;
    for(let k=0;k<3;k++){
      const len=Math.round((2+genRandom()*1.5)*2)/2;surf=k%2?-S:S;
      obs.push({type:'wall',lava:true,floor:surf===1,water:world==='pond'&&surf===1,reeds:world==='pond'&&surf!==1,b:x,wb:len,frac:0,passed:false,seed:genRandom()*1000,phrase:patternName});
      x+=len;
      if(k<2){const gap=0.5+Math.round(genRandom()*2)*0.25;orbs.push({b:x+gap/2,pos:0,got:false});x+=gap;}   // an orb where you cross
    }
    genEnd=x;side=-surf;dryWalls=0;lastPlannedMid=false;generated++;return;
  }
  if(intent==='gob') {
    const S=genRandom()<0.5?-1:1, meet=Math.ceil((genEnd+clr+tf+react)*2)/2;
    obs.push({type:'mid',motion:'bounce',kind:'bounce',side:S,meet,b:meet,wb:0.25,hf:0,off:0,passed:false,seed:genRandom()*1000,phrase:patternName});
    orbs.push({b:meet,pos:-S,got:false});   // a reward on the safe side
    genEnd=meet+0.3;side=-S;dryWalls=0;lastPlannedMid=true;generated++;return;
  }
  if(intent==='zerog') {
    // Gates are spaced so a full drift from one gap spot to another (0.6 of the corridor) fits between them.
    const I0=2*HH0, span=(0.6*I0/ZERO_DRIFT+0.6)*bp, zb=Math.ceil((genEnd+clr+tf+react)*2)/2;
    let at=zb+clr+(0.5*I0/ZERO_DRIFT+0.55)*bp, prev=-1;
    for(let k=0;k<3;k++){
      let spot;do spot=Math.floor(genRandom()*3);while(spot===prev);prev=spot;
      const gb=Math.ceil(at*2)/2;
      for(const fl of [true,false])obs.push({type:'wall',gate:true,gc:GATE_SPOTS[spot],floor:fl,b:gb,wb:0.3,frac:0,passed:false,seed:genRandom()*1000,phrase:patternName});
      orbs.push({b:gb+0.15,pos:0,fy:GATE_SPOTS[spot],got:false});   // an orb in each gap
      at=gb+0.3+span;
    }
    const ze=at-span+0.3+0.6;zeroZones.push({b:zb,e:ze});
    genEnd=ze;dryWalls=0;freshSide=true;lastPlannedMid=false;generated++;return;   // gravity returns: you may land on either side
  }
  if(intent==='dart') {
    // The lock-on starts only once you are clear of the previous obstacle, and nothing else is near until it passes.
    const sb=Math.ceil((genEnd+clr+(DART_LEAD+0.15)*bp)*2)/2;
    obs.push({type:'dart',dart:true,sb,b:sb,wb:DART_W/PPB,passed:false,seed:genRandom()*1000,phrase:patternName});
    for(const pos of [-1,1])orbs.push({b:sb+0.25,pos,got:false});   // one waits on whichever side you dodged to
    genEnd=sb+0.3;dryWalls=0;lastPlannedMid=false;freshSide=true;generated++;return;   // you may end on either side
  }
  if(intent==='sun'||intent==='sun2') {
    // Ride the side the weight hangs from. The second of a pair hangs from the other side, so you flip between
    // them while both swing; 3 beats apart leaves a safe window of 1.5+ beats even at top speed.
    const anchor=intent==='sun2'?-sunAnchor:genRandom()<0.5?-1:1;sunAnchor=anchor;
    const pivot=Math.ceil((genEnd+Math.max(3,clr+2*tf+react))*2)/2;
    obs.push({type:'mid',motion:'sun',kind:'sunswing',anchorTop:anchor===-1,pivot,b:pivot-0.2,wb:0.4,hf:0,off:0,passed:false,seed:genRandom()*1000,phrase:patternName});
    orbs.push({b:pivot,pos:anchor,got:false});   // a reward under the pivot, on the safe side
    genEnd=pivot+1.5;side=anchor;dryWalls=0;lastPlannedMid=true;generated++;return;   // the sweep needs room before the next obstacle
  }
  if(intent==='pistons') {
    // The gauntlet starts one beat after a ceiling slam, so the first slam inside is the floor's (cycle beat 2).
    // You can see the pistons pumping long before you reach them, so entry only needs a flip's worth of room.
    let zb=Math.ceil(genEnd+clr+tf+react);while(((zb%PRESS_CYCLE)+PRESS_CYCLE)%PRESS_CYCLE!==1)zb++;
    for(const fl of [true,false]) obs.push({type:'wall',press:true,floor:fl,pressAt:fl?PRESS_HALF:0,b:zb,wb:PRESS_LEN,frac:0.5,passed:false,seed:genRandom()*1000,phrase:patternName});
    for(const [db,pos] of [[2.25,-1],[5.25,1],[8.25,-1]])orbs.push({b:zb+db,pos,got:false});   // one on the quiet side of each slam
    genEnd=zb+PRESS_LEN;side=-1;dryWalls=0;freshSide=false;lastPlannedMid=false;generated++;return;   // the last slam (floor) leaves you on the ceiling
  }
  if(intent==='current') {
    // A current starts where the last obstacle ends and covers the next two walls, each needing a flip:
    // one flip goes with the flow, the next against it.
    currentZone={b:genEnd,wb:0,dir:genRandom()<0.5?-1:1};currents.push(currentZone);
    patternQueue.unshift('curflip','curflip');generated++;return;
  }
  let o,gap,orb=null;
  if(intent==='mid') {
    o={type:'mid',wb:0.28+genRandom()*0.12,hf:0.12+genRandom()*0.025,off:0};
    gap=clr+react+tf+0.4*bp;
  } else {
    const safe=intent==='blink'||intent==='rockfall'?(genRandom()<0.5?-1:1):intent==='flip'||intent==='curflip'?-side:side;
    o={type:'wall',wb:0.25+genRandom()*(opening?0.12:0.35),frac:(opening?0.32:0.34)+genRandom()*(opening?0.12:0.32),floor:safe===-1,safe};
    if(intent==='rockfall'&&genRandom()<0.4) {
      gap=clr+tf+react;   // a solid rock: an ordinary wall that stays put, mixed in so each rock must be read
    } else if(intent==='rockfall') {
      // Loose rock: hangs from the surface you must ride, then drops late and lands on the far one.
      // You can read it the moment it appears, so the late drop leaves no room to react to the fall itself.
      o.rock=true;o.final=o.floor;o.floor=!o.final;o.fallB=0.3*bp;
      o.frac=0.36+genRandom()*0.16;gap=clr+tf+react;
    } else if(intent==='blink') {
      // Blink wall: swaps surfaces on every beat, then locks on a beat with just enough room to react and flip.
      o.blink=true;o.final=o.floor;o.lead=clr+tf+react+0.2*bp;gap=clr+o.lead;
    } else if(intent==='curflip') {
      const against=currentZone&&currentZone.dir!==safe;   // the flow pushes away from the surface you are heading for
      gap=clr+(against?AGAINST_TFLIP*bp+0.04*bp:tf)+react;
    } else if(intent==='flip') {
      gap=clr+tf+react;
      // never right after a floating hazard: it would block the flip the switch demands
      if(!opening&&st>=3&&generated%7===5&&!lastPlannedMid) {
        o.sw=true;gap+=tf+0.4*bp;
      }
      if(genRandom()<0.35) {
        const distance=Math.max(1,hh-PS/2), midTime=(-FLIP_V+Math.sqrt(FLIP_V*FLIP_V+2*G*distance))/G;
        orb={pos:0,rel:clr+midTime*bp+0.12*bp}; gap+=0.12*bp;
      }
    } else if(intent==='detour') {
      gap=clr+2*tf+react+0.5*bp;
      orb={pos:-side,rel:clr+tf+0.15*bp};
    } else gap=(0.15+genRandom()*0.3)*bp;
    if(freshSide){gap=Math.max(gap,clr+tf+react);freshSide=false;} // whichever side you warped in on, there is time to get across
    side=safe;dryWalls++;
  }
  o.b=Math.ceil((genEnd+gap)*2)/2;o.passed=false;o.seed=genRandom()*1000;o.phrase=patternName;
  if(o.rock) o.dropBeat=o.b-clr-o.fallB-0.25*bp;
  if(o.blink) {   // lock on a whole beat, only once you are clear of the previous obstacle
    o.lockBeat=Math.floor(o.b-o.lead);
    if(o.lockBeat<genEnd+clr){o.lockBeat=Math.ceil(genEnd+clr);o.b=Math.ceil((o.lockBeat+o.lead)*2)/2;}
  }
  if(o.sw) {o.swBeat=o.b-(clr+tf+react+0.2*bp);o.floor=!o.floor;o.done=false;}
  if(intent==='curflip'&&currentZone){currentZone.wb=o.b+o.wb+0.25-currentZone.b;if(patternQueue[0]!=='curflip')currentZone=null;}
  if(orb)orbs.push({b:genEnd+orb.rel,pos:orb.pos,got:false});
  // A surface orb after at most two walls supplies a reachable recovery route.
  if(orb) dryWalls=0;
  if(o.type==='wall'&&dryWalls>=6) {orbs.push({b:o.b+o.wb*0.5,pos:side,got:false,safe:true});dryWalls=0;}
  obs.push(o);genEnd=o.b+o.wb;generated++;lastPlannedMid=o.type==='mid';
}

const sx = b => PX + PS / 2 + (b - beatPos) * PPB;
function rect(o) {
  const x = sx(o.b), w = o.wb * PPB, I = cBot - cTop;
  if (o.type === 'wall') {
    if(o.geyser){const h=geyserHeight()*geyserExt(o);return {x,w,y:o.floor?cBot-h:cTop,h,off:h<0.01};}
    const h = Math.max(0, Math.min(o.frac * I, I - PS - 14));
    if (o.pad) {   // safe until the frog lands; then the part from the sinking point on is open water
      const y = o.floor ? cBot - 12 : cTop;
      if (o.sinkAt === undefined) return { x, w, y, h: 12, off: true };
      const x0 = sx(Math.max(o.b, o.sinkAt)), x1 = sx(o.b + o.wb); return { x: x0, w: Math.max(0, x1 - x0), y, h: 12, off: x1 <= x0 };
    }
    if (o.lava) { const lh = 12; return { x, w, y: o.floor ? cBot - lh : cTop, h: lh }; }
    if (o.gate) { const g = gateGap(), hh2 = Math.max(0, o.floor ? (1 - o.gc) * I - g / 2 : o.gc * I - g / 2); return { x, w, y: o.floor ? cBot - hh2 : cTop, h: hh2 }; }
    if (o.press) { const ph = pressExt(o, beatPos) * h; return { x, w, y: o.floor ? cBot - ph : cTop, h: ph }; }
    if (o.rock && !o.landed) {   // hanging, then falling to the far surface
      const k = Math.max(0, Math.min(1, (beatPos - o.dropBeat) / o.fallB)), y0 = o.final ? cTop : cBot - h, y1 = o.final ? cBot - h : cTop;
      return { x, w, y: y0 + (y1 - y0) * k * k, h };
    }
    return { x, w, y: o.floor ? cBot - h : cTop, h };
  }
  if (o.dart) {
    if (o.fireBeat === undefined) return { x: sx(o.sb), w: 0, y: 0, h: 0, off: true };
    const db = o.sb - (beatPos - o.fireBeat) * DART_SPEED, ly = o.aim === 1 ? cBot - PS / 2 : cTop + PS / 2;
    return { x: sx(db) - DART_W / 2, w: DART_W, y: ly - 4, h: 8 };
  }
  if (o.motion === 'bounce') { const R = gobR(), q = gobPos(o, beatPos); return { x: sx(q.xb) - R, w: 2 * R, y: q.y - R, h: 2 * R }; }
  if (o.motion === 'sun') {
    const R = sunR(), L = I - R - 2, th = sunAngle(o), cx = sx(o.pivot) + L * Math.sin(th), cy = o.anchorTop ? cTop + L * Math.cos(th) : cBot - L * Math.cos(th);
    return { x: cx - R, w: 2 * R, y: cy - R, h: 2 * R };
  }
  const half = Math.min(o.hf * I, I / 2 - PS - 8);
  if (half < 6) return { x, w, y: 0, h: 0, off: true };
  let cy = CY + o.off * I;
  const margin=PS+26+half, low=cTop+margin, high=cBot-margin;
  cy = Math.max(cTop + PS + 8 + half, Math.min(cBot - PS - 8 - half, cy));
  return { x, w, y: cy - half, h: half * 2 };
}
const orbY = o => o.fy !== undefined ? cTop + o.fy * (cBot - cTop) : o.pos === -1 ? cTop + PS / 2 : o.pos === 1 ? cBot - PS / 2 : CY;

// ---------- Audio ----------
let ac = null, master, musicBus, musicOutput, sfxBus, noiseBuf, echoIn, echoDelay, mfilt;
let nextWarning = 0;
let musicWorld = null, musicStartStep = 0, themeBus = null;
// Fade long notes on world changes and retries; keep sound effects on the master bus.
function resetMusic(tm = ac ? ac.currentTime : 0) {
  if (themeBus) {
    const old = themeBus; old.gain.cancelScheduledValues(tm);
    old.gain.setTargetAtTime(0.0001, tm, 0.06);
    setTimeout(() => old.disconnect(), 7000);
  }
  themeBus = null; musicWorld = null;
  if (echoIn && ac) echoIn.gain.setTargetAtTime(0, tm, 0.06);
}
function beginTheme(world, s, tm) {
  resetMusic(tm); musicWorld = world; musicStartStep = s;
  themeBus = ac.createGain(); themeBus.gain.setValueAtTime(0.0001, tm);
  themeBus.gain.exponentialRampToValueAtTime(SONGS[world].level, tm + 0.2); themeBus.connect(musicBus);
}
function mixWorld(world) {
  if (!ac || !echoIn) return;
  echoIn.gain.setTargetAtTime(AUD[world].echo, ac.currentTime, 0.4);
  echoDelay.delayTime.setTargetAtTime(AUD[world].delay * 60 / bpm, ac.currentTime, 0.5);
  mfilt.frequency.setTargetAtTime(AUD[world].cut, ac.currentTime, 0.4);
}
function audio() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor();
      comp.connect(ac.destination);
      master = ac.createGain(); master.gain.value = muted || paused ? 0.0001 : 0.8; master.connect(comp);
      sfxBus = ac.createGain(); sfxBus.gain.value = 0.85 * settings.effects; sfxBus.connect(master);
      musicOutput=ac.createGain();musicOutput.gain.value=settings.music;musicOutput.connect(master);
      musicBus = ac.createGain(); musicBus.gain.value = 0.55;
      mfilt = ac.createBiquadFilter(); mfilt.type = 'lowpass'; mfilt.frequency.value = 18000;
      musicBus.connect(mfilt); mfilt.connect(musicOutput);
      // echo send, opened up while in the cave
      echoIn = ac.createGain(); echoIn.gain.value = 0;
      echoDelay = ac.createDelay(2); echoDelay.delayTime.value = 0.4;
      const efb = ac.createGain(); efb.gain.value = 0.45;
      const elp = lp(1500);
      mfilt.connect(echoIn); echoIn.connect(echoDelay); echoDelay.connect(elp);
      elp.connect(efb); efb.connect(echoDelay); elp.connect(musicOutput);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  if (ac && ac.state === 'suspended') ac.resume();
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function env(g, tm, vol, dur, attack = 0.003) {
  g.gain.setValueAtTime(0.0001, tm);
  g.gain.exponentialRampToValueAtTime(vol, tm + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, tm + dur);
}
function osc(type, f1, f2, tm, dur, vol, dest, filt, attack = 0.003) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f1, tm);
  if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, tm + dur);
  env(g, tm, vol, dur, attack);
  if (filt) { o.connect(filt); filt.connect(g); } else o.connect(g);
  g.connect(dest);
  o.start(tm); o.stop(tm + dur + 0.03);
  o.onended = () => { o.disconnect(); g.disconnect(); if (filt) filt.disconnect(); };
}
function lp(freq, q = 1) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q; return f; }
function noise(tm, dur, vol, type, freq, dest = musicBus) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  env(g, tm, vol, dur, 0.001);
  s.connect(f).connect(g).connect(dest);
  s.start(tm); s.stop(tm + dur + 0.02);
  s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); };
}
const play = () => ac && !muted && !paused;
const now = () => ac.currentTime;

// Original looping compositions. All share the gameplay clock, but each
// world has a different melody, harmony, instrumentation, and rhythmic meter.
const SONGS = {
  neon: {
    title: 'Electric Run', meter: 16, tonic: 69, level: 1,
    roots: [45,41,48,43,45,41,38,40],
    chords: [[57,60,64],[57,60,65],[55,60,64],[55,59,62],[57,60,64],[57,60,65],[57,62,65],[56,59,64]],
    melodies: [[0,7,12,10,7,3,7,10],[12,10,7,3,5,3,0,-2],[0,3,7,12,14,12,10,7],[3,7,10,7,5,2,-1,-1]]
  },
  cave: {
    title: 'Prismatic Echoes', meter: 16, tonic: 74, level: 1.05,
    roots: [38,34,41,36,38,43,34,33],
    chords: [[62,65,69],[62,65,70],[60,65,69],[60,64,67],[62,65,69],[62,67,70],[62,65,70],[61,64,69]],
    melodies: [[0,7,10,12,7,3],[5,10,12,15,12,10],[0,3,7,10,5,3],[7,5,3,2,-1,2]]
  },
  sea: {
    title: 'Below the Blue', meter: 32, tonic: 72, level: 1.2,
    roots: [36,33,41,43,40,41,38,43],
    chords: [[60,64,67,71],[60,64,67,69],[60,64,65,69],[60,62,67,69],[59,62,64,67],[60,64,65,69],[60,62,65,69],[59,62,67,69]],
    melodies: [[0,7,11,14],[12,7,4,2],[4,11,7,12],[9,7,2,-1]]
  },
  factory: {
    title: 'Assembly Line', meter: 16, tonic: 76, level: 1.1,
    roots: [40,36,43,38,40,45,36,35],
    chords: [[55,59,64],[55,60,64],[55,59,62],[57,62,66],[55,59,64],[57,60,64],[55,60,64],[54,59,63]],
    melodies: [[0,7,12,10,7,3],[7,10,12,15,12,10],[12,7,3,7,10,7],[7,5,3,2,-1,2]]
  },
sky:{title:'Above the Clouds',meter:16,tonic:74,level:1.18,
   roots:[50,45,47,43,40,45,43,45],
   chords:[[62,66,69],[61,64,69],[62,66,71],[59,62,67],[59,64,67],[61,64,69],[59,62,67],[61,64,69]],
   melodies:[[0,4,7,12,9,7],[7,9,12,14,12,9],[4,7,9,7,4,2],[7,4,2,4,2,0]]},
  jungle:{title:'Canopy Rhythm',meter:16,tonic:69,level:1.12,
   roots:[45,43,38,45,41,43,40,45],
   chords:[[57,60,64],[55,59,62],[57,62,65],[57,60,64],[57,60,65],[55,59,62],[56,59,64],[57,60,64]],
   melodies:[[0,3,7,10,7,5],[3,5,7,12,10,7],[0,7,10,12,7,3],[7,5,3,2,-1,0]]},
  space:{title:'Orbital Drift',meter:32,tonic:73,level:1.22,
   roots:[37,33,40,35,37,42,33,35],
   chords:[[61,64,68,71],[61,64,68,69],[59,64,68,71],[59,63,66,71],[61,64,68,71],[61,66,69,73],[61,64,68,69],[59,63,66,71]],
   melodies:[[0,7,10,12],[3,10,14,12],[7,12,15,14],[10,7,3,2]]},
  candy:{title:'Sugar Sprint',meter:16,tonic:77,level:1.06,
   roots:[41,46,43,48,41,38,46,48],
   chords:[[57,60,65],[58,62,65],[58,62,67],[60,64,67],[57,60,65],[57,62,65],[58,62,65],[60,64,67]],
   melodies:[[0,4,7,9,12,7,4,2],[4,7,9,12,14,12,9,7],[12,9,7,4,7,9,7,4],[7,4,2,0,2,4,2,0]]},
  volcano:{title:'Magma Run',meter:16,tonic:64,level:1.1,
   roots:[40,41,40,43,40,41,38,40],
   chords:[[52,55,59],[53,57,60],[52,55,59],[55,58,62],[52,55,59],[53,57,60],[50,53,57],[52,56,59]],
   melodies:[[0,1,4,7,5,4],[7,8,7,4,1,0],[0,4,7,12,11,7],[8,7,5,4,1,0]]},
  nightmare:{title:'Lights Out',meter:32,tonic:74,level:1.15,
   roots:[38,38,34,37,38,41,34,33],
   chords:[[50,53,57],[50,53,56],[46,50,53],[49,52,56],[50,53,57],[53,56,60],[46,50,53],[45,49,52]],
   melodies:[[0,3,7,6],[3,8,7,1],[0,-1,3,2],[7,6,3,-1]]},
  pond:{title:'Lily Hop',meter:16,tonic:77,level:1.1,
   roots:[41,46,36,41,38,46,36,36],
   chords:[[65,69,72],[65,70,74],[64,67,72],[65,69,72],[62,65,69],[62,65,70],[64,67,70],[64,67,72]],
   melodies:[[0,4,7,9,7,4],[5,4,2,0,2,4],[7,9,12,9,7,4],[2,4,5,4,2,-1]]},
};
function musicNote(type, note, tm, dur, vol, cutoff = 0, attack = 0.003) {
  const f = mtof(note);
  osc(type, f, f, tm, dur, vol, themeBus, cutoff ? lp(cutoff, 0.7) : null, attack);
}
function crystalTone(note, tm, dur, vol) {
  const f = mtof(note);
  osc('sine', f, f, tm, dur, vol, themeBus);
  osc('sine', f * 2.01, f * 2.01, tm, dur * 0.5, vol * 0.3, themeBus);
  osc('sine', f * 3.98, f * 3.98, tm, dur * 0.23, vol * 0.1, themeBus);
}
function playStep(s, tm, six) {
  const wd = worldNow();
  const drop = (tr && !tr.swapped) || s < dropUntil;
  if (drop) {
    if (musicWorld !== null) resetMusic(tm);
    if (s % 4 === 0) osc('sine', 100, 38, tm, 0.25, 0.22, musicBus);
    return;
  }
  if (musicWorld !== wd) beginTheme(wd, s, tm);
  const song = SONGS[wd], local = s - musicStartStep, bar = Math.floor(local / song.meter) % 8;
  const i = local % song.meter, root = song.roots[bar], chord = song.chords[bar];
  const melody = song.melodies[Math.floor(bar / 2)];
  if (wd === 'neon') {
    if (i % 4 === 0) osc('sine', 145, 43, tm, 0.24, 0.56, themeBus);
    if (i === 4 || i === 12) noise(tm, 0.12, 0.16, 'bandpass', 1900, themeBus);
    if (i % 2 === 1) noise(tm, 0.035, 0.055, 'highpass', 7200, themeBus);
    if (i % 2 === 0) {
      musicNote('sawtooth', root + (i % 4 === 2 ? 12 : 0), tm, six * 1.5, 0.12, 650);
      musicNote('square', song.tonic + melody[i / 2], tm, six * 1.45, 0.038, 2800);
    } else musicNote('triangle', chord[[0,1,2,1][Math.floor(i / 2) % 4]] + 12, tm, six * 0.8, 0.035);
    if (i === 0) for (const note of chord) musicNote('triangle', note, tm, six * 14.8, 0.022, 1600, 0.12);
  } else if (wd === 'cave') {
    if (i === 0 || i === 8) osc('sine', 90, 32, tm, 0.38, 0.36, themeBus);
    if (i === 6 || i === 14) { noise(tm, 0.045, 0.075, 'bandpass', 2300, themeBus); musicNote('triangle', 81, tm, 0.07, 0.025); }
    const n = [0,3,6,10,12,14].indexOf(i);
    if (n >= 0) crystalTone(song.tonic + melody[n], tm, six * 7, 0.085);
    if (i === 0 || i === 10) musicNote('sine', root, tm, six * 5, 0.17);
    if (i === 0) for (const note of chord) musicNote('sine', note - 12, tm, six * 14, 0.037, 0, 0.18);
    if (bar % 2 === 1 && i === 15) crystalTone(chord[2] + 12, tm, six * 5, 0.035);
  } else if (wd === 'sea') {
    if (i === 0 || i === 16) osc('sine', 65, 33, tm, 0.42, 0.28, themeBus);
    if (i === 8 || i === 24) noise(tm, 0.22, 0.055, 'lowpass', 1500, themeBus);
    if (i % 8 === 6) noise(tm, 0.08, 0.022, 'highpass', 4200, themeBus);
    if (i === 0) {
      musicNote('sine', root, tm, six * 28, 0.13, 0, 0.2);
      for (const note of chord) {
        musicNote('sine', note, tm, six * 31, 0.036, 0, 0.35);
        musicNote('triangle', note - 12, tm, six * 30, 0.013, 1200, 0.3);
      }
      if (bar % 2 === 0) osc('sine', 1174, 1168, tm, 1.2, 0.018, themeBus, null, 0.03);
    }
    const n = [0,10,20,28].indexOf(i);
    if (n >= 0) {
      musicNote('sine', song.tonic + melody[n], tm, six * 9, 0.083, 0, 0.08);
      musicNote('triangle', song.tonic + melody[n], tm, six * 7, 0.018, 1800, 0.08);
    }
  } else if(wd==='factory'){
    // A four-beat industrial groove: pulsing bass, plucked lead, and metal ticks.
    if(i===0||i===8)osc('sine',125,39,tm,.25,.4,themeBus);
    if(i===4||i===12){noise(tm,.1,.11,'bandpass',1800,themeBus);musicNote('triangle',55,tm,.065,.055,1600);}
    if(i%2===1)noise(tm,.025,.035,'highpass',6800,themeBus);
    if(i%2===0)musicNote('sawtooth',root+(i===6||i===14?12:0),tm,six*1.35,.095,720);
    if(i===2||i===10){osc('sine',360,350,tm,.065,.04,themeBus);osc('sine',985,970,tm,.035,.018,themeBus);}
    const n=[0,3,6,8,11,14].indexOf(i);
    if(n>=0){
      const note=song.tonic+melody[n];musicNote('triangle',note,tm,six*2.2,.068,3400);
      musicNote('sine',note+12,tm,six*.8,.018);
    }
    if(i===0)for(const note of chord)musicNote('triangle',note,tm,six*12,.02,1600,.06);
    if(bar%2===1&&i===15)musicNote('sine',chord[2]+12,tm,six*1.6,.026);
  } else { playExtraSong(wd,song,i,bar,root,chord,melody,tm,six); }
}


// Lily Pond: a croaky bass (a buzzy note that dips like a ribbit) and a woody marimba pluck.
function croak(note,tm,dur,vol){
 const f=mtof(note),filter=lp(900,4);
 filter.frequency.setValueAtTime(1300,tm);filter.frequency.exponentialRampToValueAtTime(260,tm+dur);
 osc('square',f*1.06,f,tm,dur,vol,themeBus,filter,.004);
 osc('sine',f,f*.97,tm,dur*.9,vol*.9,themeBus,null,.004);
}
function marimba(note,tm,dur,vol){
 const f=mtof(note);
 osc('sine',f,f,tm,dur,vol,themeBus,null,.002);
 osc('sine',f*3.93,f*3.93,tm,dur*.18,vol*.3,themeBus,null,.001);
}
function magmaPluck(note,tm,dur,vol){
 const f=mtof(note),filter=lp(1800,.8);
 filter.frequency.setValueAtTime(2400,tm);filter.frequency.exponentialRampToValueAtTime(420,tm+dur);
 osc('sawtooth',f,f,tm,dur,vol,themeBus,filter,.006);
 osc('triangle',f*.998,f*.998,tm,dur*.8,vol*.38,themeBus,null,.008);
}
function ghostBell(note,tm,dur,vol){
 const f=mtof(note);
 osc('sine',f,f,tm,dur,vol,themeBus,null,.012);
 osc('sine',f*2.003,f*2.001,tm,dur*.55,vol*.22,themeBus,null,.008);
 osc('sine',f*4.07,f*4.06,tm,dur*.2,vol*.055,themeBus,null,.004);
}
function playExtraSong(world,song,i,bar,root,chord,melody,tm,six){
 if(world==='sky'){
  if(i===0||i===8)musicNote('sine',root,tm,six*5,.12,0,.03);
  if(i===4||i===12)noise(tm,.07,.04,'highpass',4000,themeBus);
  const n=[0,3,6,8,11,14].indexOf(i);
  if(n>=0){musicNote('triangle',song.tonic+melody[n],tm,six*3.5,.06,2600,.012);musicNote('sine',song.tonic+melody[n]+12,tm,six*2,.017,0,.02);}
  if(i===0)for(const note of chord)musicNote('sine',note,tm,six*14,.024,0,.18);
 }else if(world==='jungle'){
  if(i===0||i===6||i===10)osc('sine',i===0?110:170,50,tm,.16,.2,themeBus);
  if(i===4||i===12)noise(tm,.06,.08,'bandpass',1200,themeBus);
  if(i%2===1)noise(tm,.025,.035,'highpass',4500,themeBus);
  if(i===0||i===8)musicNote('triangle',root,tm,six*3.5,.09,950);
  const n=[0,3,5,8,11,14].indexOf(i);
  if(n>=0){const f=mtof(song.tonic+melody[n]);osc('sine',f,f,tm,six*4,.095,themeBus);osc('sine',f*3.96,f*3.96,tm,six*.8,.012,themeBus);}
  if(i===0)for(const note of chord)musicNote('sine',note-12,tm,six*12,.026,0,.13);
 }else if(world==='space'){
  if(i%16===0)osc('sine',80,29,tm,.4,.3,themeBus);
  if(i%16===8){noise(tm,.13,.065,'bandpass',1800,themeBus);musicNote('triangle',54,tm,.08,.04,1500);}
  if(i%4===3)noise(tm,.025,.032,'highpass',6500,themeBus);
  if(i%4===0)musicNote('sawtooth',root+(i%8===4?12:0),tm,six*2,.068,620);
  if(i===0)for(const note of chord){musicNote('sine',note,tm,six*30,.026,0,.35);musicNote('triangle',note-12,tm,six*29,.009,1100,.3);}
  const n=[0,10,20,28].indexOf(i);if(n>=0){musicNote('sine',song.tonic+melody[n],tm,six*8,.072,0,.04);musicNote('triangle',song.tonic+melody[n]+12,tm,six*3,.012,2800,.015);}

 }else if(world==='volcano'){
  // Syncopated low toms, a galloping bass, and an answering ember melody.
  if(i===0||i===6||i===10){osc('sine',i===0?108:83,37,tm,.24,.32,themeBus);noise(tm,.045,.025,'lowpass',1100,themeBus);}
  if(i===4||i===12){noise(tm,.105,.09,'bandpass',1100,themeBus);osc('triangle',170,82,tm,.13,.055,themeBus,lp(1100));}
  if(i%2===1)noise(tm,.028,.021,'highpass',5800,themeBus);
  if([0,3,6,8,11,14].includes(i))magmaPluck(root+(i===6||i===14?12:0),tm,six*(i===3||i===11?1.2:1.8),.073);
  const n=[0,3,6,8,11,14].indexOf(i);
  if(n>=0){const note=song.tonic+melody[n];magmaPluck(note,tm,six*2.5,.039);musicNote('sine',note+12,tm,six*1.2,.012,0,.007);}
  if(i===0)for(const note of chord)musicNote('triangle',note,tm,six*13,.016,1100,.1);
  if(bar%2===1&&i===15){osc('sine',210,96,tm,six*1.2,.065,themeBus);noise(tm,.045,.025,'bandpass',1800,themeBus);}
  if(bar>=4&&(i===2||i===10))musicNote('triangle',chord[1]+12,tm,six*2,.022,1800,.012);
 }else if(world==='nightmare'){
  // Glass-and-felt music box, a bowed low pad, and quiet gusts between phrases.
  if(i===0||i===3){osc('sine',i===0?76:62,34,tm,.22,i===0?.23:.13,themeBus);musicNote('triangle',root+12,tm,.13,.012,550,.008);}
  if(i===12||i===28)noise(tm,six*4,.022,'bandpass',i===12?620:940,themeBus);
  if(i===0){
   musicNote('sine',root,tm,six*29,.085,0,.35);
   for(const note of chord){musicNote('triangle',note,tm,six*30,.013,950,.45);musicNote('sine',note+.06,tm,six*29,.005,0,.5);}
  }
  const n=[0,8,16,24].indexOf(i);
  if(n>=0){const note=song.tonic+melody[n];ghostBell(note,tm,six*9,.062);if(n===1||n===3)ghostBell(note-12,tm+six*2,six*7,.021);}
  if(bar%2===1&&i===30)ghostBell(chord[1]+12,tm,six*5,.023);
  if(bar>=4&&i===20)musicNote('sine',chord[2]+12,tm,six*8,.012,0,.12);
 }else if(world==='pond'){
  // Light and bouncy: a woodblock skip, a hopping croak bass, marimba tune, and a shaker.
  if(i===0||i===8)osc('sine',120,48,tm,.16,.22,themeBus);
  if(i===4||i===12){noise(tm,.05,.06,'bandpass',2600,themeBus);osc('sine',1250,1150,tm,.035,.03,themeBus);}
  if(i===7||i===15)osc('sine',900,860,tm,.03,.025,themeBus);
  if(i%2===1)noise(tm,.03,.022,'highpass',6500,themeBus);
  if([0,3,6,8,11,14].includes(i))croak(root+(i===6||i===14?7:i===11?12:0),tm,six*(i===3||i===11?1:1.6),.085);
  const n=[0,2,5,8,10,13].indexOf(i);
  if(n>=0){const note=song.tonic+melody[n];marimba(note,tm,six*2.4,.07);if(bar>=4)marimba(note+12,tm+six*.5,six*1.4,.018);}
  if(i===0)for(const note of chord)musicNote('triangle',note,tm,six*12,.016,1800,.05);
  if(bar%2===1&&i===15)marimba(chord[2]+12,tm,six*1.5,.03);
 }else{
  if(i%4===0)osc('sine',125,45,tm,.18,.28,themeBus);
  if(i===4||i===12)noise(tm,.07,.07,'bandpass',2200,themeBus);
  if(i%2===1)noise(tm,.025,.024,'highpass',7000,themeBus);
  if(i%4===0||i%4===2)musicNote('triangle',root+(i%4===2?12:0),tm,six*1.5,.11,1100);
  if(i%2===0){const note=song.tonic+melody[i/2];musicNote('triangle',note,tm,six*1.8,.057,3600);musicNote('sine',note+12,tm,six*.7,.019);}
  if(i===0)for(const note of chord)musicNote('sine',note,tm,six*10,.018,0,.06);
 }
}
function extraFlipSound(world,up){
 const n=now();

 if(world==='volcano'){
  effectSweep(up?480:1450,up?1600:420,n,.13,.042,'bandpass');effectTone('triangle',up?190:420,up?470:170,n,.1,.065,1700);noise(n,.035,.022,'highpass',3600,sfxBus);return;
 }
 if(world==='nightmare'){
  effectSweep(up?420:1000,up?1100:370,n,.18,.027,'bandpass');effectTone('sine',up?230:470,up?470:230,n,.14,.075,0,.012);effectTone('sine',up?460:940,up?940:460,n,.12,.016,0,.015);return;
 }
 if(world==='pond'){   // a springy boing
  effectTone('sine',up?260:620,up?720:240,n,.13,.11,0,.004);effectTone('triangle',up?520:1240,up?1440:480,n,.07,.02,2600);return;
 }
 if(world==='sky'){effectSweep(1100,2300,n,.12,.022);effectTone('sine',up?380:760,up?760:380,n,.13,.095,0,.015);}
 else if(world==='jungle'){effectTone('triangle',up?210:440,up?440:210,n,.1,.105,1800);effectTone('sine',380,350,n,.065,.025);}
 else if(world==='space'){effectTone('sine',up?230:1100,up?1100:230,n,.12,.09);effectTone('triangle',600,900,n,.045,.023,2000);if(zeroAt(beatPos))effectTone('sine',1320,880,n+.035,.09,.025,0,.008);}
 else{effectTone('sine',up?420:780,up?950:330,n,.1,.11);effectTone('sine',1050,700,n+.02,.05,.035);}
}
function extraLandSound(world){
 const n=now();

 if(world==='volcano'){
  effectTone('triangle',145,62,n,.095,.08,1300);noise(n,.045,.032,'bandpass',1900,sfxBus);effectSweep(3800,1700,n+.01,.12,.033,'highpass');return;
 }
 if(world==='nightmare'){
  effectTone('sine',125,52,n,.14,.09,950);noise(n,.045,.028,'lowpass',1100,sfxBus);effectTone('sine',520,380,n,.05,.012);return;
 }
 if(world==='pond'){   // a soft pat on the pad
  effectTone('sine',190,90,n,.08,.09,1400);noise(n,.04,.03,'lowpass',1600,sfxBus);return;
 }
 effectTone(world==='space'?'triangle':'sine',world==='candy'?210:130,world==='candy'?100:65,n,.09,.09,1500);
 if(world==='sky')noise(n,.055,.022,'highpass',2800,sfxBus);
 else if(world==='jungle')noise(n,.05,.045,'lowpass',1500,sfxBus);
 else if(world==='space')effectTone('sine',620,590,n,.045,.025);
 else effectTone('sine',560,720,n+.015,.06,.035);
}

function extraOrbSound(world){
 const base=SONGS[world].tonic,n=now();
 if(world==='volcano'){
  [0,7,12].forEach((step,i)=>{const f=mtof(base+step+12),tm=n+i*.035;effectTone('sine',f,f,tm,.2,.063,0,.004);effectTone('sine',f*2.03,f*2.01,tm,.07,.012);});return;
 }
 if(world==='nightmare'){
  // A soft rising lantern chime clearly signals restored light.
  [0,7,12].forEach((step,i)=>{const f=mtof(base+step),tm=n+i*.065;effectTone('sine',f,f,tm,.34,.074,0,.015);effectTone('triangle',f/2,f/2,tm,.18,.018,1700,.02);});effectSweep(1200,2300,n,.24,.015);return;
 }
 if(world==='pond'){   // thwip of the tongue, then a happy gulp
  effectSweep(1800,5200,n,.06,.05,'bandpass');effectTone('sine',mtof(base),mtof(base+12),n+.05,.09,.08,0,.004);effectTone('sine',mtof(base+7),mtof(base+7),n+.1,.14,.05);return;
 }
 effectChime([base,base+7,base+12],world==='space'?.06:.04,.09,world==='sky'?.3:.18,world);
 if(world==='candy')effectTone('sine',620,1180,n,.065,.025);
 if(world==='space')effectTone('triangle',mtof(base-12),mtof(base),n,.14,.023,1600);
}
function extraDieSound(world){
 const n=now();
 if(world==='volcano'){
  effectTone('triangle',190,38,n,.42,.15,1200);effectSweep(2100,180,n,.38,.11,'lowpass');noise(n,.16,.065,'bandpass',1700,sfxBus);if(crushed)effectTone('sine',70,25,n,.5,.1);return;
 }
 if(world==='nightmare'){
  effectSweep(1600,190,n,.55,.09,'bandpass');effectTone('sine',380,82,n,.5,.11,0,.018);effectTone('sine',392,86,n,.46,.036,0,.02);if(crushed)effectTone('sine',65,26,n,.5,.1);return;
 }
 if(world==='pond'){   // splash
  noise(n,.32,.12,'bandpass',1400,sfxBus);effectSweep(3200,500,n,.35,.08,'lowpass');effectTone('sine',360,90,n,.32,.1,1500);if(crushed)effectTone('sine',65,24,n,.55,.15);return;
 }
 effectTone(world==='space'?'triangle':'sine' ,world==='candy'?540:310,world==='candy'?85:45,n,.45,.16,2000);
 effectSweep(world==='jungle'?1700:2600,200,n,.3,world==='sky'?.07:.12,'lowpass');
 if(world==='candy')effectTone('sine',800,120,n+.04,.25,.06);
 if(crushed)effectTone('sine',65,24,n,.55,.15);
}

function music() {
  if (!ac) return;
  const bp = bpm / 60, n = now(), lat = ac.outputLatency || ac.baseLatency || 0;
  while (step * 0.25 < beatPos + 0.15 * bp) {
    const tm = Math.max(n, n + (step * 0.25 - beatPos) / bp - lat);
    if (!muted && !tip) playStep(step, tm, 0.25 / bp);
    step++;
  }
}

// Sound effects bypass the music's underwater filter and echo, preserving cues.
function effectTone(type, from, to, tm, dur, vol, cutoff = 0, attack = 0.003) {
  osc(type, from, to, tm, dur, vol, sfxBus, cutoff ? lp(cutoff, 0.7) : null, attack);
}
function duckMusic(amount = 0.3, dur = 0.2) {
  const n = now(); musicBus.gain.cancelScheduledValues(n);
  musicBus.gain.setTargetAtTime(amount, n, 0.018);
  musicBus.gain.setTargetAtTime(0.55, n + dur, 0.12);
}
function effectSweep(from, to, tm, dur, vol, filter = 'bandpass') {
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf; src.loop = true; f.type = filter; f.Q.value = 0.7;
  f.frequency.setValueAtTime(from, tm); f.frequency.exponentialRampToValueAtTime(to, tm + dur);
  env(g, tm, vol, dur, Math.min(0.04, dur * 0.2));
  src.connect(f).connect(g).connect(sfxBus); src.start(tm); src.stop(tm + dur + 0.03);
  src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
}
function effectChime(notes, spacing, vol, dur, world = worldNow()) {
  const n = now();
  notes.forEach((m, i) => {
    const f = mtof(m), tm = n + i * spacing;
    effectTone(world === 'neon' ? 'triangle' : 'sine', f, f, tm, dur, vol);
    if (world === 'cave') effectTone('sine', f * 2.01, f * 2.01, tm, dur * 0.45, vol * 0.24);
    if (world === 'factory') effectTone('sine',f*2.75,f*2.75,tm,dur*.3,vol*.13);
  });
}
const sfx = {
  padLand() {
    if(!play())return;const n=now();effectTone('sine',330,520,n,.07,.03,0,.003);
  },
  padWarn(floor) {   // two quick creaks: your pad is about to go
    if(!play())return;const n=now();
    if(floor){effectTone('sine',300,210,n,.07,.05,0,.004);effectTone('sine',300,210,n+.11,.07,.05,0,.004);}
    else{effectSweep(2600,1400,n,.06,.04,'bandpass');effectSweep(2600,1400,n+.11,.06,.04,'bandpass');}
  },
  padSink(floor) {   // a gloopy bubble as a pad goes under, or a rip as a leaf tears loose
    if(!play())return;const n=now();
    if(!floor){effectSweep(4200,900,n,.16,.06,'bandpass');noise(n,.08,.03,'highpass',3000,sfxBus);return;}
    effectTone('sine',240,120,n,.18,.06,0,.01);effectTone('sine',420,700,n+.09,.06,.025);noise(n,.12,.025,'lowpass',900,sfxBus);
  },
  geyserWarn() {
    if(!play())return;const n=now();
    effectSweep(900,3500,n,.42,.045,'bandpass');
    effectTone('triangle',440,540,n,.1,.04,1800);effectTone('triangle',660,780,n+.18,.09,.035,2200);
  },
  geyserErupt() {
    if(!play())return;const n=now();
    effectTone('triangle',175,42,n,.3,.11,1200);effectSweep(600,2300,n,.22,.09,'lowpass');
    noise(n+.035,.23,.045,'bandpass',2600,sfxBus);
  },
  ghostAppear() {
    if(!play())return;const n=now();effectSweep(1300,650,n,.42,.022,'bandpass');
    effectTone('sine',540,510,n,.33,.012,0,.08);
  },
  flip(up) {
    if (!play()) return; const n = now(), world = worldNow();
    if(EXTRA_WORLDS[world]){extraFlipSound(world,up);return;}
    if (world === 'cave') {
      effectSweep(1700, 450, n, 0.13, 0.055); effectTone('triangle', up ? 190 : 460, up ? 460 : 190, n, 0.12, 0.095, 2100);
    } else if (world === 'sea') {
      effectTone('sine', up ? 280 : 620, up ? 780 : 240, n, 0.14, 0.12);
      effectTone('sine', 900, 1250, n + 0.04, 0.065, 0.045);
    } else if (world === 'factory') {
      effectTone('triangle', up ? 180 : 510, up ? 510 : 180, n, .11, .11, 2100); noise(n,.045,.035,'highpass',3200,sfxBus);
    } else {
      effectTone('triangle', up ? 260 : 660, up ? 660 : 260, n, 0.09, 0.13);
      effectTone('square', up ? 520 : 1320, up ? 1320 : 520, n, 0.06, 0.022, 2400);
    }
  },
  land() {
    if (!play()) return; const n = now(), world = worldNow();
    if(EXTRA_WORLDS[world]){extraLandSound(world);return;}
    if (world === 'cave') { noise(n, 0.065, 0.1, 'lowpass', 1800, sfxBus); effectTone('sine', 100, 48, n, 0.085, 0.13); }
    else if (world === 'sea') { effectTone('sine', 100, 55, n, 0.09, 0.09); effectTone('sine', 640, 940, n + 0.02, 0.055, 0.035); }
    else if (world === 'factory') { effectTone('triangle',120,55,n,.08,.11,1400);effectTone('sine',510,505,n,.09,.035);noise(n,.035,.045,'bandpass',2400,sfxBus); }
    else { effectTone('sine', 160, 65, n, 0.07, 0.13); noise(n, 0.025, 0.04, 'highpass', 3300, sfxBus); }
  },
  point(s) {
    if (!play()) return;
    const world = worldNow(), intervals = [0,3,7,10,12], f = mtof(SONGS[world].tonic + intervals[s % 5]);
    effectTone('sine', f, f, now(), world === 'sea' ? 0.2 : 0.12, 0.055);
  },
  orb() {
    if (!play()) return; duckMusic(0.3, 0.22);
    const world = worldNow(), base = SONGS[world].tonic;
    if(EXTRA_WORLDS[world]){extraOrbSound(world);return;}
    if (world === 'sea') {
      [0,4,7].forEach((v,i) => { const f = mtof(base + v); effectTone('sine', f * 0.7, f * 1.35, now() + i * 0.055, 0.12, 0.1); });
    } else effectChime([base,base + 7,base + 12], 0.045, 0.1, world === 'factory' ? 0.18 : 0.25);
  },
  switchWarn() {
    if (!play()) return;
    const n = now(); effectTone('sine', 880, 880, n, 0.055, 0.07); effectTone('sine', 1174, 1174, n + 0.09, 0.055, 0.07);
  },
  thunder() {   // a low rumble with each lightning flash
    if (!play()) return;
    const n=now();noise(n,.75,.055,'lowpass',380,sfxBus);noise(n+.08,.45,.026,'bandpass',720,sfxBus);effectTone('sine',64,31,n,.65,.055,0,.018);
  },
  heartbeat() {   // when your light runs low
    if (!play()) return;
    effectTone('sine',92,47,now(),.14,.11);effectTone('triangle',184,94,now(),.09,.024,600);effectTone('sine',78,40,now()+.17,.13,.08);
  },
  dartLock() {
    if (!play()) return;
    const n=now();for(const d of [0,.11]){effectTone('triangle',720,680,n+d,.055,.045,2200);noise(n+d,.022,.027,'bandpass',1800,sfxBus);}
  },
  dartFire() {
    if (!play()) return;
    effectSweep(4200, 900, now(), 0.12, 0.06, 'highpass'); effectTone('triangle', 900, 300, now(), 0.08, 0.05);
  },
  pistonTick(k) {   // countdown: 2 beats, then 1 beat before a slam
    if (!play()) return;
    const f=k===1?990:740;effectTone('triangle',f,f,now(),.065,.05,2600);effectTone('sine',f*2.7,f*2.68,now(),.035,.01);
  },
  pistonSlam() {
    if (!play()) return;
    const n=now();effectTone('triangle',145,48,n,.16,.1,1200);effectTone('sine',560,470,n,.07,.026);noise(n,.04,.04,'bandpass',2100,sfxBus);effectSweep(3400,1200,n+.03,.1,.03,'highpass');
  },
  rockCrack() {
    if (!play()) return;
    effectTone('square', 210, 90, now(), 0.07, 0.05, 1200); effectSweep(2600, 600, now(), 0.12, 0.04);
  },
  rockLand() {
    if (!play()) return; duckMusic(0.3, 0.12);
    effectTone('triangle', 150, 42, now(), 0.3, 0.14, 900); effectSweep(900, 140, now(), 0.25, 0.06, 'lowpass');
  },
  blink() {
    if (!play()) return;
    effectTone('sine', 1320, 1320, now(), 0.035, 0.035);
  },
  swap() {
    if (!play()) return; duckMusic(0.32, 0.1);
    effectTone('triangle', 240, 920, now(), 0.13, 0.09, 2200); effectSweep(750, 3000, now(), 0.1, 0.045);
  },
  warning(critical) {
    if (!play()) return;
    const f = critical ? 440 : 330;
    effectTone('sine', f, f, now(), 0.12, critical ? 0.085 : 0.06, 0, 0.015);
    if (critical) effectTone('sine', f, f, now() + 0.17, 0.1, 0.06, 0, 0.015);
  },
  stage() {
    if (!play()) return; duckMusic(0.16, 0.5);
    const world = worldOf(stageOf(progress)), base = SONGS[world].tonic;
    effectChime([base,base + 3,base + 7,base + 12], 0.08, 0.1, 0.45, world);
  },
  milestone() {
    if (!play()) return;
    const base = SONGS[worldNow()].tonic; effectChime([base + 7,base + 12], 0.08, 0.08, 0.25);
  },
  riser() {
    if (!play()) return;
    effectSweep(250, 5600, now(), 1.05, 0.16);
    effectTone('triangle', 100, 800, now(), 1, 0.045, 1800, 0.04);
  },
  boom() {
    if (!play()) return;
    effectTone('sine', 85, 30, now(), 0.7, 0.28);
    const chord = SONGS[worldNow()].chords[0]; effectChime(chord, 0.025, 0.065, 0.8);
  },
  vent() {
    if (!play()) return;
    effectSweep(2800,900,now(),.55,.045,'bandpass');
  },
  die() {
    if (!play()) return; const n = now(), world = worldNow();
    resetMusic(); duckMusic(0.1, 0.85);
    if(EXTRA_WORLDS[world]){extraDieSound(world);return;}
    if (world === 'cave') { effectSweep(2600, 180, n, 0.42, 0.2, 'lowpass'); effectTone('triangle', 160, 35, n, 0.5, 0.15, 1400); }
    else if (world === 'sea') {
      effectSweep(950, 110, n, 0.5, 0.16, 'lowpass'); effectTone('sine', 120, 32, n, 0.55, 0.24);
      [0,1,2].forEach(i => effectTone('sine', 500 + i * 120, 220, n + 0.08 * i, 0.17, 0.055));
    } else if (world === 'factory') {
      effectSweep(3600,190,n,.35,.18,'lowpass');effectTone('triangle',240,42,n,.5,.15,1900);
      effectTone('sine',780,210,n,.25,.05);
    } else { effectTone('sawtooth', 420, 45, n, 0.45, 0.14, 2500); effectTone('square', 90, 30, n, 0.3, 0.07, 900); }
    if (crushed) effectTone('sine', 65, 24, n, 0.65, 0.2);
  }
};

// ---------- Effects ----------
function burst(x, y, n, hue, spd = 300, life = 0.6, size = 4) {
  if(settings.reducedMotion){n=Math.min(n,4);spd*=0.35;}
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = spd * (0.3 + Math.random());
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.5 + Math.random() * 0.5), max: life, size: size * (0.5 + Math.random()), hue });
  }
}
const hueNow = () => dispHue;

// ---------- Actions ----------
function flip() {
  if(tutorial) {
    tutorial.waiting=false;
    if(tutorial.phase===2&&!tutorial.launched) {
      const distance=Math.max(1,hh-PS/2), travel=(-FLIP_V+Math.sqrt(FLIP_V*FLIP_V+2*G*distance))/G;
      orbs=[{b:beatPos+travel*bpm/60,pos:0,got:false}];tutorial.launched=true;
    }
  }
  const p = player;
  p.flipFrom = p.g; p.flipT = t;   // which surface this flip left (1 floor, -1 ceiling)
  p.g *= -1; p.vy = (zeroAt(beatPos) ? ZERO_DRIFT : FLIP_V) * p.g; p.grounded = false; buffer = 0;
  p.rotT += Math.PI;
  sfx.flip(p.g === -1);
  burst(PX + PS / 2, p.g === -1 ? cBot : cTop, 10, hueNow(), 180, 0.35, 3);
}

function startTransition(st) {
  recordStage(st);patternQueue=[];currents=[];currentZone=null;dryWalls=0;freshSide=true;
  // A new stage plans from a clean slate, so a daily stage is identical for everyone however the last one ended.
  side=1;lastPlannedMid=false;
  if(daily){genSeed=dailySeed(dailyN,st);generated=0;}
  tr = { t: 0, to: st, from: shownStage, orbs: stageOrbs, secs: Math.round(t - stageT0), swapped: false, warped: false };
  // clear everything ahead of the player into sparkles
  for (const o of obs) {
    const r = rect(o);
    if (r.x > PX + PS + 4 && r.x < W + 40 && !r.off) for (let k = 0; k < 6; k++) burst(r.x + Math.random() * r.w, r.y + Math.random() * r.h, 2, hueNow(), 160, 0.6, 3);
  }
  obs = obs.filter(o => rect(o).x <= PX + PS + 4);
  orbs = [];
  // A zero-g zone you are inside stays until just past the gates you are already among; zones ahead go.
  zeroZones = zeroZones.filter(z => z.b <= beatPos).map(z => {
    const last = obs.filter(o => o.gate && o.b >= z.b && o.b <= z.e).reduce((m, o) => Math.max(m, o.b + o.wb), beatPos);
    return { b: z.b, e: Math.min(z.e, last + 0.6) };
  });
  genEnd = beatPos + (TR_END - 0.3) * bpm / 60; // runway: next obstacle arrives after the title card
  push = HH0 - hh;                              // corridor opens back to full size
}

function addPoint(x, y, label, pts = 1) {
  if(tutorial)return;
  progress++; score += pts; scorePop = pts > 1 ? 1.6 : 1;
  popups.push({ x, y, txt: label, life: pts > 1 ? 0.9 : 0.6, gold: pts > 1 });
  if (progress % STAGE_LEN === 0) {
    const st = stageOf(progress);
    startTransition(st);
    sfx.stage(); flash = 0.6; shake = Math.max(shake, 6);
    rings.push({ x: PX + PS / 2, y: player.y + PS / 2, r: 10, life: 1, max: 1, hue: hueFor(st) });
    rings.push({ x: PX + PS / 2, y: player.y + PS / 2, r: 60, life: 1.2, max: 1.2, hue: hueFor(st) });
  } else if (progress % 10 === 0) {
    sfx.milestone(); flash = 0.5;
    rings.push({ x: PX + PS / 2, y: player.y + PS / 2, r: 10, life: 0.8, max: 0.8, hue: hueNow() });
    popups.push({ x: W / 2, y: H / 2, txt: score + '!', life: 1, big: true });
  }
}

function die(byCrush, hit = null) {
  if(tutorial){lessonPhase(4);return;}
  deathHit=hit;retryQueued=false;
  lastRun = { stage: shownStage, world: worldOf(shownStage), score, progress, end: byCrush ? 'crushed' : 'collision', hit: byCrush ? '' : hitKind(hit),
    daily: daily && !practice ? dailyN : 0, practice: !!practiceWorld, upright: !!runStats?.upright, secs: Math.round(runStats?.real || 0), orbs: runStats?.orbs || 0 };
  state = 'dead'; crushed = !!byCrush; deadT = 0; shake = 20; flash = 1;
  const cx = PX + PS / 2, cy = player.y + PS / 2;
  burst(cx, cy, 60, hueNow(), 520, 0.9, 5);
  burst(cx, cy, 25, 0, 300, 0.7, 3);
  rings.push({ x: cx, y: cy, r: 10, life: 0.6, max: 0.6, hue: hueNow() });
  sfx.die();
  // dailyN is the day this run started, so a run that crosses midnight counts for that day.
  if (daily&&!practice) { const r=dailyFor(dailyN); if (score > r.best) { r.best=score; r.stage=shownStage; newBest=score>0;
      r.run = { score, progress, stage: shownStage, duration: Math.max(3, Math.round(runStats.real || 0)), upright: !!runStats.upright, sent: false }; if (!r.past) writeStore(DAILY_KEY,r); }
    if (MODE === 'game' && r.run && !r.run.sent) {
      let asked = false; try { asked = localStorage.getItem('flipside_rush_name_asked') === '1'; } catch (e) {}
      if (playerName()) submitBest(r);
      else if (!asked) { try { localStorage.setItem('flipside_rush_name_asked', '1'); } catch (e) {} setTimeout(() => { if (state === 'dead' && !openDialog) openNamePanel(); }, 1100); }
    } }
  if (!practice&&!daily&&score > best) { best = score; bestStage = shownStage; newBest = score > 0; try { localStorage.setItem('flipside_best', best); localStorage.setItem('flipside_rush_best_stage', bestStage); } catch (e) {} }
  if (navigator.vibrate) navigator.vibrate(60);
  syncUI();
}

function start(skipLesson = false, isDaily = daily) {
  if (practiceWorld && !isDaily) { startPractice(practiceWorld); return; }   // a retry keeps practicing the same world
  reset();state='play';daily=isDaily;runStats.upright=vertical;
  if(daily){ dailyN=dailyNumber(); genSeed=dailySeed(dailyN,1); const r=dailyToday(); r.tries++; writeStore('flipside_rush_daily_eight_v1',r); }
  if(POND)practice=true;   // the pond preview never changes saved progress or bests
  if(!lessonComplete&&!skipLesson&&!daily&&!POND)beginTutorial();
  syncUI();applyAudioSettings();
}

// ---------- Input ----------
function toggleMute() {
  muted = !muted; audio();
  applyAudioSettings();syncUI();
  try { localStorage.setItem('flipside_mute', muted ? '1' : '0'); } catch (e) {}
}
function press(x, y) {
  if(openDialog)return;
  cv.focus({preventScroll:true});   // Pointer play also releases any previously focused toolbar button.
  audio(); goLandscape();
  if(paused){setPaused(false);return;}
  if (state === 'menu') gateStart(() => start());
  else if (state === 'play') buffer = 0.2;
  else if (state === 'dead') {if(deadT>=0.22)gateStart(() => start());else retryQueued=true;}
}
cv.addEventListener('pointerdown', e => { e.preventDefault(); press(e.clientX, e.clientY); });
// Swallow every touch so the host app never reads a drag or swipe as "close" or "back".
for (const ev of ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'gesturestart'])
  cv.addEventListener(ev, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.repeat) return;
  if(e.code==='Escape') {e.preventDefault();if(openDialog)closeDialog();else setPaused(!paused);return;}
  if(e.target.closest?.('textarea, input:not([type=checkbox]):not([type=range])'))return;   // typing in a text box: letters are letters
  if(e.code==='KeyP'){e.preventDefault();if(!openDialog)setPaused(!paused);return;}
  if(e.code!=='KeyM'&&e.target.closest?.('input, button, a, select'))return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS', 'Enter'].includes(e.code)) { e.preventDefault(); press(-1, -1); }
  else if (e.code === 'KeyM') toggleMute();
});

// ---------- Update ----------
function update(dt) {
  if(paused)return;
  t += dt;
  const th = hueFor(shownStage);
  dispHue = (dispHue + (((th - dispHue + 540) % 360) - 180) * Math.min(1, dt * 3) + 360) % 360;
  if (banner && (banner.life -= dt) <= 0) banner = null;
  let dx = 0;
  if (state === 'menu') bgOff = (bgOff + 63 * dt) % 60;

  if (state === 'play') {
    checkTips();
    const target = 115 + 75 * (1 - Math.exp(-progress / 120)); // steady climb toward a 190 BPM cap
    bpm += (target - bpm) * Math.min(1, dt * 2);
    const db = tutorial?.waiting ? 0 : dt * bpm / 60;
    beatPos += db; dx = db * PPB;
    bgOff = (bgOff + dx * 0.35) % 60;

    // corridor closes in; orbs push it back open
    if (tr) {
      tr.t += dt;
      if (!tr.warped && tr.t >= TR_WARP) { tr.warped = true; sfx.riser(); }
      if (!tr.swapped && tr.t >= TR_SWAP) {
        tr.swapped = true; shownStage = tr.to; dispHue = hueFor(shownStage);
        stageOrbs = 0; runStats.stageMisses=0; stageT0 = t; dust = []; trail = [];
        dropUntil = Math.ceil(step / 16) * 16; // music comes back on the next downbeat
        sfx.boom(); shake = Math.max(shake, 10);
        rings.push({ x: PX + PS / 2, y: player.y + PS / 2, r: 10, life: 0.9, max: 0.9, hue: dispHue });
      }
      if (tr.t >= TR_END) tr = null;
    }
    const warpI = tr ? Math.max(0, Math.min(1, (tr.t - TR_WARP) / (TR_SWAP - TR_WARP))) * (tr.t < TR_SWAP ? 1 : Math.max(0, 1 - (tr.t - TR_SWAP) / 0.6)) : 0;
    warpScroll += warpI * 2600 * dt;
    if (!tr&&!tutorial) hh -= shrinkRate() * dt;
    const a = push * Math.min(1, dt * 8); hh += a; push -= a;
    if (hh > HH0) hh = HH0;
    cTop = CY - hh; cBot = CY + hh;

    if(!tutorial)while ((genEnd - beatPos) * PPB < W + 200) planNext();
    obs = obs.filter(o => o.b + o.wb > beatPos - 3);
    for(const o of orbs)if(!o.got&&!o.missed&&sx(o.b)<PX-32){o.missed=true;runStats.chain=0;runStats.stageMisses++;}
    orbs = orbs.filter(o => !o.got && o.b > beatPos - 3);
    currents=currents.filter(c=>c.b+c.wb>beatPos-2);zeroZones=zeroZones.filter(z=>z.e>beatPos-2);
    music();
    const world = worldNow(), cave = world === 'cave';
    mixWorld(world);
    if (!tr && !tutorial && hh < 100 && t >= nextWarning) {
      sfx.warning(hh < 65); nextWarning = t + (hh < 65 ? 0.85 : 1.8);
    }
    if (world === 'factory' && !tip && Math.random() < dt / 10) sfx.vent();
    if (world !== 'neon') {
      const dg = Math.max(0, Math.min(1, (110 - hh) / 80));
      if (dg > 0) shake = Math.max(shake, dg * 2.5);
      if (Math.random() < (5 + 40 * dg) * dt) dust.push({ x: Math.random() * W, y: cTop + 2, vy: 30 + Math.random() * 60, life: 2 });
    }

    const p = player;
    buffer -= dt;
    const zone = zeroAt(beatPos);
    if (buffer > 0 && (p.grounded || zone)) flip();
    if (zone && !p.inZero && play()) effectSweep(300, 1800, now(), 0.5, 0.08, 'bandpass');
    if (!zone && p.inZero && play()) effectSweep(1800, 300, now(), 0.4, 0.06, 'bandpass');
    p.inZero = !!zone;
    if (p.grounded) p.y = p.g === 1 ? cBot - PS : cTop;
    else {
      const current=currents.find(c=>beatPos>=c.b&&beatPos<=c.b+c.wb);
      if (zone) {   // no gravity: a steady drift, slowed while lined up with the next gap
        const g = nextGate(); p.sticky = linedUp(g, p.y) ? g : null;
        p.vy += ((p.sticky ? ZERO_STICKY : 1) * ZERO_DRIFT * p.g - p.vy) * Math.min(1, dt * 12);
      } else { p.sticky = null; p.vy += G * (p.g+(current?current.dir*CURRENT_PUSH:0)) * dt; }
      if (current) {   // feedback: a whoosh on entering, and bubbles streaming with the flow
        if (!p.inCurrent && play()) effectSweep(current.dir > 0 ? 1400 : 380, current.dir > 0 ? 380 : 1400, now(), 0.45, 0.12, 'bandpass');
        if (!settings.reducedMotion) parts.push({ x: PX + Math.random() * PS, y: p.y + Math.random() * PS, vx: -50, vy: current.dir * 280, life: 0.35, max: 0.35, size: 2 + Math.random() * 2, col: 'rgba(160,240,255,A)' });
      }
      p.inCurrent = !!current;
      p.y += p.vy * dt;
      if (p.g === 1 && p.y >= cBot - PS) land(cBot - PS, cBot);
      else if (p.g === -1 && p.y <= cTop) land(cTop, cTop);
    }
    if (2 * hh < PS + 4) { die(true); return; }

    for (const o of obs) if (o.sw && !o.done && !o.warned && o.swBeat - beatPos > 0 && o.swBeat - beatPos <= 0.9) {
      o.warned = true; sfx.switchWarn();
    }
    for (const o of obs) if (o.sw && !o.done && beatPos >= o.swBeat) {
      o.done = true; o.floor = !o.floor; o.swT = t;
      const r = rect(o);
      sfx.swap(); shake = Math.max(shake, 5);
      burst(r.x + r.w / 2, CY, 16, (hueNow() + 150) % 360, 260, 0.45, 3);
    }

    for (const o of obs) if (o.dart && o.fireBeat === undefined) {
      const bp = bpm / 60;
      if (o.aim === undefined && o.sb - beatPos <= DART_LEAD * bp) { o.aim = player.g; o.lockBeat = beatPos; sfx.dartLock(); }
      if (o.aim !== undefined && beatPos - o.lockBeat >= DART_WARN * bp) { o.fireBeat = beatPos; sfx.dartFire(); }
    }
    for (const o of obs) if (o.press) {
      const ph = pressPhase(o), x = sx(o.b), seen = x < W && x + o.wb * PPB > 0;
      if (o.lastPh !== undefined && ph < o.lastPh && seen) { sfx.pistonSlam(); shake = Math.max(shake, 3); }
      for (const k of [2, 1]) if (o.lastPh !== undefined && o.lastPh < PRESS_CYCLE - k && ph >= PRESS_CYCLE - k && seen) sfx.pistonTick(k);
      o.lastPh = ph;
    }
    for(const o of obs) if(o.geyser) {
      if(!o.warned&&beatPos>=o.warnAt&&beatPos<o.erupt){o.warned=true;sfx.geyserWarn();}
      if(!o.erupted&&beatPos>=o.erupt){o.erupted=true;if(sx(o.b)<W+40&&sx(o.b)+o.wb*PPB>0){sfx.geyserErupt();if(!settings.reducedMotion)shake=Math.max(shake,2);}}
    }
    for (const o of obs) if (o.rock && !o.landed) {
      const seen = sx(o.b) < W && sx(o.b) + o.wb * PPB > 0;
      if (!o.dropped && beatPos >= o.dropBeat) { o.dropped = true; if (seen) sfx.rockCrack(); }
      if (beatPos >= o.dropBeat + o.fallB) {
        o.landed = true; o.floor = o.final; o.swT = t; const r = rect(o);
        if (seen) { sfx.rockLand(); shake = Math.max(shake, 6); burst(r.x + r.w / 2, o.final ? cBot : cTop, 18, 275, 240, 0.5, 4); }
      }
    }
    for (const o of obs) if (o.blink && !o.locked) {
      const lock = beatPos >= o.lockBeat, f = lock ? o.final : o.final !== (Math.ceil(o.lockBeat - beatPos) % 2 === 1);
      if (f !== o.floor) {
        o.floor = f; o.swT = t; const r = rect(o), seen = r.x < W && r.x + r.w > 0;
        if (lock) { o.locked = true; if (seen) { sfx.swap(); shake = Math.max(shake, 3); burst(r.x + r.w / 2, r.y + r.h / 2, 12, (hueNow() + 150) % 360, 220, 0.4, 3); } }
        else if (seen) sfx.blink();
      } else if (lock) o.locked = true;
    }

    if (world === 'pond') for (const o of obs) if (o.pad) {
      if (o.sinkAt === undefined && p.grounded && p.g === (o.floor ? 1 : -1) && beatPos >= o.b && beatPos <= o.b + o.wb) { o.landAt = beatPos; o.sinkAt = Math.max(o.b + o.sinkB, beatPos + 0.5); sfx.padLand?.(); }
      else if (o.sinkAt !== undefined && !o.warned && !o.sunk && beatPos >= o.sinkAt - 0.75) { o.warned = true; if (sx(o.sinkAt) > PX && sx(o.b) < PX + PS) sfx.padWarn?.(o.floor); }
      else if (o.sinkAt !== undefined && !o.sunk && beatPos >= o.sinkAt) { o.sunk = true; o.sunkT = t; if (sx(o.b + o.wb) > 0) sfx.padSink?.(o.floor); }
    }
    // collisions (slightly forgiving hitbox)
    const m = 4, ax = PX + m, ay = p.y + m, aw = PS - 2 * m, ah = PS - 2 * m;
    for (const o of obs) {
      const r = rect(o);
      if (!r.off && ax < r.x + r.w && ax + aw > r.x && ay < r.y + r.h && ay + ah > r.y) {
        let hit = true;
        if (TAPER_W[world] && o.type === 'wall') {
          // tapered spike: test against its width at the deepest point the player reaches
          const d = o.floor ? (ay + ah) - r.y : (r.y + r.h) - ay;
          const hw = r.w / 2 * taper(Math.min(1, d / r.h)), cx = r.x + r.w / 2;
          hit = ax < cx + hw && ax + aw > cx - hw;
        } else if (ROUND_M[world] || o.motion==='sun' || o.motion==='bounce') {
          // round boulder
          const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
          const nx = Math.max(ax, Math.min(cx, ax + aw)), ny = Math.max(ay, Math.min(cy, ay + ah));
          hit = ((nx - cx) / (r.w * 0.45)) ** 2 + ((ny - cy) / (r.h * 0.45)) ** 2 < 1;
        }
        if (hit) { die(false,{...r,type:o.type,world,geyser:!!o.geyser,lava:!!o.lava,pad:!!o.pad,perch:!!(o.pad&&!o.floor),oldpad:!!(o.pad&&o.old),water:!!o.water,reeds:!!o.reeds,gob:o.motion==='bounce',gate:!!o.gate,dart:!!o.dart,sun:o.motion==='sun',rock:!!o.rock,press:!!o.press}); return; }
      }
      // Near misses pay 3. LATE: a last-moment flip off this wall's own surface. CLOSE: skimming it
      // while flipping before it reached you. EARLY: flipping while it was still beside you and
      // skimming its back corner on the way out. Riding a surface past a wall never counts.
      if (!r.off && !o.passed && !o.near && ax < r.x + r.w && ax + aw > r.x) {
        if (!o.entered) { o.entered = true; o.enterT = t; if (o.type === 'wall' && p.flipFrom === (o.floor ? 1 : -1) && (!p.grounded || t - p.landT < 0.12)) o.near = 'late'; }
        if (!o.near && !p.grounded) { const gap = Math.max(r.y - (ay + ah), ay - (r.y + r.h)); if (gap >= 0 && gap < 10) o.near = p.flipT >= o.enterT ? 'early' : 'close'; }
      }
      if (!o.passed && r.x + r.w < PX) {
        o.passed = true; sfx.point(progress + 1);
        if (o.near) { runStats.near = (runStats.near || 0) + 1; (runStats.nearKinds = runStats.nearKinds || {})[o.near] = (runStats.nearKinds[o.near] || 0) + 1; if (play()) { osc('triangle', 1100, 1650, now(), 0.14, 0.07, sfxBus); osc('sine', 1650, 2200, now() + 0.06, 0.16, 0.05, sfxBus); } }
        addPoint(PX + PS / 2, p.g === 1 ? p.y - 16 : p.y + PS + 16, o.near ? '+3 ' + o.near.toUpperCase() + '!' : '+1', o.near ? 3 : 1);
      }
    }
    if (worldNow() === 'nightmare') {
      if (!inNightmare) { inNightmare = true; light = 1; ghostCycle=-1; }
      const ghost=nightmareGhostState();if(ghost&&ghost.alpha>0&&ghostCycle!==ghost.cycle){ghostCycle=ghost.cycle;sfx.ghostAppear();}
      if (!tip && !tr) light = Math.max(0, light - dt / LIGHT_DRAIN);
      const bolt = Math.floor(beatPos / 4); if (bolt !== lastBolt) { lastBolt = bolt; sfx.thunder(); }
      if (light < 0.3 && Math.floor(beatPos) !== p.lastBeat) { p.lastBeat = Math.floor(beatPos); if (p.lastBeat % 2 === 0) sfx.heartbeat(); }
    } else inNightmare = false;
    const pcx = PX + PS / 2, pcy = p.y + PS / 2;
    for (const o of orbs) {
      const ox = sx(o.b), oy = orbY(o);
      if (!o.got && Math.hypot(ox - pcx, oy - pcy) < (world === 'pond' ? 36 : 27)) {
        if (world === 'pond') pondTongue = { x: ox, y: oy, t0: t };
        orbFeedback = { x: ox, y: oy < CY ? oy + 36 : oy - 56, life: 1.1, full: hh + push >= HH0 - 0.5 };
        o.got = true; stageOrbs++; recordOrb(); push += ORB_PUSH + 10 * diff(); orbFlash = 1; sfx.orb(); if (inNightmare) light = Math.min(1, light + LIGHT_ORB);
        burst(ox, oy, 24, 50, 320, 0.6, 4);
        rings.push({ x: ox, y: oy, r: 8, life: 0.5, max: 0.5, hue: 50 });
        addPoint(ox, oy - 24, '+1');
      }
    }
    updateTutorial();

    if (world === 'sea' && Math.random() < (liteFX ? 0.25 : 0.5)) parts.push({ x: PX - 2, y: pcy + (Math.random() - 0.5) * 8, vx: -60, vy: -40 - Math.random() * 40, life: 0.7, max: 0.7, size: 2 + Math.random() * 3, col: 'rgba(210,240,255,A)', ring: true });
    if (world === 'factory' && !settings.reducedMotion && Math.random() < .3) parts.push({ x: PX + 2, y: pcy + (Math.random() - .5) * 8, vx: -60, vy: (Math.random() - .5) * 35, life: .3, max: .3, size: 1.5, col: 'rgba(255,193,103,A)' });
    if (cave) parts.push({ x: PX + 1, y: pcy + 3 * Math.cos(p.rot) + (Math.random() - 0.5) * 4, vx: -140 - Math.random() * 80, vy: (Math.random() - 0.5) * 30, life: 0.28, max: 0.28, size: 2 + Math.random() * 3, hue: 35 });
    trail.push({ x: pcx, y: pcy });
    for (const tp of trail) tp.x -= dx;
    if (trail.length > 22) trail.shift();
  } else if (state === 'menu') {
    player.y = cBot - PS;
  } else if (state === 'dead') {
    const wasBefore = deadT < INVITE_AT; deadT += dt; if (wasBefore && deadT >= INVITE_AT) syncUI();
    if(retryQueued&&deadT>=0.22){retryQueued=false;gateStart(()=>start());return;}
  }

  const p = player;
  p.rot += (p.rotT - p.rot) * Math.min(1, dt * 14);
  p.sq *= Math.pow(0.002, dt);

  for (const q of parts) {
    q.x += q.vx * dt - dx; q.y += q.vy * dt;
    q.vx *= Math.pow(0.08, dt); q.vy *= Math.pow(0.08, dt); q.life -= dt;
  }
  parts = parts.filter(q => q.life > 0);
  for (const d of dust) { d.x -= dx; d.vy += 300 * dt; d.y += d.vy * dt; d.life -= dt; }
  dust = dust.filter(d => d.life > 0 && d.y < cBot);
  for (const r of rings) { r.r += 500 * dt; r.life -= dt; }
  rings = rings.filter(r => r.life > 0);
  for (const pp of popups) { pp.y -= 40 * dt; pp.life -= dt; }
  popups = popups.filter(pp => pp.life > 0);
  shake *= Math.pow(0.004, dt);
  lightning = Math.max(0, lightning - dt * 1.6);
  flash = Math.max(0, flash - dt * 2.5);
  scorePop = Math.max(0, scorePop - dt * 5);
  orbFlash = Math.max(0, orbFlash - dt * 3);
  if (orbFeedback && (orbFeedback.life -= dt) <= 0) orbFeedback = null;
}

function land(y, surf) {
  const p = player;
  p.y = y; p.vy = 0; p.grounded = true; p.sq = 1; p.landT = t;
  shake = Math.max(shake, 4);
  sfx.land();
  burst(PX + PS / 2, surf, 12, hueNow(), 220, 0.4, 3);
}

// ---------- Render ----------
// Phones get a lighter Deep Sea: no glow blur, simpler light shafts and edges, fewer bubbles. Its many blurred,
// clipped and translucent layers made it the one world that stuttered on phone GPUs. Set once per frame in render().
const touchDevice = matchMedia('(pointer: coarse)');
let liteFX = false;
function glow(color, blur) { ctx.shadowColor = color; ctx.shadowBlur = liteFX ? 0 : blur; }

const taper = f => 0.42 + 0.58 * Math.min(1, f / 0.65); // cave spike width (fraction) at depth f from the tip
function edgeN(wx, s) { return 2 + 3 * Math.sin(wx * 0.031 + s) + 2 * Math.sin(wx * 0.077 + s * 2.1) + 1.5 * Math.sin(wx * 0.19 + s * 3.7); }

// Procedural artwork: no downloads, image decoding, or external dependencies.
function artPoly(points, fill, stroke, width = 1) {
  ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}
function artHalo(x, y, radius, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color); g.addColorStop(1, 'transparent');
  ctx.fillStyle = g; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
function artCrystal(x, y, w, h, hue, alpha = 1, lean = 0) {
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha *= alpha;
  const tip = lean * h, shoulder = -h * 0.68;
  artPoly([[-w * 0.24, 0], [-w / 2, shoulder], [tip, -h], [w / 2, shoulder], [w * 0.24, 0]], `hsl(${hue},60%,24%)`);
  artPoly([[-w * 0.24, 0], [-w / 2, shoulder], [tip, -h], [0, shoulder * 0.83], [0, 0]], `hsl(${hue},66%,52%)`);
  artPoly([[0, 0], [0, shoulder * 0.83], [tip, -h], [w / 2, shoulder], [w * 0.24, 0]], `hsl(${hue},60%,34%)`);
  artPoly([[-w / 2, shoulder], [tip, -h], [0, shoulder * 0.83]], `hsl(${hue},90%,78%)`);
  ctx.strokeStyle = `hsla(${hue},100%,84%,0.7)`; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-w * 0.24, 0); ctx.lineTo(-w / 2, shoulder); ctx.lineTo(tip, -h); ctx.stroke();
  ctx.restore();
}
// Use a screen-upright background behind the rotating portrait gameplay track.
// Each scene frames the full corridor in one pass, avoiding tiled-gradient seams.
function renderUprightBG(draw,scroll){
 if(!vertical){draw(scroll);return;}
 const savedW=W,savedTop=cTop,savedBottom=cBot,travel=W;
 ctx.save();ctx.beginPath();ctx.rect(0,cTop,W,cBot-cTop);ctx.clip();
 ctx.transform(0,1,1,0,0,0);ctx.translate(cTop,0);
 try{W=savedBottom-savedTop;cTop=0;cBot=travel;draw(0);}
 finally{W=savedW;cTop=savedTop;cBot=savedBottom;ctx.restore();}
}
function caveDepth(scroll,hue){
 const span=cBot-cTop,back=scroll*.13,clock=settings.reducedMotion?0:t;
 ctx.save();
 // Broad pools of light reveal the chamber without outlining distant rock.
 for(let i=Math.floor(back/420)-1;i<=Math.ceil((back+W)/420);i++){
  const x=i*420-back+170,y=cTop+span*(.34+.12*hash(i));
  artHalo(x,y,Math.min(230,span*.62),i%2?'rgba(104,80,164,.095)':'rgba(60,120,145,.075)');
 }
 // Broken mineral veins read as texture, below the contrast of obstacle edges.
 ctx.strokeStyle='rgba(117,106,150,.095)';ctx.lineWidth=1;
 for(let layer=0;layer<3;layer++){
  ctx.beginPath();for(let x=-12;x<W+12;x+=18){const y=cTop+span*(.25+layer*.22)+Math.sin((x+back)*.018+layer*3)*16; x<0?ctx.moveTo(x,y):ctx.lineTo(x,y);}ctx.stroke();
 }
 if(vertical){
  // Side ledges supply depth along a tall shaft, leaving the centre open.
  for(let row=0;row<Math.ceil(span/190);row++)for(const side of [-1,1]){
   const seed=row*17+(side+2)*11,y=cTop+130+row*190,x=side<0?7:W-7;
   ctx.save();ctx.translate(x,y);if(side>0)ctx.scale(-1,1);
   artPoly([[-10,4],[43,2],[63,14],[8,32],[-10,29]],'#25243e');
   for(let k=0;k<3;k++)artCrystal(12+k*11,5,9+hash(seed+k)*8,22+hash(seed+k*3)*38,k===1?190:hue-12,.17,(k-1)*.06);
   ctx.restore();
  }
 }
 ctx.restore();
}
// Corals are drawn once per shape into a small cached image and stamped after that: a coral is ~50 strokes,
// and the sea draws dozens per frame, which made it choppy on phones.
const coralCache = new Map();
function artCoral(x,y,size,seed,color,alpha=1){
 if(size<2)return;
 const sz=Math.round(size),sd=((Math.round(seed)%12)+12)%12,key=sz+'|'+sd+'|'+color,k=dpr*scale;
 let c=coralCache.get(key);
 if(!c||c.k!==k){
  if(coralCache.size>400)coralCache.clear();
  const pw=Math.ceil(sz*1.7+8),ph=Math.ceil(sz*1.45+8),ox=pw/2,oy=Math.ceil(sz*1.3+4),cv=document.createElement('canvas');
  cv.width=Math.max(1,Math.ceil(pw*k));cv.height=Math.max(1,Math.ceil(ph*k));
  const g=cv.getContext('2d');g.scale(k,k);coralPaint(g,ox,oy,sz,sd,color);
  c={cv,pw,ph,ox,oy,k};coralCache.set(key,c);
 }
 const a=ctx.globalAlpha;ctx.globalAlpha=a*alpha;ctx.drawImage(c.cv,x-c.ox,y-c.oy,c.pw,c.ph);ctx.globalAlpha=a;
}
function coralPaint(g,x,y,size,seed,color){
 g.save();g.translate(x,y);g.lineCap='round';
 for(let branch=0;branch<5;branch++){
  const dx=(branch-2)*size*.2,height=size*(.5+hash(seed+branch)*.5),width=Math.max(1,size*.065);
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(dx*.25,-height*.24,dx,-height*.56,dx,-height);g.stroke();
  for(let k=0;k<3;k++){
   const yy=-height*(.38+k*.2),direction=(branch+k)%2?1:-1,reach=direction*size*(.12+hash(seed+branch*9+k)*.08);
   const tipX=dx+reach,tipY=yy-size*.14;
   g.strokeStyle=color;g.lineWidth=Math.max(.8,width*.55);g.beginPath();g.moveTo(dx*.8,yy);g.bezierCurveTo(dx+reach*.5,yy,tipX,yy-size*.04,tipX,tipY);g.stroke();
   g.fillStyle=color;g.beginPath();g.arc(tipX,tipY,Math.max(.7,width*.55),0,Math.PI*2);g.fill();
   g.fillStyle='rgba(238,224,214,.38)';g.beginPath();g.arc(tipX-.3,tipY-.3,Math.max(.35,width*.19),0,Math.PI*2);g.fill();
  }
  g.fillStyle=color;g.beginPath();g.arc(dx,-height,Math.max(.8,width*.6),0,Math.PI*2);g.fill();
 }
 g.restore();
}
function caveBG(scroll, hue, pulse) {
  const mid=(cTop+cBot)/2,clock=settings.reducedMotion?0:t;
  ctx.save(); ctx.beginPath(); ctx.rect(0, cTop, W, cBot - cTop); ctx.clip();
  const g = ctx.createLinearGradient(0, cTop, 0, cBot);
  g.addColorStop(0, '#170f33'); g.addColorStop(0.47, '#10152c'); g.addColorStop(1, '#17102a');
  ctx.fillStyle = g; ctx.fillRect(0, cTop, W, cBot - cTop);
  caveDepth(scroll,hue);
  // Three rock layers move independently; the bright silhouettes are reserved for hazards.
  for (let layer = 0; layer < 3; layer++) {
    const ps = scroll * (0.09 + layer * 0.11), spacing = 210 - layer * 30;
    for (let i = Math.floor(ps / spacing) - 1; i <= Math.ceil((ps + W) / spacing); i++) {
      const x = i * spacing - ps, seed = i * 7.3 + layer * 43;
      const w = 85 + hash(seed) * 95, depth = 90 + hash(seed + 4) * 160;
      const col = ['#1d2041', '#25223f', '#302443'][layer];
      artPoly([[x - w, cTop], [x - w * 0.65, cTop + depth * 0.32], [x - 20, cTop + depth], [x + 4, cTop + depth * 0.9], [x + w * 0.45, cTop + 30], [x + w, cTop]], col);
      artPoly([[x - 20, cTop + depth], [x - w * 0.22, cTop + 30], [x + w * 0.45, cTop + 30], [x + 4, cTop + depth * 0.9]], 'rgba(3,8,24,0.24)');
      artPoly([[x - w, cBot], [x - w * 0.6, cBot - 35], [x + 12, cBot - depth * 0.55], [x + w * 0.65, cBot - 45], [x + w, cBot]], col);
    }
  }
  const ps = scroll * 0.34;
  for (let i = Math.floor(ps / 235) - 1; i <= Math.ceil((ps + W) / 235); i++) {
    const x = i * 235 - ps + 60, y = cBot + 16;
    artHalo(x, y - 30, 130, i % 2 ? 'rgba(107,49,184,0.2)' : 'rgba(34,154,173,0.17)');
    for (let k = 0; k < 5; k++) artCrystal(x + (k - 2) * 15, y, 18 + hash(i + k) * 14, 35 + hash(i * 8 + k) * 90, i % 2 ? 273 : 184, 0.26, (k - 2) * 0.05);
  }
  // Low mist in the distant chamber.
  const fog = ctx.createLinearGradient(0, mid - 30, 0, cBot);
  fog.addColorStop(0, 'transparent'); fog.addColorStop(1, 'rgba(95,66,148,0.12)');
  ctx.fillStyle = fog; ctx.fillRect(0, mid - 30, W, Math.max(0, cBot - mid + 30));
  for (let i = 0; i < Math.ceil(W / 28); i++) {
    const span = W + 100, x = ((hash(i * 9.1) * span - scroll * 0.4) % span + span) % span - 50;
    const y = cTop + 14 + hash(i * 3.3) * Math.max(1, cBot - cTop - 28), tw = 0.5 + 0.5 * Math.sin(clock * 1.7 + i);
    ctx.fillStyle = `rgba(168,217,243,${0.12 + tw * 0.3})`;
    ctx.beginPath(); ctx.arc(x, y, 0.7 + hash(i) * 1.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function caveEdges(scroll, rail, pulse, yMin, yMax, hue) {
  for (const top of [true, false]) {
    const base = top ? cTop : cBot, sgn = top ? -1 : 1, sd = top ? 1.3 : 4.7, far = top ? yMin : yMax;
    const g = ctx.createLinearGradient(0, base, 0, base + sgn * 140);
    g.addColorStop(0, '#493653'); g.addColorStop(0.28, '#241e38'); g.addColorStop(1, '#090c1b');
    ctx.fillStyle = g; edgeBand(base, sgn, sd, far, scroll); ctx.fill();
    ctx.save(); edgeBand(base, sgn, sd, far, scroll); ctx.clip();
    for (let layer = 0; layer < 4; layer++) {
      ctx.strokeStyle = layer % 2 ? '#403047' : '#34283f'; ctx.lineWidth = 2; ctx.beginPath();
      for (let x = -20; x < W + 20; x += 16) {
        const y = base + sgn * (18 + layer * 21 + edgeN(x + scroll, sd + layer * 4) * 1.7);
        x < 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = Math.floor(scroll / 85) - 1; i <= Math.ceil((scroll + W) / 85); i++) {
      const x = i * 85 - scroll;
      if (hash(i * 4.7 + sd) < 0.57) continue;
      ctx.save(); ctx.translate(x + 30, base + sgn * 12); if (!top) ctx.scale(1, -1);
      for (let k = 0; k < 3; k++) artCrystal((k - 1) * 7, 0, 8 + k * 2, 14 + hash(i + k * 7) * 22, hash(i + sd) > 0.6 ? 185 : hue - 20, 0.65, (k - 1) * 0.12);
      ctx.restore();
    }
    ctx.restore(); edgeRim(base, sgn, sd, scroll, rail, pulse);
  }
}

function rockWall(r, o, hue, pending) {
  const tipY = o.floor ? r.y : r.y + r.h, dir = o.floor ? 1 : -1; // from tip toward base
  const v = f => tipY + dir * f * r.h, cx = r.x + r.w / 2, hw = f => r.w / 2 * taper(f);
  const j = k => hash(o.seed + k) * Math.min(4, r.w * 0.05); // jitter only ever insets
  const fs = [1, 0.8, 0.62, 0.45, 0.28, 0.12];
  const pts = [];
  fs.forEach((f, k) => pts.push([cx - hw(f) + j(k), v(f)]));
  pts.push([cx - hw(0) * 0.55, v(0.015)], [cx + hw(0) * 0.05, v(0)], [cx + hw(0) * 0.6, v(0.025)]);
  fs.slice().reverse().forEach((f, k) => pts.push([cx + hw(f) - j(k + 10), v(f)]));
  const g = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0);
  g.addColorStop(0, '#47315f'); g.addColorStop(0.5, '#271940'); g.addColorStop(1, '#130b22');
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  glow(`hsl(${hue},100%,60%)`, 14); ctx.strokeStyle = `hsl(${hue},100%,${pending ? 78 : 62}%)`; ctx.lineWidth = 2;
  if (pending) ctx.setLineDash([8, 6]);
  ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0;
  // rock strata
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(20,10,35,0.6)'; ctx.lineWidth = 2; ctx.beginPath();
  for (let k = 1; k < 4; k++) { const y = v(0.25 * k + hash(o.seed + 30 + k) * 0.1); ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w, y + (hash(o.seed + 40 + k) - 0.5) * 12); }
  ctx.stroke(); ctx.restore();
  // crystal shards growing out of the tip
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 3; k++) {
    const sxp = cx + (k - 1) * hw(0.15) * 0.55, len = Math.min(r.h * 0.4, 14 + hash(o.seed + 10 + k) * 18), w = 2.5 + hash(o.seed + 20 + k) * 3;
    const y0 = v(Math.min(0.1, 6 / Math.max(r.h, 1)) + 0.02 * k), y1 = y0 + dir * len;
    ctx.fillStyle = `hsla(${hue + k * 15},100%,66%,0.55)`;
    ctx.beginPath(); ctx.moveTo(sxp, y0); ctx.lineTo(sxp + w, (y0 + y1) / 2); ctx.lineTo(sxp, y1); ctx.lineTo(sxp - w, (y0 + y1) / 2); ctx.closePath(); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function boulder(r, o, hue2) {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, rx = r.w / 2, ry = r.h / 2;
  ctx.beginPath();
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * Math.PI * 2 + o.seed, m = 0.88 + hash(o.seed + k) * 0.12;
    const x = cx + Math.cos(a) * rx * m, y = cy + Math.sin(a) * ry * m;
    k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(cx - rx * 0.3, cy - ry * 0.3, 2, cx, cy, Math.max(rx, ry));
  g.addColorStop(0, '#54406c'); g.addColorStop(1, '#1a1028');
  ctx.fillStyle = g; ctx.fill();
  glow(`hsl(${hue2},100%,60%)`, 16); ctx.strokeStyle = `hsl(${hue2},100%,62%)`; ctx.lineWidth = 2; ctx.stroke();
  ctx.shadowBlur = 0; ctx.strokeStyle = `hsla(${hue2},100%,72%,0.75)`; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.5, cy - ry * 0.2); ctx.lineTo(cx, cy + ry * 0.1); ctx.lineTo(cx + rx * 0.4, cy - ry * 0.35);
  ctx.moveTo(cx - rx * 0.1, cy + ry * 0.5); ctx.lineTo(cx + rx * 0.2, cy + ry * 0.15);
  ctx.stroke();
}

function gem(x, y, rr) {
  ctx.save(); ctx.translate(x, y); ctx.scale(0.55 + 0.45 * Math.abs(Math.cos(t * 3 + x * 0.01)), 1);
  glow('hsl(45,100%,60%)', 24); ctx.fillStyle = 'hsl(45,100%,58%)';
  ctx.beginPath(); ctx.moveTo(0, -rr * 1.5); ctx.lineTo(rr * 1.1, -rr * 0.3); ctx.lineTo(0, rr * 1.5); ctx.lineTo(-rr * 1.1, -rr * 0.3); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.moveTo(0, -rr * 1.5); ctx.lineTo(rr * 0.5, -rr * 0.3); ctx.lineTo(0, rr * 0.4); ctx.lineTo(-rr * 0.5, -rr * 0.3); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function ship(p, main, bob) {
  const c = Math.cos(p.rot), fy = (c < 0 ? -1 : 1) * Math.max(0.2, Math.abs(c)); // belly faces the surface you cling to
  ctx.save();
  ctx.translate(PX + PS / 2, p.y + PS / 2 + bob);
  ctx.scale(1 + 0.25 * p.sq, (1 - 0.25 * p.sq) * fy);
  ctx.translate(0, 3);
  ctx.globalCompositeOperation = 'lighter';
  const fl = 8 + Math.random() * 9;
  ctx.fillStyle = 'hsla(30,100%,58%,0.9)';
  ctx.beginPath(); ctx.moveTo(-13, -3); ctx.lineTo(-13 - fl, 1); ctx.lineTo(-13, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'hsla(50,100%,85%,0.95)';
  ctx.beginPath(); ctx.moveTo(-13, -1); ctx.lineTo(-13 - fl * 0.5, 1); ctx.lineTo(-13, 3); ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  glow('#fff', 18); ctx.fillStyle = '#f4f0ff';
  ctx.beginPath(); ctx.moveTo(18, 4); ctx.lineTo(4, -5); ctx.lineTo(-10, -6); ctx.lineTo(-14, 0); ctx.lineTo(-12, 8); ctx.lineTo(10, 9); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = main;
  ctx.beginPath(); ctx.moveTo(-3, -5); ctx.lineTo(-12, -13); ctx.lineTo(-8, -5); ctx.closePath(); ctx.fill();
  ctx.fillRect(-12, 3, 21, 2.5);
  ctx.fillStyle = '#140b24'; ctx.beginPath(); ctx.ellipse(5, -1, 5, 3.2, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = main; ctx.beginPath(); ctx.ellipse(6.5, -2, 2, 1.1, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ===== shared helpers =====
function spikePath(r, o) {
  const tipY = o.floor ? r.y : r.y + r.h, dir = o.floor ? 1 : -1;
  const v = f => tipY + dir * f * r.h, cx = r.x + r.w / 2, hw = f => r.w / 2 * taper(f);
  const j = k => hash(o.seed + k) * Math.min(4, r.w * 0.05);
  const fs = [1, 0.8, 0.62, 0.45, 0.28, 0.12], pts = [];
  fs.forEach((f, k) => pts.push([cx - hw(f) + j(k), v(f)]));
  pts.push([cx - hw(0) * 0.55, v(0.015)], [cx + hw(0) * 0.05, v(0)], [cx + hw(0) * 0.6, v(0.025)]);
  fs.slice().reverse().forEach((f, k) => pts.push([cx + hw(f) - j(k + 10), v(f)]));
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
  return { v, cx, hw, dir };
}
function flipXform(p, sq = 0.25) {
  const c = Math.cos(p.rot), fy = (c < 0 ? -1 : 1) * Math.max(0.2, Math.abs(c));
  ctx.save();
  ctx.translate(PX + PS / 2, p.y + PS / 2);
  ctx.scale(1 + sq * p.sq, (1 - sq * p.sq) * fy);
}
function edgeBand(base, sgn, sd, far, scroll) {
  ctx.beginPath(); ctx.moveTo(-10, far);
  for (let x = -10; x <= W + 10; x += 10) ctx.lineTo(x, base + sgn * edgeN(x + scroll, sd));
  ctx.lineTo(W + 10, far); ctx.closePath();
}
function edgeRim(base, sgn, sd, scroll, rail, pulse) {
  glow(rail, 12 + 18 * pulse); ctx.strokeStyle = rail; ctx.lineWidth = 2 + 1.5 * pulse + 3 * orbFlash;
  ctx.beginPath();
  for (let x = -10; x <= W + 10; x += 10) { const y = base + sgn * edgeN(x + scroll, sd); x < 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  ctx.stroke(); ctx.shadowBlur = 0;
}

// ===== DEEP SEA =====
// Deep Sea is a continuous panorama behind the glass. Only the pressure
// seals follow the collision rails. All scenery uses the stage clock or hash,
// never the obstacle stream. Distances below are in 600-high world units.
function seaGradient(y, end, ...stops) {
  const g = ctx.createLinearGradient(0,y,0,end);
  for (const [p,c] of stops) g.addColorStop(p,c);
  return g;
}
function seaOval(x,y,w,h,fill,angle=0) {
  ctx.beginPath(); ctx.ellipse(x,y,w,h,angle,0,Math.PI*2);
  ctx.fillStyle=fill; ctx.fill();
}
function seaLine(color,width) {
  ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke();
}
function seaBloom(x,y,rx,ry,color) {
  ctx.save(); ctx.translate(x,y); ctx.scale(1,ry/rx);
  const g=ctx.createRadialGradient(0,0,0,0,0,rx);
  g.addColorStop(0,color); g.addColorStop(1,'rgba(30,155,192,0)');
  ctx.fillStyle=g; ctx.fillRect(-rx,-rx,rx*2,rx*2); ctx.restore();
}

// A humpback and calf. One continuous moving outline connects the back,
// caudal peduncle and flukes, with the long pectoral fins out of phase.
function seaWhale(x,y,size,clock,calf=false) {
  const beat=clock*1.42, tail=29*Math.sin(beat), fin=14*Math.sin(beat-.95);
  ctx.save(); ctx.translate(x,y); ctx.scale(size,size);
  ctx.rotate(.038*Math.sin(beat-.6)+.035);
  ctx.globalAlpha=calf ? .68 : .92;
  ctx.fillStyle='#0b4260';
  ctx.beginPath(); ctx.moveTo(-85,16); ctx.quadraticCurveTo(-26,100,32,102);
  ctx.quadraticCurveTo(24,82,-30,23); ctx.fill();
  // The tail twists through the stroke.
  ctx.save(); ctx.translate(209,tail-23); ctx.rotate(.16*Math.cos(beat));
  ctx.beginPath(); ctx.moveTo(-7,0); ctx.quadraticCurveTo(17,-37,69,-44);
  ctx.quadraticCurveTo(52,-19,28,-5); ctx.quadraticCurveTo(38,2,77,13);
  ctx.quadraticCurveTo(28,25,-7,5); ctx.closePath(); ctx.fillStyle='#0a435f'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(1,-5); ctx.quadraticCurveTo(22,-35,68,-44); seaLine('#629da8',1.7);
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(-228,-3);
  ctx.bezierCurveTo(-212,-28,-138,-40,-97,-43);
  ctx.bezierCurveTo(-33,-51,45,-39,84,-34);
  ctx.quadraticCurveTo(100,-33,115,-47); ctx.quadraticCurveTo(110,-34,126,-29);
  ctx.bezierCurveTo(163,-18,191,tail-25,214,tail-26);
  ctx.lineTo(214,tail-18);
  ctx.bezierCurveTo(155,tail-11,136,24,37,37);
  ctx.bezierCurveTo(-56,54,-121,65,-188,30);
  ctx.quadraticCurveTo(-230,12,-228,-3); ctx.closePath();
  ctx.fillStyle=seaGradient(-50,52,[0,'#438fa6'],[.23,'#13506b'],[.65,'#073351'],[1,'#0e455c']);
  ctx.fill();
  ctx.save(); ctx.clip();
  // Pleated underside and the line of the jaw.
  ctx.beginPath(); ctx.moveTo(-228,0);
  ctx.bezierCurveTo(-188,-11,-142,-10,-106,9);
  ctx.bezierCurveTo(-61,33,10,42,153,10); ctx.lineTo(172,85); ctx.lineTo(-230,80); ctx.fillStyle='#76a8ae'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-228,1); ctx.bezierCurveTo(-179,-13,-134,-4,-104,9);
  seaLine('#052f48',3.8);
  for (let j=0; j<6; j++) {
    ctx.beginPath(); ctx.moveTo(-222+j*14,4-j*.65);
    ctx.quadraticCurveTo(-162+j*11,48-j*3,-55+j*19,58-j*2);
    seaLine('rgba(8,61,86,.46)',1.8);
  }
  for (let j=0; j<(liteFX?16:41); j++) {
    const sx=-214+hash(j*3.2)*365, sy=-30+hash(j*1.8)*37;
    seaOval(sx,sy,1+hash(j)*3,.9,'rgba(168,229,223,.19)',-.12);
  }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(-226,-5); ctx.bezierCurveTo(-197,-39,-40,-58,81,-34);
  seaLine('rgba(162,241,230,.52)',2.1);
  for (let j=0; j<8; j++) seaOval(-214+j*11,-13-Math.sqrt(j)*8,2.5,1.9,'#5794a2');
  seaOval(-99,5,5.4,3.6,'#001f34'); seaOval(-100,4,1.5,1,'#b9dfe3');
  ctx.beginPath(); ctx.moveTo(-63,14);
  ctx.bezierCurveTo(-48,49,32,110+fin,97,106+fin);
  ctx.bezierCurveTo(78,85+fin,21,66+fin,-12,26);
  ctx.quadraticCurveTo(-32,8,-63,14);
  ctx.fillStyle=seaGradient(12,110+fin,[0,'#0f3b56'],[.64,'#3a7285'],[1,'#9bc5c0']); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-62,17); ctx.bezierCurveTo(-35,62,38,111+fin,96,106+fin);
  seaLine('#96bdbe',2.5);
  for(let j=0;j<5;j++) seaOval(14+j*13,67+j*7+fin*.8,4,1.5,'#8eb1ae',.54);
  ctx.restore();
}

function seaShark(x,y,s,clock) {
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s); ctx.fillStyle='#073854';
  ctx.beginPath(); ctx.moveTo(-88,0); ctx.quadraticCurveTo(-64,-16,-20,-15);
  ctx.quadraticCurveTo(-12,-30,6,-39); ctx.quadraticCurveTo(2,-26,12,-13);
  ctx.quadraticCurveTo(39,-7,74,-3);ctx.lineTo(75,4);
  ctx.lineTo(63,3); ctx.lineTo(7,12); ctx.lineTo(0,29); ctx.lineTo(-25,13);
  ctx.quadraticCurveTo(-68,12,-88,0); ctx.fill();
  ctx.save(); ctx.translate(73,0); ctx.rotate(.17*Math.sin(clock*3));
  artPoly([[-5,0],[29,-31],[20,0],[30,25]],'#073854'); ctx.restore();
  ctx.beginPath(); ctx.moveTo(-82,2); ctx.quadraticCurveTo(-58,5,-33,10); seaLine('#41778a',3);
  ctx.restore();
}

// Corroded survey vessel. A list, broken rigging, corals and one leaking
// cabin window tell the story without adding text to the playfield.
function seaWreck(x,y,s,clock) {
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s); ctx.rotate(-.155);
  ctx.lineCap='round';
  for (const [mast,height] of [[-153,122],[114,170]]) {
    ctx.beginPath(); ctx.moveTo(mast,0); ctx.lineTo(mast-13,-height);
    ctx.moveTo(mast-38,-height*.72); ctx.lineTo(mast+19,-height*.72);
    seaLine('#103d50',5);
    ctx.beginPath(); ctx.moveTo(mast-106,0); ctx.quadraticCurveTo(mast-36,-33,mast-13,-height);
    ctx.quadraticCurveTo(mast+15,-50,mast+98,0); seaLine('#1c5060',1.8);
  }
  ctx.beginPath(); ctx.moveTo(-165,-107); ctx.quadraticCurveTo(3,-33,102,-157); seaLine('#215566',1.4);
  artPoly([[102,-170],[126,-171],[117,-164],[135,-158],[103,-156]],'#706069');
  ctx.save(); ctx.translate(-72,-46); ctx.rotate(-.29);
  ctx.fillStyle='#294958'; ctx.fillRect(-21,-67,42,75);
  ctx.fillStyle='#784c52'; ctx.fillRect(-21,-43,42,19);
  ctx.fillStyle='#11394b'; ctx.fillRect(-25,-70,50,10); ctx.restore();
  ctx.fillStyle='#2d5661'; ctx.fillRect(-133,-44,217,53); ctx.fillRect(-32,-78,101,48);
  ctx.fillStyle='#6a8280'; ctx.fillRect(-146,-46,239,5); ctx.fillRect(-39,-80,119,5);
  for (let j=0; j<12; j++) {
    ctx.fillStyle='#082f43'; ctx.fillRect(-121+j*17,-33,10,14);
    if(j<5) ctx.fillRect(-23+j*18,-69,12,14);
  }
  ctx.fillStyle='#97e6db'; ctx.fillRect(49,-68,11,12);
  seaBloom(54,-62,45,36,'rgba(97,255,227,.46)');
  ctx.beginPath(); ctx.moveTo(-250,-8); ctx.lineTo(-90,-2); ctx.lineTo(-61,19);
  ctx.lineTo(-55,2); ctx.lineTo(119,-4); ctx.lineTo(238,-36);
  ctx.quadraticCurveTo(224,48,161,78); ctx.lineTo(-202,82); ctx.closePath();
  ctx.fillStyle=seaGradient(-25,76,[0,'#295768'],[.5,'#143949'],[1,'#082235']); ctx.fill();
  seaLine('#385b66',2);
  ctx.beginPath();ctx.moveTo(-218,34);ctx.quadraticCurveTo(160,55,224,3);seaLine('#754752',6);
  for(let i=0;i<15;i++)seaOval(-199+i*27,15-Math.max(i-10,0)*4,4,4,'#072337');
  for (const [dx,dy,a] of [[-189,-8,27],[150,-12,35],[72,-78,18],[-131,-43,21]]) {
    artCoral(dx,dy,a,dx,'#3b7a76',.8);
  }
  ctx.restore();
  if (!settings.reducedMotion) for(let j=0;j<8;j++){
    const phase=(clock*.22+j/8)%1;
    seaOval(x+s*(44+9*Math.sin(phase*11)+phase*35),y-s*(74+phase*97),1.4,1.9,'rgba(137,235,227,.37)');
  }
}

function seaSchool(x,y,s,clock,seed) {
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
  for(let i=0;i<(liteFX?8:17);i++){
    const u=hash(seed+i*2.8), vx=u*192;
    const vy=(hash(i*7.67+seed)-.5)*(35+u*58)+6*Math.sin(clock*2+u*4+i);
    const len=4+hash(i+seed)*4, color=i%4 ? '#0b4358' : '#438590';
    seaOval(vx,vy,len,len*.42,color);
    const flap=1.5+Math.sin(clock*6+i)*.32;
    artPoly([[vx+len*.63,vy],[vx+len*flap,vy-3.9],[vx+len*flap,vy+3.9]],color);
    if(!liteFX)seaOval(vx-1,vy-1,len*.68,.7,'rgba(176,231,209,.44)');
  }
  ctx.restore();
}

// In the twilight zone, the bright plankton reveal a giant ray banking
// away into the blue. Only the distant silhouette crosses the travel lane.
function seaRay(x,y,s,clock) {
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s); ctx.rotate(-.16);
  const wing=38*Math.sin(clock*1.74), bank=12*Math.cos(clock*.9);
  ctx.beginPath(); ctx.moveTo(27,0);ctx.quadraticCurveTo(124,22,211,6+wing*.24);seaLine('#082535',3);
  ctx.beginPath(); ctx.moveTo(-83,-7);
  ctx.bezierCurveTo(-25,-15,12,-82+bank,105,-88+wing);
  ctx.bezierCurveTo(62,-60+wing,75,-6,38,2);
  ctx.bezierCurveTo(71,21,54,73+wing,89,112+wing);
  ctx.bezierCurveTo(14,94+bank,-25,18,-83,10);
  ctx.bezierCurveTo(-124,21,-114,3,-105,3);ctx.quadraticCurveTo(-76,14,-78,0);
  ctx.quadraticCurveTo(-74,-7,-100,-9);ctx.quadraticCurveTo(-124,-17,-83,-7);
  ctx.fillStyle=seaGradient(-85,107,[0,'#1d657b'],[.48,'#081933'],[.7,'#0a2e46'],[1,'#23637a']);
  ctx.fill();seaLine('rgba(95,203,210,.46)',1.3);
  ctx.clip();
  for(let j=0;j<(liteFX?28:66);j++){
    const u=hash(j*5.8),v=hash(j*3.5)-.5;
    seaOval(-63+u*139,v*(27+u*149)+wing*u*.42,1+hash(j)*1.4,1,'#548c99');
  }
  ctx.restore();
}

function seaGarden(x,y,seed,deep) {
  // Anchor the flora in irregular ledges of porous basalt.
  const n=hash(seed*6.7),r=18+n*23;
  for(let k=0;k<3;k++){
    const px=x+30*k,py=y+hash(k+seed)*9;
    seaOval(px,py,r,13+k,'#092937');
    seaOval(px,py-5,r*.8,6,'#10404a');
  }
  if(n>.52){
    for(let k=0;k<6;k++){
      const px=x+24+k*5, py=y-7-hash(seed*5+k)*19;
      ctx.beginPath();ctx.moveTo(px+2,y+4);ctx.lineTo(px,py);
      seaLine(k%2?'#505377':'#6b456f',5);
      seaOval(px,py,3,1.6,deep>.4?'#83faea':'#c87b92');
    }
  }
  if(deep>.35 && n>.3)seaBloom(x+34,y-18,55,42,'rgba(88,255,230,'+(deep-.35)*.43+')');
}

// Three scales of reef move independently. The near edge is kept below
// the lane, so even brightly coloured fans cannot be mistaken for hazards.
function seaShelf(w,h,scroll,layer,clock,deep) {
  const step=[275,180,138][layer], pan=scroll*[.044,.132,.35][layer];
  const base=h*[.70,.84,.96][layer], amp=Math.min(550,h)*[.31,.18,.088][layer];
  const height=i=>base-amp*(hash(i*5.74+layer*3)+.25*Math.sin(i*1.45));
  const fill=seaGradient(base-amp*1.25,h,[0,['#0f5469','#093f55','#06313f'][layer]],[1,'#021121']);
  ctx.save(); ctx.globalAlpha=layer===0 ? .51 : layer===1 ? .85 : 1;
  for(let i=Math.floor(pan/step)-1;i<=(pan+w)/step+1;i++){
    const x=i*step-pan,y=height(i),ny=height(i+1),d=step;
    artPoly([[x-1,h+1],[x-1,y],[x+d*.17,y-12],[x+d*.32,y+2],[x+d*.45,y+37],
      [x+d*.68,ny+10],[x+d*.77,ny-9],[x+d,ny],[x+d,h+1]],fill);
    artPoly([[x,y],[x+d*.17,y-12],[x+d*.32,y+2],[x+d*.21,y+5],[x+d*.08,y+21]],'rgba(95,209,184,.12)');
    if(layer===0) continue;
    const seed=hash(i*8.92+layer*4);
    const fan=layer===1 ? '#196371' : ['#b65c72','#4bb3a6','#80588b','#d18b65'][Math.floor(seed*4)];
    const size=(layer===1 ? 38 : 18)+Math.floor(seed*5)*6;
    if(layer===2)seaGarden(x+19,y+10,i,deep);
    if(layer===1 || seed>.27)artCoral(x+19,y+5,size,i,fan,layer===1?.75:.96);
    if(layer===2) {
      artCoral(x+47,y+17,size*.62,i+1,'#397c84');
      // Staggered table corals with luminous lips in the deep water.
      for(let j=0;j<1+Math.floor(4*hash(i*1.7));j++){
        const bx=x+10+j*14,by=y+18+(j%2)*12,len=10+hash(i*9+j)*15;
        seaOval(bx,by,len,6,'#0b414e',-.14);
        seaOval(bx,by-3,len,3,j%2?'#537376':'#3a696d',-.14);
        if(deep>.15)seaOval(bx,by-5,len*.86,1,'rgba(88,255,227,'+deep*.82+')',-.14);
      }
    }
    if(seed<.18)continue;
    const count=liteFX ? 2 : 3+Math.floor(4*hash(i*7.4));
    for(let j=0;j<count;j++){
      const bx=x+d*.74+j*5, by=ny+18, len=(layer===2 ? 17+seed*40 : 55)+hash(i*7+j)*50;
      const sway=12*Math.sin(clock*.87+i+.52*j),tip=bx+sway+(j-2)*7;
      ctx.beginPath(); ctx.moveTo(bx,by);
      ctx.bezierCurveTo(bx-13,by-len*.47,tip+10,by-len*.7,tip,by-len);
      ctx.bezierCurveTo(tip+20,by-len*.74,bx-4,by-len*.51,bx+5,by);
      ctx.fillStyle=layer===2 ? (j%2 ? '#166b64':'#228583') : '#125566';ctx.fill();
    }
    seaOval(x+d*.74+8,ny+18,27,9,layer===2?'#0a3440':'#0b384d');
  }
  ctx.restore();
}

function seaSurface(w,h,scroll,clock,deep) {
  const sun=w*.36, top=seaGradient(0,h,[0,'#6de3d8'],[.09,'#129cae'],[.34,'#086484'],[.66,'#063854'],[1,'#03172c']);
  ctx.fillStyle=top;ctx.fillRect(-8,-8,w+16,h+16);
  seaBloom(sun,-8,w*.44,h*.62,'rgba(184,255,230,.63)');
  const shade=seaGradient(0,h,[0,'#113c63'],[.27,'#0b2a53'],[.7,'#0b1939'],[1,'#03091a']);
  ctx.save();ctx.globalAlpha=deep*.91;ctx.fillStyle=shade;ctx.fillRect(-8,-8,w+16,h+16);
  ctx.globalAlpha=1-deep*.85;
  // Broken light on the surface and soft shafts through suspended silt.
  for(let k=0;k<(liteFX?3:6);k++){
    const drift=scroll*(.018+k*.006),step=94+k*11;
    ctx.beginPath();
    for(let i=Math.floor(drift/step)-1;i<=(drift+w)/step+1;i++){
      const x=i*step-drift, y=6+k*7+hash(i*2.3+k)*6+2*Math.sin(clock*.6+k+i);
      ctx.moveTo(x,y);ctx.bezierCurveTo(x+step*.28,y+7,x+step*.58,y-5,x+step,y);
    }
    seaLine('rgba(187,255,238,'+(.30-.042*k)+')',3.8-.45*k);
  }
  // Rippling fragments of reflected sky, seen from below.
  if(!liteFX){
    ctx.beginPath();
    for(let i=1;i<120;i++){
      const x=(hash(i)*w+Math.sin(i+clock*.68)*9),y=2+hash(3*i)*44;
      ctx.moveTo(x,y);ctx.quadraticCurveTo(x+14,y-2,x+40*hash(i*7),y+1);
    }
    seaLine('rgba(213,255,240,.34)',1.4);
  }
  const ray=seaGradient(0,h*.84,[0,'rgba(184,255,236,.19)'],[.42,'rgba(119,236,236,.072)'],[1,'rgba(67,190,216,0)']);
  for(let i=0;i<(liteFX?10:19);i++) {
    const x=hash(i*7.75)*w+Math.sin(clock*.36+i)*18;
    const dx=(x-sun)*.53-74, a=hash(i*17.1)*41+3;
    artPoly([[x,0],[x+a,0],[x+dx+a*3,h*.84],[x+dx-23,h*.84]],ray);
  }
  ctx.restore();
}

function seaPanorama(scroll) {
  // Cancel the rotated track transform for wildlife in portrait mode.
  ctx.save();
  if(vertical) ctx.transform(0,1,1,0,0,0);
  const w=vertical?H:W, h=vertical?W:H;
  const age=settings.reducedMotion ? 2 : Math.max(0,t-stageT0);
  const clock=settings.reducedMotion ? 0 : age;
  const deep=clamp01((age-5)/12), size=Math.min(1.2,w/955,h/520);
  seaSurface(w,h,scroll,clock,deep);
  seaShelf(w,h,scroll,0,clock,deep);
  // One crossing per visit. A faster school precedes the mother and calf.
  const crossing=(w+620*size)/15;
  const whaleX=w*.80-age*crossing*.8;
  if(whaleX+470*size>0) {
    const y=h*.37+Math.sin(clock*.64)*14;
    seaWhale(whaleX+202*size,y+84*size,size*.42,clock+.64,true);
    seaWhale(whaleX,y,size,clock);
  }
  if(age>4) {
    const wreckX=w*1.34-(age-4)*(w+540*size)/15;
    if(wreckX<w+300*size && wreckX>-300*size)seaWreck(wreckX,h*.746,size,clock);
  }
  if(age>11) {
    const rx=w+200-(age-11)*(w+490)/12;
    if(rx>-280)seaRay(rx,h*.405+17*Math.sin(age*.61),size,clock);
  }
  const sharkX=w*.57-age*(w+300)/14;
  if(sharkX>-125)seaShark(sharkX,h*.25+10*Math.cos(clock*.7),Math.min(1,w/810)*.74,clock);
  seaShelf(w,h,scroll,1,clock,deep);
  const span=w+460;
  for(let k=0;k<(liteFX?2:3);k++){
    const x=((w*(.39+k*.41)-age*(65+12*k))%span+span)%span-210;
    seaSchool(x,h*(.26+k*.157)+Math.cos(clock*.6+k)*21,k===1?.59:.83,clock,k*4+1);
  }
  // A broad veil puts the distant silhouettes behind the glass.
  ctx.fillStyle='rgba(2,25,49,'+(.08+deep*.16)+')';ctx.fillRect(0,0,w,h);
  if(deep>.1){
    for(let k=0;k<5;k++){
      const x=((k*387-scroll*.14)%(w+340)+w+340)%(w+340)-170;
      seaBloom(x,h*.83,137,164,'rgba(31,200,202,'+deep*.24+')');
    }
  }
  seaShelf(w,h,scroll,2,clock,deep);
  for(let i=0;i<Math.ceil(w/(liteFX?22:11));i++){
    const x=((hash(i*3.17)*(w+24)-scroll*.25)%(w+24)+w+24)%(w+24)-12;
    const y=h-((hash(i*9.1)*h+clock*(8+hash(i)*13))%h);
    ctx.fillStyle=deep>.55?'rgba(112,251,230,.49)':'rgba(185,252,239,.38)';
    ctx.fillRect(x,y,i%3?1.5:2.7,1.5);
  }
  ctx.restore();
}

// Two laminated edges, bolted compression collars and interrupted reflected
// highlights. All solid decoration stays outside the exact landing lines.
function seaGlass(scroll,rail,pulse) {
  const h=cBot-cTop, radius=h*.5, mid=(cTop+cBot)*.5;
  const open=clamp01((h-65)/166), pitch=PPB*2.5, offset=(scroll+91)%pitch;
  const pressure=clamp01((220-h)/145);
  const recharge=orbFeedback && !orbFeedback.full && !settings.reducedMotion ? orbFlash : 0;
  const lamp=recharge>.05 ? '#ffe3a1' : pressure>.4 ? rail : '#76f6f5';
  ctx.save();ctx.shadowBlur=0;
  const lens=seaGradient(cTop,cBot,[0,'#03152cb3'],[.04,'#041d3570'],[.15,'#0f41643b'],
    [.45,'#0421372e'],[.74,'#04233525'],[.95,'#031c3766'],[1,'#011225c7']);
  ctx.fillStyle=lens;ctx.fillRect(0,cTop,W,h);
  if(open>0){
    ctx.save();ctx.beginPath();ctx.rect(0,cTop+2,W,h-4);ctx.clip();
    const gasket=seaGradient(cTop,cBot,[0,'#041629de'],[.22,'#0b36464a'],[.5,'#0a253420'],[.81,'#0a314345'],[1,'#051526d9']);
    const glint=seaGradient(cTop,cBot,[0,'#e1fffda6'],[.24,'#bdffff34'],[.46,'#bbffff10'],[.77,'#c0ffff32'],[1,'#dcffffbc']);
    const near=seaGradient(cTop,cBot,[0,'#f3ffffaa'],[.19,'#cafafa12'],[.34,'#c4ffff00'],[.74,'#c4ffff00'],[1,'#dfffff8c']);
    ctx.globalAlpha=open;
    for(let x=-offset;x<W+pitch;x+=pitch){
      const r=radius*.44;
      ctx.beginPath();ctx.ellipse(x,mid,r,radius,0,-Math.PI/2,Math.PI/2);seaLine(gasket,22);
      for(const dx of [-11,8]){
        ctx.beginPath();ctx.ellipse(x+dx,mid,r,radius,0,-Math.PI/2,Math.PI/2);seaLine(glint,1.7);
      }
      ctx.beginPath();ctx.ellipse(x,mid,r,radius,0,Math.PI/2,Math.PI*1.5);seaLine(near,3);
      if(!liteFX){
        ctx.beginPath();ctx.ellipse(x-7,mid,r,radius,0,Math.PI/2,Math.PI*1.5);seaLine(near,1);
      }
      for(const d of [-1,1]){
        ctx.save();ctx.translate(x,d===1?cTop:cBot);ctx.scale(1,d);
        const a=d===1 ? .054*h : .045*h, shine=d===1 ? '#ddffff3d' : '#adfffd21';
        artPoly([[49,a],[pitch-56,a],[pitch-73,a+8],[35,a+8]],shine);
        artPoly([[pitch-49,a],[pitch-32,a],[pitch-47,a+8],[pitch-65,a+8]],shine);
        artPoly([[59,a+12],[pitch*.61,a+12],[pitch*.61-7,a+14],[56,a+14]],'#e4ffff26');
        ctx.restore();
      }
    }
    ctx.restore();
  }
  for(const d of [-1,1]){
    ctx.save();ctx.translate(0,d<0?cTop:cBot);ctx.scale(1,d);
    const steel=seaGradient(0,22,[0,'#092237'],[.22,'#4a8491'],[.32,'#194058'],[.58,'#091e36'],[.83,'#315c70'],[1,'#071f35']);
    ctx.fillStyle=steel;ctx.fillRect(0,0,W,22);
    ctx.fillStyle='#bafaff68';ctx.fillRect(0,5,W,1);ctx.fillRect(0,17,W,1);
    for(let x=-offset;x<W+pitch;x+=pitch){
      ctx.save();ctx.translate(x,0);
      for(let k=1;k<4;k++){
        const tx=k*pitch/4;
        ctx.fillStyle='#061628';ctx.fillRect(tx-2,3,4,18);
        ctx.fillStyle='#80b1b7';ctx.fillRect(tx+2,3,1,18);
        ctx.fillStyle='#759eaa';ctx.fillRect(tx-10,10,3,3);ctx.fillRect(tx+7,10,3,3);
      }
      artPoly([[-58,3],[-40,33],[-25,39],[25,39],[40,33],[58,3]],'#05172a','#71a8b3',1.4);
      artPoly([[-49,4],[-34,28],[34,28],[49,4]],steel,'#458097',1);
      factoryPanel(-28,6,56,18,'#021929',7,'#4c8794');
      ctx.fillStyle=lamp;
      for(let k=-2;k<=2;k++)ctx.fillRect(k*8-3,12,6,5);
      for(const dx of [-35,35])seaOval(dx,13,2,2,'#a7c9d1');
      if(!liteFX)seaBloom(0,15,45,20,recharge>.05?'#ffd57880':'#51f3fb4a');
      ctx.restore();
    }
    glow(rail,8+8*pulse);ctx.fillStyle=rail;ctx.fillRect(0,-1.3,W,3+pulse+2*orbFlash);
    ctx.shadowBlur=0;ctx.fillStyle='#e8ffffb0';ctx.fillRect(0,0,W,1);
    ctx.restore();
  }
  ctx.restore();
}

function seaLamp() {
  ctx.save(); ctx.beginPath();ctx.rect(0,cTop,W,cBot-cTop);ctx.clip();
  ctx.translate(PX+PS-3,player.y+PS/2);
  const light=ctx.createLinearGradient(0,0,168,0);
  light.addColorStop(0,'rgba(255,246,175,.36)'); light.addColorStop(1,'rgba(155,252,242,0)');
  artPoly([[0,-2],[168,-40],[168,40],[0,2]],light);
  ctx.restore();
}

function seaWall(r, o, pending) {
  const sp = spikePath(r, o);
  if (o.floor) { // coral
    const ch = (340 + hash(o.seed + 1) * 50) % 360;
    const g = ctx.createLinearGradient(0, sp.v(1), 0, sp.v(0));
    g.addColorStop(0, `hsl(${ch},55%,28%)`); g.addColorStop(1, `hsl(${ch},85%,58%)`);
    ctx.fillStyle = g; ctx.fill();
    glow(`hsl(${ch},100%,65%)`, 14); ctx.strokeStyle = `hsl(${ch},100%,${pending ? 82 : 70}%)`; ctx.lineWidth = 2;
    if (pending) ctx.setLineDash([8, 6]);
    ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0;
    ctx.fillStyle = `hsla(${(ch + 20) % 360},100%,82%,0.8)`;
    for (let k = 0; k < 9; k++) {
      const f = 0.08 + k * 0.1; if (f > 0.95) break;
      const x = sp.cx + (hash(o.seed + 50 + k) - 0.5) * sp.hw(f) * 1.1;
      ctx.beginPath(); ctx.arc(x, sp.v(f), 2 + hash(o.seed + 60 + k) * 2, 0, Math.PI * 2); ctx.fill();
    }
  } else { // icicle
    const g = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0);
    g.addColorStop(0, 'rgba(235,248,255,0.95)'); g.addColorStop(0.5, 'rgba(150,205,240,0.9)'); g.addColorStop(1, 'rgba(70,130,185,0.9)');
    ctx.fillStyle = g; ctx.fill();
    glow('hsl(195,100%,70%)', 14); ctx.strokeStyle = pending ? '#fff' : 'hsl(195,100%,80%)'; ctx.lineWidth = 2;
    if (pending) ctx.setLineDash([8, 6]);
    ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(sp.cx - sp.hw(0.9) * 0.55, sp.v(0.9)); ctx.lineTo(sp.cx - sp.hw(0.15) * 0.4, sp.v(0.15)); ctx.stroke();
  }
}
function jelly(r, o) {
  const cx = r.x + r.w / 2, top = r.y, bh = r.h * 0.55, h2 = 300 + hash(o.seed) * 40;
  const bw = r.w / 2 * (1 + 0.06 * Math.sin(t * 5 + o.seed));
  glow(`hsl(${h2},100%,65%)`, 18);
  ctx.fillStyle = `hsla(${h2},90%,70%,0.55)`;
  ctx.beginPath(); ctx.ellipse(cx, top + bh, bw, bh, 0, Math.PI, 0);
  for (let k = 0; k < 4; k++) { const x0 = cx + bw - k * bw / 2; ctx.quadraticCurveTo(x0 - bw / 4, top + bh + 6, x0 - bw / 2, top + bh); }
  ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = `hsla(${h2},100%,88%,0.5)`;
  ctx.beginPath(); ctx.ellipse(cx, top + bh * 0.8, bw * 0.45, bh * 0.35, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = `hsla(${h2},100%,78%,0.75)`; ctx.lineWidth = 1.8;
  for (let k = 0; k < 4; k++) {
    const x0 = cx - bw * 0.6 + k * bw * 0.4;
    ctx.beginPath(); ctx.moveTo(x0, top + bh);
    for (let sg = 1; sg <= 6; sg++) ctx.lineTo(x0 + Math.sin(t * 4 + sg * 0.9 + k + o.seed) * 3, top + bh + sg * (r.h - bh) / 6);
    ctx.stroke();
  }
}
function bubble(x,y,rr) {
  // A bright pearl inside the old bubble silhouette, distinct from silt.
  ctx.save();ctx.translate(x,y);
  const r=rr+3;
  glow('#64f8ff',13);
  seaOval(0,0,r,r,'#075479');
  seaLine('#d6ffff',2);
  ctx.shadowBlur=0;
  seaOval(0,0,r*.64,r*.64,'#127e98');
  seaOval(0,0,r*.42,r*.42,'#ffda72');
  seaOval(-1,-1,r*.24,r*.24,'#fffde0');
  seaOval(-r*.48,-r*.54,r*.32,r*.14,'#ffffff',-.67);
  ctx.beginPath();ctx.arc(0,0,r*.79,.16,1.67);seaLine('#68ffff',1.5);
  ctx.restore();
}
function sub(p) {
  flipXform(p); ctx.translate(0, 2);
  ctx.fillStyle = '#c9d2de';
  ctx.beginPath(); ctx.ellipse(-18, 1, 1.8, 1 + 6 * Math.abs(Math.sin(t * 30)), 0, 0, Math.PI * 2); ctx.fill();
  glow('#ffd84a', 14); ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.ellipse(0, 3, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-5, -9, 10, 7); ctx.fillRect(1, -14, 2, 6); ctx.fillRect(1, -14, 6, 2);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0b3a5c'; ctx.strokeStyle = '#d89b00'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(7, 3, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(-3, 3, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(1, -1, 9, 1.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Factory scenery and hazards are vector paths: no external art or image loading.
function factoryPanel(x,y,w,h,fill,radius=5,stroke=null) {
  ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,Math.max(0,Math.min(radius,w/2,h/2)));else ctx.rect(x,y,w,h);
  ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
}
function factoryGear(x,y,rx,ry,angle,teeth=12,bright=false) {
  if(rx<=0||ry<=0)return;
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);ctx.rotate(angle);
  const g=ctx.createLinearGradient(-1,-1,1,1);
  g.addColorStop(0,bright?'#edbd79':'#585247');g.addColorStop(.48,bright?'#aa6b3c':'#343c39');g.addColorStop(1,bright?'#704125':'#202c2e');
  ctx.beginPath();
  for(let i=0;i<teeth;i++)for(let k=0;k<4;k++){
    const a=(i+[0,.14,.66,.8][k])*Math.PI*2/teeth,r=k===0||k===3?.84:1;
    const xx=Math.cos(a)*r,yy=Math.sin(a)*r;i||k?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);
  }
  ctx.closePath();ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=bright?'#ffdda1':'#6a6250';ctx.lineWidth=.022;ctx.stroke();
  ctx.fillStyle=bright?'#352b24':'#14282b';ctx.beginPath();ctx.arc(0,0,.68,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=bright?'#ba8650':'#424a3f';ctx.lineWidth=.12;ctx.beginPath();
  for(let i=0;i<6;i++){const a=i*Math.PI/3;ctx.moveTo(Math.cos(a)*.18,Math.sin(a)*.18);ctx.lineTo(Math.cos(a)*.61,Math.sin(a)*.61);}ctx.stroke();
  ctx.fillStyle=bright?'#dbac6c':'#5b5a48';ctx.beginPath();ctx.arc(0,0,.24,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=bright?'#463d31':'#203437';ctx.beginPath();ctx.arc(0,0,.105,0,Math.PI*2);ctx.fill();
  ctx.restore();
}
function factoryBG(scroll) {
  const mid=(cTop+cBot)/2;
  ctx.save();ctx.beginPath();ctx.rect(0,cTop,W,cBot-cTop);ctx.clip();
  const bg=ctx.createLinearGradient(0,cTop,0,cBot);
  bg.addColorStop(0,'#10272c');bg.addColorStop(.55,'#192e30');bg.addColorStop(1,'#282c29');ctx.fillStyle=bg;ctx.fillRect(0,cTop,W,cBot-cTop);
  const clock=settings.reducedMotion?0:t,far=scroll*.16,near=scroll*.38;
  // A far engine bank: soft furnace light and slow, enormous interlocking gears.
  for(let i=Math.floor(far/340)-1;i<=Math.ceil((far+W)/340);i++){
    const x=i*340-far+135,rr=108+hash(i*3.1)*28;
    artHalo(x,mid+65,190,'rgba(228,124,48,0.09)');
    ctx.save();ctx.globalAlpha=.42;factoryGear(x,mid+15,rr,rr,clock*.08+i,18);factoryGear(x+rr+55,mid-65,66,66,-clock*.14+i,12);ctx.restore();
    ctx.strokeStyle='#203334';ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(x-125,cTop);ctx.lineTo(x-125,cBot);ctx.stroke();
    ctx.strokeStyle='rgba(128,106,73,0.17)';ctx.lineWidth=2;ctx.stroke();
  }
  for(let i=Math.floor(near/300)-1;i<=Math.ceil((near+W)/300);i++){
    const x=i*300-near+20,boilerY=mid-115;
    // Riveted copper boilers and furnace grilles, deliberately softer than hazards.
    const metal=ctx.createLinearGradient(x,0,x+94,0);metal.addColorStop(0,'#263b3b');metal.addColorStop(.4,'#4d493a');metal.addColorStop(1,'#263738');
    factoryPanel(x,boilerY,94,220,metal,18,'#56513c');
    factoryPanel(x+12,boilerY+80,70,93,'#162528',7,'#60543a');
    const furnace=ctx.createLinearGradient(0,boilerY+84,0,boilerY+168);furnace.addColorStop(0,'#554331');furnace.addColorStop(.75,'#9a6135');furnace.addColorStop(1,'#b27942');
    ctx.fillStyle=furnace;ctx.fillRect(x+18,boilerY+86,58,80);
    ctx.fillStyle='#263336';for(let k=0;k<6;k++)ctx.fillRect(x+20+k*10,boilerY+84,5,86);
    for(const bx of [x+8,x+86])for(let y=boilerY+25;y<boilerY+205;y+=34){ctx.fillStyle='#77705a';ctx.beginPath();ctx.arc(bx,y,1.5,0,Math.PI*2);ctx.fill();}
    // Pressure gauge and bent pipework.
    ctx.fillStyle='#26383a';ctx.strokeStyle='#72684c';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x+47,boilerY+38,19,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.strokeStyle='#b99a63';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+47,boilerY+38);ctx.lineTo(x+54,boilerY+27);ctx.stroke();
    ctx.strokeStyle='#475147';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(x+94,boilerY+42);ctx.lineTo(x+126,boilerY+42);ctx.quadraticCurveTo(x+139,boilerY+42,x+139,boilerY+57);ctx.lineTo(x+139,cBot+10);ctx.stroke();
    ctx.strokeStyle='#8a7753';ctx.lineWidth=2;ctx.stroke();
    ctx.save();ctx.globalAlpha=.5;factoryGear(x+202,mid+55,55,55,-clock*.3+i,12);ctx.restore();
    // Steam drifts from distant vents; it never hides an obstacle silhouette.
    const life=(clock*.16+hash(i))%1;
    ctx.fillStyle=`rgba(159,187,178,${.06*(1-life)})`;
    for(let k=0;k<3;k++){ctx.beginPath();ctx.ellipse(x+140+Math.sin(clock*.45+i)*8+k*7,boilerY+30-life*65-k*10,13+life*17,6+life*10,0,0,Math.PI*2);ctx.fill();}
  }
  // Fine suspended motes, quieter than the bright collectible cells.
  for(let i=0;i<Math.ceil(W/55);i++){
    const span=W+80,x=((hash(i*4.7)*span-scroll*.24)%span+span)%span-40,y=cTop+hash(i*7.9)*(cBot-cTop);
    ctx.fillStyle='rgba(223,191,129,0.22)';ctx.fillRect(x,y,1,1);
  }
  ctx.restore();
}
function factoryEdges(scroll,rail,pulse,yMin,yMax) {
  for(const top of [true,false]){
    const base=top?cTop:cBot,sign=top?-1:1,far=top?yMin:yMax;
    const g=ctx.createLinearGradient(0,base,0,base+sign*95);g.addColorStop(0,'#716047');g.addColorStop(.14,'#303c3c');g.addColorStop(.6,'#14272c');g.addColorStop(1,'#0a1920');
    ctx.fillStyle=g;ctx.fillRect(0,Math.min(base,far),W,Math.abs(far-base));
    ctx.save();ctx.beginPath();ctx.rect(0,Math.min(base,far),W,Math.abs(far-base));ctx.clip();
    // Moving conveyor pads, bolted support plates, and inset warning paint.
    for(let i=Math.floor(scroll/48)-1;i<=Math.ceil((scroll+W)/48);i++){
      const x=i*48-scroll;
      factoryPanel(x+3,base+sign*22-6,41,12,'#394847',2,'#6b6a53');
      ctx.fillStyle='#aa8960';ctx.beginPath();ctx.arc(x+11,base+sign*23,2,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(x+36,base+sign*23,2,0,Math.PI*2);ctx.fill();
      artPoly([[x,base+sign*42],[x+13,base+sign*42],[x+28,base+sign*59],[x+15,base+sign*59]],'#89713d');
      ctx.strokeStyle='#182b30';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,base+sign*72);ctx.lineTo(x+46,base+sign*72);ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle='#c89e61';ctx.fillRect(0,base+(top?-7:3),W,4);
    glow(rail,10+12*pulse);ctx.strokeStyle=rail;ctx.lineWidth=2.5+1.5*pulse+2*orbFlash;
    ctx.beginPath();ctx.moveTo(0,base);ctx.lineTo(W,base);ctx.stroke();ctx.shadowBlur=0;
  }
}
function factoryWall(r,o,pending) {
  ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.w,r.h);ctx.clip();
  ctx.translate(r.x+r.w/2,o.floor?r.y+r.h:r.y);if(o.floor)ctx.scale(1,-1);
  const w=r.w,h=r.h,body=ctx.createLinearGradient(-w/2,0,w/2,0);
  body.addColorStop(0,'#956744');body.addColorStop(.13,'#465352');body.addColorStop(.5,'#263a3d');body.addColorStop(.86,'#53605a');body.addColorStop(1,'#ad7b4c');
  ctx.fillStyle=body;ctx.fillRect(-w/2,0,w,h);
  ctx.fillStyle='#15282d';ctx.fillRect(-w*.32,8,w*.64,Math.max(0,h-30));
  for(const side of [-1,1]){
    const xx=side*w*.22-w*.065,g=ctx.createLinearGradient(xx,0,xx+w*.13,0);g.addColorStop(0,'#747f76');g.addColorStop(.5,'#d1c4a0');g.addColorStop(1,'#66756e');
    ctx.fillStyle=g;ctx.fillRect(xx,0,w*.13,Math.max(0,h-17));
    for(let y=12;y<h-25;y+=19){ctx.fillStyle='#4c5a54';ctx.fillRect(xx,y,w*.13,2);}
  }
  const head=Math.min(29,h*.24),tip=ctx.createLinearGradient(0,h-head,0,h);tip.addColorStop(0,'#bd965f');tip.addColorStop(.25,'#f0c380');tip.addColorStop(1,'#735137');
  ctx.fillStyle=tip;ctx.fillRect(-w/2,h-head,w,head);
  ctx.save();ctx.beginPath();ctx.rect(-w/2,h-head+5,w,Math.max(2,head-11));ctx.clip();ctx.fillStyle='#2e3430';
  for(let x=-w/2-20;x<w/2+20;x+=18)artPoly([[x,h-head+4],[x+8,h-head+4],[x+19,h-5],[x+11,h-5]],'#303931');ctx.restore();
  ctx.fillStyle='#d1d4bb';ctx.fillRect(-w/2+3,h-3,w-6,2);
  for(const x of [-w/2+5,w/2-5]){ctx.fillStyle='#e1bd7d';ctx.beginPath();ctx.arc(x,6,1.8,0,Math.PI*2);ctx.fill();}
  ctx.restore();
  glow('#f6bd64',12);ctx.strokeStyle=pending?'#fff0bd':'#f3bd74';ctx.lineWidth=2;
  if(pending)ctx.setLineDash([8,6]);ctx.strokeRect(r.x+1,r.y+1,Math.max(0,r.w-2),Math.max(0,r.h-2));ctx.setLineDash([]);ctx.shadowBlur=0;
}
function pistonRow(r,o) {
  // striped housing along the surface, glowing as the next slam nears, and a row of piston heads when out
  const x0=sx(o.b),w=o.wb*PPB,hy=o.floor?cBot:cTop-12,toSlam=PRESS_CYCLE-pressPhase(o),warn=toSlam<PRESS_WARN?1-toSlam/PRESS_WARN:0;
  ctx.save();ctx.beginPath();ctx.rect(x0,hy,w,12);ctx.clip();ctx.fillStyle='#1d2b2d';ctx.fillRect(x0,hy,w,12);
  for(let x=x0-12;x<x0+w;x+=16)artPoly([[x,hy+12],[x+8,hy+12],[x+16,hy],[x+8,hy]],`rgba(${230+25*warn},${170-90*warn},70,${0.55+0.45*warn})`);ctx.restore();
  if(warn>0){glow('#ff7a3c',8+16*warn);ctx.fillStyle=`rgba(255,120,60,${0.35*warn})`;ctx.fillRect(x0,o.floor?cBot-4:cTop,w,4);ctx.shadowBlur=0;
    // red arrows pointing into the corridor, flashing on each countdown beat
    const flash=toSlam<=2?0.5+0.5*Math.cos(Math.PI*2*(toSlam%1)):0.3,d=o.floor?-1:1,ay=o.floor?cBot-10:cTop+10;
    ctx.strokeStyle=`rgba(255,70,50,${(0.35+0.65*flash)*warn})`;ctx.lineWidth=3;ctx.beginPath();
    for(let x=x0+30;x<x0+w-10;x+=90){ctx.moveTo(x-9,ay);ctx.lineTo(x,ay+d*9);ctx.lineTo(x+9,ay);}ctx.stroke();}
  if(r.h<1)return;
  const n=Math.max(1,Math.round(w/46)),sw=w/n;
  for(let k=0;k<n;k++)factoryWall({x:x0+k*sw,w:sw,y:r.y,h:r.h},o,false);
}
function factoryBlock(r,o) {
  ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.w,r.h);ctx.clip();
  factoryPanel(r.x,r.y,r.w,r.h,'#273b3e',4,'#ffc77d');
  const phase=settings.reducedMotion?o.seed:beatPos*.9+o.seed;
  factoryGear(r.x+r.w/2,r.y+r.h/2,r.w*.43,r.h*.43,phase,10,true);
  for(const [x,y] of [[r.x+5,r.y+5],[r.x+r.w-5,r.y+5],[r.x+5,r.y+r.h-5],[r.x+r.w-5,r.y+r.h-5]]){ctx.fillStyle='#dbc18a';ctx.fillRect(x-1,y-1,2,2);}
  ctx.restore();glow('#ffbf68',10);ctx.strokeStyle='#ffd393';ctx.lineWidth=2;ctx.strokeRect(r.x+1,r.y+1,r.w-2,r.h-2);ctx.shadowBlur=0;
}
function energyCell(x,y,rr) {
  ctx.save();ctx.translate(x,y);const r=rr*.8;
  glow('#a5ffc7',20);factoryPanel(-r*.68,-r*1.25,r*1.36,r*2.5,'#9cc1ac',r*.2,'#e2ffe2');ctx.shadowBlur=0;
  factoryPanel(-r*.44,-r*.9,r*.88,r*1.8,'#174a40',1);
  ctx.fillStyle='#8cf5b5';ctx.fillRect(-r*.28,-r*.69,r*.56,r*1.38);
  ctx.fillStyle='#dbbd7c';ctx.fillRect(-r*.33,-r*1.5,r*.66,r*.26);ctx.fillRect(-r*.33,r*1.25,r*.66,r*.22);
  artPoly([[1,-r*.6],[-r*.28,r*.08],[1,r*.02],[-1,r*.62],[r*.3,-r*.14],[0,-r*.08]],'#f5ffe1');ctx.restore();
}
function robotPlayer(p) {
  flipXform(p,.18);const body=ctx.createLinearGradient(-10,-10,10,12);body.addColorStop(0,'#fff2d0');body.addColorStop(.45,'#d6b67b');body.addColorStop(1,'#98673f');
  glow('#c8f4ed',9);factoryPanel(-10,-10,21,21,body,4,'#ffebba');ctx.shadowBlur=0;
  factoryPanel(-7,-7,16,9,'#142d36',2);
  ctx.fillStyle='#8cfff1';ctx.fillRect(0,-5,3,3);ctx.fillRect(5,-5,2,3);
  ctx.strokeStyle='#a9b6a4';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-3,-10);ctx.lineTo(-3,-13);ctx.stroke();
  ctx.fillStyle='#b0ffcf';ctx.beginPath();ctx.arc(-3,-13,1.4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#52635d';ctx.fillRect(-8,10,6,3);ctx.fillRect(4,10,6,3);ctx.fillRect(-13,-1,3,7);
  ctx.fillStyle='#805431';ctx.fillRect(-5,5,11,2);ctx.fillStyle='#a6ffd2';ctx.fillRect(5,3,2,2);ctx.restore();
}


// Themed worlds, all drawn as scalable Canvas paths.
const EXTRA_WORLDS={
 sky:{title:'SKY RUINS',hue:43,edge:'#f2cf88',ink:'#36708b',stone:'#f3e4c4',shade:'#b0b7aa',accent:'#4dabb6',pickup:'Sunstone'},
 jungle:{title:'JUNGLE RUINS',hue:142,edge:'#bbdb78',ink:'#143f30',stone:'#758572',shade:'#334d40',accent:'#d3bd69',pickup:'Amber gem'},
 space:{title:'SPACE STATION',hue:265,edge:'#c8b5ff',ink:'#181731',stone:'#aeb9ce',shade:'#43516f',accent:'#66e3ec',pickup:'Battery core'},
 candy:{title:'CANDY FACTORY',hue:328,edge:'#ffbedc',ink:'#643454',stone:'#ffd2d4',shade:'#ba7698',accent:'#9ce9de',pickup:'Wrapped candy'},
 volcano:{title:'VOLCANO CORE',hue:14,edge:'#ff8a3d',ink:'#120806',stone:'#3b2521',shade:'#1d110e',accent:'#ffb347',pickup:'Fire opal'},
 nightmare:{title:'NIGHTMARE',hue:228,edge:'#6f7fae',ink:'#04050b',stone:'#262a40',shade:'#12141f',accent:'#8fa3e0',pickup:'Wisp'},
 pond:{title:'LILY POND',hue:150,edge:'#c8ef8f',ink:'#0f3a2c',stone:'#6fae5a',shade:'#2f6b45',accent:'#f4a9c6',pickup:'Fly'}
};
function extraLeaf(x,y,w,h,angle,color){ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-w,-h*.2,-w*.65,-h*.9,0,-h);ctx.bezierCurveTo(w*.65,-h*.9,w,-h*.2,0,0);ctx.fill();ctx.restore();}
function extraCloud(x,y,size,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,size,size*.22,0,0,Math.PI*2);ctx.ellipse(x-size*.3,y-size*.12,size*.39,size*.29,0,0,Math.PI*2);ctx.ellipse(x+size*.17,y-size*.2,size*.4,size*.34,0,0,Math.PI*2);ctx.fill();}
function extraSceneClip(){ctx.save();ctx.beginPath();ctx.rect(0,cTop,W,cBot-cTop);ctx.clip();}
function skyBG(scroll){
 const mid=(cTop+cBot)/2;
 extraSceneClip();const g=ctx.createLinearGradient(0,cTop,0,cBot);g.addColorStop(0,'#345c78');g.addColorStop(.55,'#52768c');g.addColorStop(1,'#7b929b');ctx.fillStyle=g;ctx.fillRect(0,cTop,W,cBot-cTop);
 const far=scroll*.12,near=scroll*.31;
 for(let i=Math.floor(far/430)-1;i<=Math.ceil((far+W)/430);i++){
  const x=i*430-far+90;artHalo(x,mid-100,145,'rgba(255,229,170,.13)');ctx.fillStyle='rgba(247,227,177,.24)';ctx.beginPath();ctx.arc(x,mid-100,30,0,Math.PI*2);ctx.fill();
  extraCloud(x+70,mid+60,105,'rgba(215,230,226,.22)');extraCloud(x-100,cTop+58,80,'rgba(217,233,234,.17)');
 }
 for(let i=Math.floor(near/300)-1;i<=Math.ceil((near+W)/300);i++){
  const x=i*300-near+55,y=mid+95+hash(i)*35;
  artPoly([[x-75,y],[x+85,y],[x+43,y+52],[x+5,y+115],[x-33,y+61]],'#607f8c');artPoly([[x+5,y+115],[x+25,y+15],[x+85,y],[x+43,y+52]],'#506f81');
  factoryPanel(x-78,y-9,165,12,'#91a4a2',3);ctx.fillStyle='#748e8a';ctx.fillRect(x-71,y-12,150,4);
  for(const dx of [-48,42]){factoryPanel(x+dx,y-112,16,103,'#839b9e',2);ctx.fillStyle='#6d8b92';ctx.fillRect(x+dx+9,y-108,4,95);factoryPanel(x+dx-5,y-115,26,8,'#9aadaa',2);}
  ctx.strokeStyle='#8fa6a7';ctx.lineWidth=16;ctx.beginPath();ctx.arc(x+5,y-88,45,Math.PI,0);ctx.stroke();
  extraCloud(x+105,y+53,66,'rgba(226,233,218,.25)');
 }
 ctx.restore();
}
function jungleBG(scroll){
 const mid=(cTop+cBot)/2;
 extraSceneClip();const g=ctx.createLinearGradient(0,cTop,0,cBot);g.addColorStop(0,'#092f30');g.addColorStop(.55,'#1c5042');g.addColorStop(1,'#536346');ctx.fillStyle=g;ctx.fillRect(0,cTop,W,cBot-cTop);
 for(let layer=0;layer<2;layer++){
  const s=scroll*(.12+layer*.16),step=180+layer*50;
  for(let i=Math.floor(s/step)-1;i<=Math.ceil((s+W)/step);i++){
   const x=i*step-s,y=mid+85;
   ctx.strokeStyle=layer?'#244e3c':'#17453b';ctx.lineWidth=25+layer*9;ctx.beginPath();ctx.moveTo(x-18,cBot+20);ctx.bezierCurveTo(x+18,y,x-22,cTop+90,x+25,cTop-20);ctx.stroke();
   for(let k=0;k<Math.ceil((cBot-cTop)/55);k++){const yy=cTop+35+k*55;extraLeaf(x,yy,18+layer*10,45+layer*20,k%2?1.05:-1.05,layer?'#356a49':'#23553f');}
   if(layer){factoryPanel(x+75,cBot-115,72,138,'#3c604d',3);ctx.strokeStyle='#54755b';ctx.lineWidth=2;ctx.strokeRect(x+83,cBot-103,56,94);ctx.fillStyle='#7c9463';ctx.fillRect(x+96,cBot-80,6,10);ctx.fillRect(x+123,cBot-80,6,10);}
  }
 }
 for(let i=0;i<5;i++){const x=((i*260-scroll*.08)%(W+260)+(W+260))%(W+260)-100;artPoly([[x,cTop],[x+26,cTop],[x+145,cBot],[x+65,cBot]],'rgba(203,223,147,.055)');}
 const clock=settings.reducedMotion?0:t;
 for(let i=0;i<Math.ceil(W/45);i++){const span=W+70,x=((hash(i*4.7)*span-scroll*.3)%span+span)%span-35,y=cTop+hash(i*8.3)*(cBot-cTop);ctx.fillStyle=`rgba(232,225,143,${.12+.14*(.5+.5*Math.sin(clock+i))})`;ctx.beginPath();ctx.arc(x,y,1.2,0,Math.PI*2);ctx.fill();}
 ctx.restore();
}
function spaceBG(scroll){
 const mid=(cTop+cBot)/2;
 extraSceneClip();const g=ctx.createLinearGradient(0,cTop,0,cBot);g.addColorStop(0,'#100e2a');g.addColorStop(.5,'#0b2036');g.addColorStop(1,'#251e40');ctx.fillStyle=g;ctx.fillRect(0,cTop,W,cBot-cTop);
 const far=scroll*.08,near=scroll*.32,clock=settings.reducedMotion?0:t;
 for(let i=0;i<Math.ceil(W/14);i++){const span=W+100,x=((hash(i*3.7)*span-far)%span+span)%span-50,y=cTop+hash(i*7.3)*(cBot-cTop);ctx.fillStyle=`rgba(216,229,255,${.25+.3*(.5+.5*Math.sin(clock*.6+i))})`;ctx.fillRect(x,y,hash(i)>.8?2:1,hash(i)>.8?2:1);}
 for(let i=Math.floor(far/650)-1;i<=Math.ceil((far+W)/650);i++){
  const x=i*650-far+210,y=mid-55;artHalo(x,y,125,'rgba(146,88,204,.13)');
  const planet=ctx.createLinearGradient(x-50,y-60,x+50,y+60);planet.addColorStop(0,'#b396bf');planet.addColorStop(.5,'#615d8e');planet.addColorStop(1,'#2a3759');ctx.fillStyle=planet;ctx.beginPath();ctx.arc(x,y,58,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='rgba(184,168,209,.38)';ctx.lineWidth=7;ctx.beginPath();ctx.ellipse(x,y,94,17,-.3,0,Math.PI*2);ctx.stroke();
 }
 for(let i=Math.floor(near/310)-1;i<=Math.ceil((near+W)/310);i++){
  const x=i*310-near;
  artPoly([[x,cTop],[x+29,cTop],[x+29,cTop+35],[x+18,cTop+48],[x+18,cBot-48],[x+29,cBot-35],[x+29,cBot],[x,cBot]],'#29394e','#516075',2);
  for(const yy of [cTop+55,cBot-88]){factoryPanel(x+45,yy,210,28,'#233247',4,'#45536b');for(let k=0;k<5;k++){ctx.fillStyle=k===3?'#546d91':'#33465c';ctx.fillRect(x+54+k*38,yy+8,28,11);}}
  ctx.strokeStyle='rgba(98,122,148,.35)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+29,cTop+36);ctx.lineTo(x+245,cTop+36);ctx.moveTo(x+29,cBot-36);ctx.lineTo(x+245,cBot-36);ctx.stroke();
 }
 ctx.restore();
}
function candyBG(scroll){
 const mid=(cTop+cBot)/2;
 extraSceneClip();const g=ctx.createLinearGradient(0,cTop,0,cBot);g.addColorStop(0,'#534968');g.addColorStop(.55,'#81647e');g.addColorStop(1,'#b88b91');ctx.fillStyle=g;ctx.fillRect(0,cTop,W,cBot-cTop);
 const far=scroll*.14,near=scroll*.35;
 for(let i=Math.floor(far/270)-1;i<=Math.ceil((far+W)/270);i++){
  const x=i*270-far+70;extraCloud(x,cTop+65,90,'rgba(255,226,230,.3)');
  ctx.fillStyle='#ab829f';ctx.beginPath();ctx.arc(x,cBot+25,125,Math.PI,0);ctx.fill();ctx.strokeStyle='#c69db0';ctx.lineWidth=3;
  for(let k=0;k<5;k++){ctx.beginPath();ctx.moveTo(x-60+k*25,cBot);ctx.lineTo(x-60+k*25,cBot-65);ctx.stroke();}
 }
 for(let i=Math.floor(near/285)-1;i<=Math.ceil((near+W)/285);i++){
  const x=i*285-near+35,y=mid-65;
  ctx.strokeStyle='#ba94ac';ctx.lineWidth=30;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,cBot+20);ctx.lineTo(x,y);ctx.quadraticCurveTo(x,y-40,x+40,y-40);ctx.lineTo(x+90,y-40);ctx.stroke();
  ctx.strokeStyle='#f3cad4';ctx.lineWidth=16;ctx.stroke();ctx.strokeStyle='#d5a9c2';ctx.lineWidth=16;ctx.setLineDash([12,15]);ctx.stroke();ctx.setLineDash([]);ctx.lineCap='butt';
  factoryPanel(x+95,mid+22,110,100,'#b28b9f',12,'#d9b7bb');factoryPanel(x+107,mid+34,86,65,'#ceadb6',8);ctx.fillStyle='#987b91';ctx.fillRect(x+119,mid+48,61,4);ctx.fillRect(x+119,mid+61,61,4);
  for(let k=0;k<7;k++){ctx.fillStyle=['#ecd1b6','#aed1c5','#c7b0d1'][k%3];ctx.save();ctx.translate(x+105+hash(i*8+k)*90,mid+39+hash(i*3+k)*73);ctx.rotate(hash(i+k)*2);ctx.fillRect(-3,-1,6,2);ctx.restore();}
 }
 ctx.restore();
}

function volcanoBG(scroll){
 // Layered caldera: distant smoke, cooled basalt, and narrow rivers of exposed magma.
 extraSceneClip();const clock=settings.reducedMotion?0:t,I=cBot-cTop;
 const sky=ctx.createLinearGradient(0,cTop,0,cBot);sky.addColorStop(0,'#291729');sky.addColorStop(.42,'#45202a');sky.addColorStop(1,'#160e18');ctx.fillStyle=sky;ctx.fillRect(0,cTop,W,I);
 const far=scroll*.075,near=scroll*.23;
 for(let i=Math.floor(far/480)-1;i<=Math.ceil((far+W)/480);i++){
  const x=i*480-far+130,peak=cBot-I*(.57+hash(i*7.1)*.17),foot=cBot-I*.06;
  artHalo(x,peak,145,'rgba(232,86,51,.13)');
  // Smoke ribbons stay broad and low contrast, below the collectible layer.
  for(let k=0;k<4;k++){const y=peak-24-k*26,drift=settings.reducedMotion?0:Math.sin(clock*.25+i+k*.7)*10;extraCloud(x+drift+k*12,y,34+k*15,`rgba(121,77,88,${.14-k*.022})`);}
  artPoly([[x-225,foot],[x-108,peak+85],[x-33,peak+7],[x-22,peak+18],[x+24,peak+18],[x+37,peak],[x+126,peak+100],[x+240,foot]],'#38202b');
  artPoly([[x+37,peak],[x+126,peak+100],[x+240,foot],[x+52,foot],[x+12,peak+28]],'#281925');
  artPoly([[x-108,peak+85],[x-33,peak+7],[x-22,peak+18],[x-62,peak+95],[x-105,foot],[x-151,foot]],'#4b2930');
  ctx.strokeStyle='#a94a38';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x-22,peak+18);ctx.quadraticCurveTo(x,peak+25,x+24,peak+18);ctx.stroke();
  // A broad dark channel, a red bank, and a thin hot core distinguish far lava from hazards.
  const river=()=>{ctx.beginPath();ctx.moveTo(x+4,peak+24);ctx.bezierCurveTo(x-29,peak+75,x+30,peak+115,x-18,foot);};
  river();ctx.strokeStyle='#642e30';ctx.lineWidth=12;ctx.stroke();river();ctx.strokeStyle='#bb5338';ctx.lineWidth=4;ctx.stroke();river();ctx.strokeStyle='#de8151';ctx.lineWidth=1.2;ctx.stroke();
  ctx.strokeStyle='rgba(146,76,70,.25)';ctx.lineWidth=1;for(let k=0;k<5;k++){const yy=peak+55+k*(foot-peak)/6;ctx.beginPath();ctx.moveTo(x-70-k*20,yy);ctx.lineTo(x-32,yy+13);ctx.moveTo(x+38,yy+5);ctx.lineTo(x+65+k*20,yy+17);ctx.stroke();}
 }
 // Uneven rows of hexagonal basalt rise from the lower caldera.
 for(let layer=0;layer<2;layer++){
  const step=layer?54:88,pan=near*(layer?1:.55),base=cBot+15;
  for(let i=Math.floor(pan/step)-1;i<=Math.ceil((pan+W)/step);i++){
   const x=i*step-pan,h=24+hash(i*3.7+layer*19)*I*(layer?.14:.24),y=base-h;
   artPoly([[x,y+9],[x+step*.3,y],[x+step*.82,y+4],[x+step,y+13],[x+step,base],[x,base]],layer?'#1d1620':'#2c1b27');
   artPoly([[x+step*.3,y],[x+step*.3,base],[x+step*.82,base],[x+step*.82,y+4]],layer?'#30212a':'#38232e');
   ctx.strokeStyle=layer?'#4c2f37':'#51313a';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y+9);ctx.lineTo(x+step*.3,y);ctx.lineTo(x+step*.82,y+4);ctx.lineTo(x+step,y+13);ctx.stroke();
   if(hash(i*7+layer)>.58){ctx.strokeStyle='rgba(216,83,42,.42)';ctx.beginPath();ctx.moveTo(x+step*.3,y+16);ctx.lineTo(x+step*.43,y+36);ctx.lineTo(x+step*.35,base);ctx.stroke();}
  }
 }
 const glow=ctx.createLinearGradient(0,cBot-I*.2,0,cBot);glow.addColorStop(0,'rgba(255,93,35,0)');glow.addColorStop(1,'rgba(255,93,35,.1)');ctx.fillStyle=glow;ctx.fillRect(0,cBot-I*.2,W,I*.2);
 for(let k=0;k<Math.ceil(W/48);k++){
  const span=W+60,x=((hash(k*3.1)*span-scroll*.3+Math.sin(clock*.7+k)*10)%span+span)%span-30,y=cBot-((hash(k*7.7)*I+clock*(18+hash(k)*23))%I+I)%I;
  ctx.fillStyle=`rgba(236,${136+hash(k)*65|0},85,${.2+hash(k*2)*.26})`;ctx.fillRect(x,y,hash(k)>.8?2:1,2);
 }
 ctx.restore();
}

function lavaPool(r,o){
 const top=!o.floor,s=top?1:-1,base=top?cTop:cBot,clock=settings.reducedMotion?0:t;
 ctx.save();const heat=ctx.createLinearGradient(0,base,0,base+s*52);heat.addColorStop(0,'rgba(255,118,35,.28)');heat.addColorStop(1,'rgba(255,80,20,0)');ctx.fillStyle=heat;ctx.fillRect(r.x,Math.min(base,base+s*52),r.w,52);
 // The bright lip follows the full collision span, including both endpoints.
 const lip=(x)=>base+s*(r.h-2+Math.sin(clock*3+x*.065+o.seed)*1.4);
 const fill=ctx.createLinearGradient(0,base,0,base+s*r.h);fill.addColorStop(0,'#b72e20');fill.addColorStop(.5,'#f97628');fill.addColorStop(1,'#ffe69a');ctx.fillStyle=fill;
 ctx.beginPath();ctx.moveTo(r.x,base);ctx.lineTo(r.x,lip(r.x));for(let x=r.x+8;x<r.x+r.w;x+=8)ctx.lineTo(x,lip(x));ctx.lineTo(r.x+r.w,lip(r.x+r.w));ctx.lineTo(r.x+r.w,base);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#ffe6a0';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(r.x,lip(r.x));for(let x=r.x+8;x<r.x+r.w;x+=8)ctx.lineTo(x,lip(x));ctx.lineTo(r.x+r.w,lip(r.x+r.w));ctx.stroke();
 for(let k=0;k<Math.ceil(r.w/32);k++){
  const bx=r.x+12+k*32,yy=base+s*4;artPoly([[bx-8,yy],[bx,yy+s*2],[bx+7,yy-s*2],[bx+1,base]],'#713126');
  const ph=(clock*.6+hash(o.seed+k))%1;ctx.strokeStyle=`rgba(255,222,133,${.7*(1-ph)})`;ctx.lineWidth=1;ctx.beginPath();ctx.arc(bx,base+s*(r.h+ph*9),1.3+ph*2,0,Math.PI*2);ctx.stroke();
 }
 for(const x of [r.x,r.x+r.w]){ctx.fillStyle='#ffedb2';ctx.fillRect(x-1,Math.min(base,base+s*r.h),2,r.h);ctx.fillStyle='#47252b';ctx.fillRect(x-4,top?base:base-4,8,4);}
 ctx.restore();
}

function geyserVent(r,o){
 const base=o.floor?cBot:cTop,d=o.floor?-1:1,clock=settings.reducedMotion?0:t;
 const charging=beatPos>=o.warnAt&&beatPos<o.erupt,ext=geyserExt(o),hot=ext>0,finished=beatPos>=o.end+GEYSER_FALL;
 const cx=r.x+r.w/2,charge=charging?Math.min(1,(beatPos-o.warnAt)/GEYSER_WARN):0;
 ctx.save();
 // An offscreen vent still announces its surface for the full warning interval.
 if(charging&&r.x>W-32){
  const x=W-23,y=base+d*22;ctx.fillStyle='#351c23';ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffc982';ctx.lineWidth=2;ctx.stroke();
  ctx.strokeStyle='#ffe1a2';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(x-5,y-d*2);ctx.lineTo(x,y+d*4);ctx.lineTo(x+5,y-d*2);ctx.stroke();ctx.restore();return;
 }
 if(r.x>W+15||r.x+r.w<-15){ctx.restore();return;}
 // The vent housing sits outside the riding lane and is harmless between eruptions.
 ctx.fillStyle=finished?'#3b3034':'#53303a';ctx.fillRect(r.x,base+(o.floor?1:-11),r.w,10);
 ctx.fillStyle=finished?'#725044':'#ffae61';ctx.fillRect(r.x+2,base+(o.floor?1:-3),Math.max(1,r.w-4),2);
 ctx.strokeStyle='#211c29';ctx.lineWidth=3;ctx.beginPath();for(let x=r.x+8;x<r.x+r.w-3;x+=15){ctx.moveTo(x,base+(o.floor?4:-8));ctx.lineTo(x+4,base+(o.floor?9:-3));}ctx.stroke();
 if(charging){
  const full=geyserHeight(),gy=o.floor?base-full:base;
  ctx.fillStyle=`rgba(255,133,67,${.035+charge*.045})`;ctx.fillRect(r.x,gy,r.w,full);
  ctx.setLineDash([5,7]);ctx.strokeStyle=`rgba(255,176,102,${.3+.35*charge})`;ctx.lineWidth=1.3;ctx.strokeRect(r.x+1,gy+1,Math.max(0,r.w-2),Math.max(0,full-2));ctx.setLineDash([]);
  // A filling pressure bar and steady chevrons convey timing without relying on flashing.
  ctx.fillStyle='#4d2831';ctx.fillRect(r.x+5,base+d*9-2,Math.max(1,r.w-10),4);ctx.fillStyle='#ffe0a0';ctx.fillRect(r.x+5,base+d*9-2,Math.max(1,(r.w-10)*charge),4);
  ctx.strokeStyle='#ffd18b';ctx.lineWidth=2;ctx.beginPath();for(let x=r.x+18;x<r.x+r.w-8;x+=35){ctx.moveTo(x-6,base+d*20);ctx.lineTo(x,base+d*28);ctx.lineTo(x+6,base+d*20);}ctx.stroke();
  for(let k=0;k<7;k++){const ph=(clock*1.4+hash(o.seed+k))%1,x=r.x+8+hash(o.seed+k*3)*Math.max(1,r.w-16),y=base+d*(13+ph*(10+20*charge));ctx.fillStyle=`rgba(255,207,117,${.8*(1-ph)})`;ctx.fillRect(x,y,2,3);}
 }
 if(hot){
  ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.w,r.h);ctx.clip();
  const lava=ctx.createLinearGradient(0,base,0,base+d*r.h);lava.addColorStop(0,'#d94129');lava.addColorStop(.55,'#f88530');lava.addColorStop(1,'#ffd778');ctx.fillStyle=lava;ctx.fillRect(r.x,r.y,r.w,r.h);
  for(let k=0;k<Math.ceil(r.w/22);k++){
   const x=r.x+8+k*22,sw=Math.sin(clock*5+k)*7;ctx.strokeStyle=k%2?'rgba(255,232,143,.75)':'rgba(178,48,35,.42)';ctx.lineWidth=k%2?9:5;ctx.beginPath();ctx.moveTo(x,base);ctx.bezierCurveTo(x+sw,base+d*r.h*.3,x-sw,base+d*r.h*.65,x+sw*.5,base+d*r.h);ctx.stroke();
   for(let j=0;j<3;j++){const ph=(clock*.8+hash(o.seed+k*7+j))%1,yy=base+d*ph*r.h;ctx.fillStyle='rgba(255,246,184,.55)';ctx.beginPath();ctx.ellipse(x+sw*ph,yy,2.3,5+hash(j+k)*7,0,0,Math.PI*2);ctx.fill();}
  }
  ctx.restore();
  // Foaming lobes break up the crown; a narrow hot skin still marks the solid footprint.
  const tip=base+d*r.h;ctx.strokeStyle='rgba(255,217,139,.8)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(r.x,base);ctx.lineTo(r.x,tip);ctx.moveTo(r.x+r.w,base);ctx.lineTo(r.x+r.w,tip);ctx.stroke();
  for(let k=0;k<Math.ceil(r.w/14);k++){const x=r.x+7+k*14,rad=(4+hash(o.seed+k)*3)*Math.min(1,ext*2);ctx.fillStyle=k%2?'#ffe59c':'#ffbc5d';ctx.beginPath();ctx.ellipse(x,tip-d*2,rad,rad*(.8+.2*Math.sin(clock*6+k)),0,0,Math.PI*2);ctx.fill();}
  // Spray is a lighter decoration beyond the hot rectangle, never an extra collider.
  for(let k=0;k<5;k++){const ph=(clock*1.3+hash(o.seed+k))%1,x=r.x+hash(o.seed+k*4)*r.w,y=base+d*(r.h+ph*13);ctx.fillStyle=`rgba(255,221,136,${.65*(1-ph)*ext})`;ctx.beginPath();ctx.arc(x,y,1+ph*1.7,0,Math.PI*2);ctx.fill();}
 }
 ctx.restore();
}
function drawNightmareGhost(){
 const ghost=nightmareGhostState();if(!ghost||ghost.alpha<=0)return;
 ctx.save();ctx.translate(ghost.x,ghost.y);if(vertical)ctx.transform(0,1,1,0,0,0);ctx.globalAlpha=ghost.alpha;
 artHalo(0,0,38,'rgba(136,189,223,.14)');
 const cloth=ctx.createLinearGradient(-15,-24,17,24);cloth.addColorStop(0,'#d2e8e6');cloth.addColorStop(.5,'#a2c8d3');cloth.addColorStop(1,'rgba(83,132,165,.15)');
 ctx.fillStyle=cloth;ctx.beginPath();ctx.moveTo(-15,20);ctx.bezierCurveTo(-17,9,-17,-3,-14,-13);ctx.bezierCurveTo(-12,-30,11,-30,15,-13);ctx.quadraticCurveTo(17,0,15,10);ctx.lineTo(20,22);ctx.quadraticCurveTo(11,18,8,24);ctx.quadraticCurveTo(2,18,-2,24);ctx.quadraticCurveTo(-8,18,-15,20);ctx.fill();
 ctx.strokeStyle='rgba(224,246,242,.7)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-15,12);ctx.bezierCurveTo(-20,-33,18,-35,16,4);ctx.stroke();
 ctx.fillStyle='#2a4360';ctx.beginPath();ctx.ellipse(-5,-8,3,4.8,.12,0,Math.PI*2);ctx.ellipse(5,-8,3,4.8,-.12,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#e0f8ff';ctx.beginPath();ctx.arc(-4.4,-9.2,1,0,Math.PI*2);ctx.arc(5.4,-9.2,1,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(47,76,102,.55)';ctx.beginPath();ctx.ellipse(0,1,2,3,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='rgba(225,245,241,.26)';ctx.lineWidth=1;for(const x of [-7,4]){ctx.beginPath();ctx.moveTo(x,5);ctx.quadraticCurveTo(x-3,13,x+2,18);ctx.stroke();}
 ctx.restore();
}
function nightmareTree(x,base,h,seed,color){
 ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineCap='round';
 artPoly([[x-12,base],[x-4,base-h*.68],[x+7,base-h],[x+9,base-h*.55],[x+18,base]],color);
 for(let k=0;k<5;k++){
  const y=base-h*(.27+k*.13),d=k%2?-1:1,span=21+hash(seed+k)*h*.22;
  ctx.lineWidth=4-k*.5;ctx.beginPath();ctx.moveTo(x+4,y+13);ctx.bezierCurveTo(x+d*span*.4,y+4,x+d*span*.8,y-13,x+d*span,y-27);ctx.stroke();
  ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x+d*span*.67,y-8);ctx.lineTo(x+d*span*.58,y-33);ctx.lineTo(x+d*span*.73,y-43);ctx.stroke();
 }
 ctx.restore();
}
function nightmareBG(scroll){
 extraSceneClip();const I=cBot-cTop,clock=settings.reducedMotion?0:t;
 const sky=ctx.createLinearGradient(0,cTop,0,cBot);sky.addColorStop(0,'#151a36');sky.addColorStop(.55,'#24283e');sky.addColorStop(1,'#0b1324');ctx.fillStyle=sky;ctx.fillRect(0,cTop,W,I);
 const far=scroll*.065,near=scroll*.23;
 // A veiled eclipse and broken abbey silhouettes emerge in the lightning.
 const mx=W*.7-(far%70),my=cTop+I*.23,mr=Math.min(44,I*.115);artHalo(mx,my,mr*2.8,'rgba(151,160,204,.12)');ctx.fillStyle='#727a9b';ctx.beginPath();ctx.arc(mx,my,mr,0,Math.PI*2);ctx.fill();ctx.fillStyle='#24293f';ctx.beginPath();ctx.arc(mx-mr*.34,my-mr*.2,mr*.94,0,Math.PI*2);ctx.fill();
 for(let i=Math.floor(far/390)-1;i<=Math.ceil((far+W)/390);i++){
  const x=i*390-far+65,base=cBot-I*.12,h=I*(.28+hash(i)*.12);
  artPoly([[x,base],[x,base-h],[x+12,base-h-23],[x+25,base-h+3],[x+25,base-h*.6],[x+112,base-h*.6],[x+112,base-h*1.2],[x+125,base-h*1.2-25],[x+139,base-h*1.2],[x+139,base]],'#1b2239');
  for(let k=0;k<3;k++){const wx=x+37+k*24,wy=base-h*.48;ctx.fillStyle='#343b54';ctx.beginPath();ctx.moveTo(wx,wy+28);ctx.lineTo(wx,wy+5);ctx.quadraticCurveTo(wx+5,wy-7,wx+10,wy+5);ctx.lineTo(wx+10,wy+28);ctx.fill();}
  ctx.strokeStyle='#30364e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+25,base-h*.6);ctx.lineTo(x+68,base-h*.86);ctx.lineTo(x+112,base-h*.6);ctx.stroke();
 }
 for(let layer=0;layer<2;layer++){
  const step=layer?215:125,pan=scroll*(layer?.26:.13),base=cBot+12;
  for(let i=Math.floor(pan/step)-1;i<=Math.ceil((pan+W)/step);i++)nightmareTree(i*step-pan+hash(i)*35,base,I*(.43+hash(i*3+layer)*.38),i*5+layer,layer?'#101827':'#212a41');
 }
 // A crooked cemetery fence and weathered stone stay behind the solid thorn hazards.
 for(let i=Math.floor(near/260)-1;i<=Math.ceil((near+W)/260);i++){
  const x=i*260-near+45,y=cBot;ctx.fillStyle='#283147';ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x,y-40);ctx.quadraticCurveTo(x+16,y-64,x+31,y-38);ctx.lineTo(x+35,y);ctx.fill();
  ctx.strokeStyle='#46506a';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+5,y-4);ctx.lineTo(x+7,y-36);ctx.quadraticCurveTo(x+16,y-49,x+25,y-35);ctx.stroke();
  ctx.fillStyle='#171e31';ctx.fillRect(x+12,y-39,4,21);ctx.fillRect(x+7,y-32,15,4);
  ctx.strokeStyle='#273249';ctx.lineWidth=2;ctx.beginPath();for(let k=0;k<7;k++){const fx=x+65+k*21,fy=y-28-hash(i+k)*12;ctx.moveTo(fx,y);ctx.lineTo(fx,fy);ctx.moveTo(fx-3,fy+4);ctx.lineTo(fx,fy-3);ctx.lineTo(fx+3,fy+4);}ctx.moveTo(x+60,y-17);ctx.lineTo(x+197,y-21);ctx.stroke();
 }
 for(let k=0;k<4;k++){
  const span=W+350,x=((k*290-clock*(8+k*2)-scroll*.1)%span+span)%span-175,y=cBot-I*(.16+k*.2);
  const fog=ctx.createRadialGradient(x,y,1,x,y,195);fog.addColorStop(0,'rgba(137,165,190,.09)');fog.addColorStop(1,'rgba(137,165,190,0)');ctx.save();ctx.translate(x,y);ctx.scale(1,.24);ctx.fillStyle=fog;ctx.translate(-x,-y);ctx.fillRect(x-195,y-195,390,390);ctx.restore();
 }
 ctx.restore();
}
// ---------- Lily Pond art ----------
const POND_WATER = ['#5fc9c0', '#2f9c9e', '#1d6f7a'];
function pondBG(scroll){
 // A sunny afternoon: soft sky, a willow treeline, and a calm pond with lotus and cattails.
 extraSceneClip();const clock=settings.reducedMotion?0:t,I=cBot-cTop,shore=cTop+I*.52;
 const sky=ctx.createLinearGradient(0,cTop,0,shore);sky.addColorStop(0,'#8fd3f0');sky.addColorStop(1,'#e8f6d8');ctx.fillStyle=sky;ctx.fillRect(0,cTop,W,shore-cTop);
 artHalo(W*.78,cTop+I*.16,150,'rgba(255,244,190,.55)');ctx.fillStyle='#fff6c9';ctx.beginPath();ctx.arc(W*.78,cTop+I*.16,26,0,Math.PI*2);ctx.fill();
 const far=scroll*.06,mid=scroll*.16,near=scroll*.32;
 for(let i=Math.floor(far/330)-1;i<=Math.ceil((far+W)/330);i++)extraCloud(i*330-far+90,cTop+I*(.14+hash(i*5.3)*.12),60+hash(i)*30,'rgba(255,255,255,.75)');
 // treeline: rounded willow crowns with hanging fronds
 for(let i=Math.floor(mid/120)-1;i<=Math.ceil((mid+W)/120);i++){
  const x=i*120-mid,r=48+hash(i*2.7)*30,y=shore-r*.55;
  ctx.fillStyle=i%2?'#6fae5a':'#5f9e52';ctx.beginPath();ctx.ellipse(x,y,r,r*.8,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='rgba(120,180,90,.7)';ctx.lineWidth=2;ctx.beginPath();
  for(let k=0;k<6;k++){const fx=x-r*.7+k*r*.28;ctx.moveTo(fx,y);ctx.quadraticCurveTo(fx+4,y+r*.5,fx-2,shore+4);}ctx.stroke();
 }
 // the pond
 const water=ctx.createLinearGradient(0,shore,0,cBot);water.addColorStop(0,'#9be0d4');water.addColorStop(.5,'#5cc2bb');water.addColorStop(1,'#3a9fa2');ctx.fillStyle=water;ctx.fillRect(0,shore,W,cBot-shore);
 ctx.fillStyle='#4f8f48';ctx.fillRect(0,shore-3,W,5);
 ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=1.5;
 for(let k=0;k<Math.ceil(W/70);k++){const span=W+120,x=((hash(k*3.3)*span-scroll*.25+Math.sin(clock*.8+k)*6)%span+span)%span-60,y=shore+12+hash(k*7.1)*(cBot-shore-30);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+18+hash(k)*20,y);ctx.stroke();}
 // floating pads and lotus flowers in the distance
 for(let i=Math.floor(near/150)-1;i<=Math.ceil((near+W)/150);i++){
  const x=i*150-near+hash(i*4.1)*60,y=shore+(cBot-shore)*(.3+hash(i*9.7)*.5),s=.6+(y-shore)/(cBot-shore)*.6;
  ctx.fillStyle='#4fae5c';ctx.beginPath();ctx.moveTo(x,y);ctx.ellipse(x,y,22*s,7*s,0,.35,Math.PI*2-.05);ctx.closePath();ctx.fill();
  if(hash(i*1.7)>.45)lotus(x+4*s,y-3*s,s*.9);
  if(hash(i*6.3)>.6){ctx.strokeStyle='#3f7a3c';ctx.lineWidth=2;const cx=x+60;ctx.beginPath();ctx.moveTo(cx,y+6);ctx.lineTo(cx-3,y-46*s);ctx.moveTo(cx+7,y+6);ctx.lineTo(cx+9,y-36*s);ctx.stroke();ctx.fillStyle='#8a5a32';ctx.fillRect(cx-6,y-60*s,6,16*s);ctx.fillRect(cx+6,y-48*s,6,14*s);}
 }
 // a couple of dragonflies drifting high up (decoration only)
 if(!settings.reducedMotion)for(let k=0;k<2;k++){const span=W+200,x=((k*420-clock*(40+k*15))%span+span)%span-100,y=cTop+I*(.22+k*.12)+Math.sin(clock*3+k)*8;tinyDragonfly(x,y,.8);}
 // pollen motes
 for(let k=0;k<Math.ceil(W/60);k++){const span=W+60,x=((hash(k*3.1)*span-scroll*.2+Math.sin(clock*.6+k)*14)%span+span)%span-30,y=cTop+((hash(k*7.7)*I+clock*(6+hash(k)*8))%I+I)%I;ctx.fillStyle=`rgba(255,250,200,${.35+hash(k*2)*.35})`;ctx.fillRect(x,y,2,2);}
 ctx.fillStyle='rgba(236,248,238,.3)';ctx.fillRect(0,cTop,W,I);   // a light haze softens the scenery behind the hazards
 ctx.restore();
}
function lotus(x,y,s){
 ctx.save();ctx.translate(x,y);ctx.scale(s,s);
 for(const [a,c] of [[-.9,'#f7b8cf'],[.9,'#f7b8cf'],[-.4,'#ffd2e1'],[.4,'#ffd2e1'],[0,'#fff0f5']]){ctx.save();ctx.rotate(a);ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(0,-6,3.2,7,0,0,Math.PI*2);ctx.fill();ctx.restore();}
 ctx.fillStyle='#ffd65a';ctx.beginPath();ctx.arc(0,-2,1.8,0,Math.PI*2);ctx.fill();ctx.restore();
}
function tinyDragonfly(x,y,s){
 ctx.save();ctx.translate(x,y);ctx.scale(s,s);const flap=settings.reducedMotion?0:Math.sin(t*40)*.35;
 ctx.fillStyle='rgba(220,250,255,.55)';for(const d of [-1,1]){ctx.beginPath();ctx.ellipse(-2,d*6,9,2.6,d*(.25+flap),0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(4,d*5,7,2.2,-d*(.2+flap),0,Math.PI*2);ctx.fill();}
 ctx.fillStyle='#2b8fb3';ctx.fillRect(-14,-1,16,2.4);ctx.beginPath();ctx.arc(4,0,2.6,0,Math.PI*2);ctx.fill();ctx.restore();
}
function pondEdges(scroll,rail,pulse,yMin,yMax){
 // floor: a muddy, grassy bank you can stand on. ceiling: a willow branch.
 for(const top of [true,false]){
  const base=top?cTop:cBot,sign=top?-1:1,far=top?yMin:yMax,y0=Math.min(base,far),hh=Math.abs(far-base);
  const g=ctx.createLinearGradient(0,base,0,base+sign*90);
  if(top){g.addColorStop(0,'#7a5a3a');g.addColorStop(.25,'#5b4029');g.addColorStop(1,'#2e2216');}
  else{g.addColorStop(0,'#6fae4a');g.addColorStop(.12,'#7a5a36');g.addColorStop(1,'#3d2b1a');}
  ctx.fillStyle=g;ctx.fillRect(0,y0,W,hh);
  ctx.save();ctx.beginPath();ctx.rect(0,y0,W,hh);ctx.clip();
  const step=56;
  for(let i=Math.floor(scroll/step)-1;i<=Math.ceil((scroll+W)/step);i++){
   const x=i*step-scroll;
   if(top){   // bark grain and a few leaves tucked against the branch
    ctx.strokeStyle='#4a3420';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,base-8-hash(i)*10);ctx.quadraticCurveTo(x+step*.5,base-4-hash(i+3)*14,x+step,base-9-hash(i+1)*10);ctx.stroke();
    for(let k=0;k<2;k++)extraLeaf(x+10+k*26,base-2,4,12+hash(i*2+k)*6,Math.PI-.5+k,'#7fc265');
   }else{   // pebbles in the mud and grass tufts along the top
    ctx.fillStyle='#8f7454';ctx.beginPath();ctx.ellipse(x+12+hash(i)*30,base+18+hash(i*3)*20,5,3,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#5ea544';ctx.lineWidth=2;ctx.beginPath();for(let k=0;k<4;k++){const gx=x+6+k*13+hash(i*5+k)*5;ctx.moveTo(gx,base+3);ctx.lineTo(gx-2+hash(i+k)*4,base-5-hash(i*7+k)*5);}ctx.stroke();
   }
  }
  ctx.restore();
  ctx.fillStyle=top?'#a7d77c':'#9ad46a';ctx.fillRect(0,base+(top?-5:2),W,3);
  glow(rail,8+10*pulse);ctx.strokeStyle=rail;ctx.lineWidth=2.5+1.5*pulse+2*orbFlash;ctx.beginPath();ctx.moveTo(0,base);ctx.lineTo(W,base);ctx.stroke();ctx.shadowBlur=0;
 }
 // willow fronds hanging from the branch (behind gameplay, short so they never look like walls)
 ctx.strokeStyle='rgba(126,196,96,.55)';ctx.lineWidth=1.5;const sway=settings.reducedMotion?0:Math.sin(t*1.3)*3;
 for(let i=Math.floor(scroll/38)-1;i<=Math.ceil((scroll+W)/38);i++){const x=i*38-scroll+hash(i)*20,len=14+hash(i*4.4)*18;ctx.beginPath();ctx.moveTo(x,cTop);ctx.quadraticCurveTo(x+sway,cTop+len*.6,x+sway*.6,cTop+len);ctx.stroke();}
}
// open water in the bank. Its top sits low, so the gap reads as a hole you can fall into.
function pondWaterSpan(x0,x1,seed){
 if(x1<=x0)return;const clock=settings.reducedMotion?0:t;
 const g=ctx.createLinearGradient(0,cBot-12,0,cBot+70);g.addColorStop(0,POND_WATER[0]);g.addColorStop(.4,POND_WATER[1]);g.addColorStop(1,POND_WATER[2]);ctx.fillStyle=g;
 const lip=x=>cBot-10+Math.sin(clock*3+x*.07+seed)*1.5;
 ctx.beginPath();ctx.moveTo(x0,cBot+90);ctx.lineTo(x0,lip(x0));for(let x=x0+6;x<x1;x+=6)ctx.lineTo(x,lip(x));ctx.lineTo(x1,lip(x1));ctx.lineTo(x1,cBot+90);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#e4fff8';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x0,lip(x0));for(let x=x0+6;x<x1;x+=6)ctx.lineTo(x,lip(x));ctx.lineTo(x1,lip(x1));ctx.stroke();
 ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=1.2;for(let k=0;k<Math.floor((x1-x0)/40);k++){const xx=x0+20+k*40+Math.sin(clock*2+k+seed)*5;ctx.beginPath();ctx.moveTo(xx,cBot+8+k%2*10);ctx.lineTo(xx+14,cBot+8+k%2*10);ctx.stroke();}
 // muddy banks at each end
 ctx.fillStyle='#5b4029';ctx.fillRect(x0-3,cBot-8,4,40);ctx.fillRect(x1-1,cBot-8,4,40);
}
function pondStrip(r,o){
 ctx.save();
 if(o.floor){pondWaterSpan(r.x,r.x+r.w,o.seed);ctx.restore();return;}
 // reed tangle snagged on the branch: a dark, spiky bundle with a bright edge that blocks riding the branch
 const base=cTop,bot=cTop+r.h+8;
 ctx.fillStyle='#14260e';ctx.fillRect(r.x-2,base-6,r.w+4,bot-base+8);
 ctx.fillStyle='#3b5a2a';ctx.fillRect(r.x,base-6,r.w,bot-base+6);
 ctx.strokeStyle='#22381a';ctx.lineWidth=2.4;ctx.beginPath();
 for(let x=r.x;x<r.x+r.w;x+=7){const j=hash(o.seed+x*.1)*6;ctx.moveTo(x,base-4);ctx.lineTo(x+9,bot+j);ctx.moveTo(x+8,base-4);ctx.lineTo(x-2,bot+j*.7);}ctx.stroke();
 ctx.strokeStyle='#f0d35a';ctx.lineWidth=2;ctx.beginPath();for(let x=r.x+3;x<r.x+r.w;x+=8){ctx.moveTo(x,bot-3);ctx.lineTo(x+2,bot+8);}ctx.stroke();
 ctx.fillStyle='#8a5a32';for(let x=r.x+5;x<r.x+r.w-3;x+=16){ctx.beginPath();ctx.ellipse(x,bot+6,3,7,0,0,Math.PI*2);ctx.fill();}
 ctx.strokeStyle='#ffe98a';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(r.x,bot+1);ctx.lineTo(r.x+r.w,bot+1);ctx.stroke();
 ctx.restore();
}
function lilyPad(o){
 // A lily pad on the floor, or (mirrored onto the branch) a big willow leaf. k: how far it has sunk or torn.
 // In its last 0.75 beats it shakes hard, flashes orange and bubbles, so the moment to leave is easy to see.
 const x0=sx(o.b),x1=sx(o.b+o.wb);if(x1<-20||x0>W+20)return;
 const floor=o.floor,reduced=settings.reducedMotion;
 ctx.save();if(!floor){ctx.translate(0,cTop+cBot);ctx.scale(1,-1);}   // draw perches as upside-down pads
 if(floor)pondWaterSpan(x0,x1,o.seed);
 const landed=o.sinkAt!==undefined,sunk=o.sunk,gone=sunk?Math.min(1,(t-o.sunkT)*3):0;
 const k=landed?Math.min(1,Math.max(0,(beatPos-o.landAt)/(o.sinkAt-o.landAt))):0,warn=landed&&!sunk&&o.sinkAt-beatPos<0.75;
 const shake=sunk||reduced?0:warn?Math.sin(t*55)*2.2:Math.sin(t*(10+k*20))*k*k*1.2;
 const w=(x1-x0)/2-6,cx=(x0+x1)/2+(warn&&!reduced?Math.sin(t*47)*1.5:0),cy=cBot-6+k*k*4+gone*12+shake;
 if(gone<1){
  ctx.globalAlpha=1-gone*.85;
  ctx.fillStyle='rgba(10,50,40,.35)';ctx.beginPath();ctx.ellipse(cx,cy+5,w,9,0,0,Math.PI*2);ctx.fill();
  // fresh pads are bright green; old pads and leaves start out paler. All brown off as they go.
  const hue0=o.old?62:floor?112:95,hue=hue0-k*(hue0-38),light=(o.old?48:42)-k*8,sat=o.old?60:58;
  const pad=()=>{ctx.beginPath();ctx.moveTo(cx,cy);ctx.ellipse(cx,cy,w,9,0,-1.25,Math.PI*1.82);ctx.closePath();};
  pad();ctx.fillStyle=`hsl(${hue},${sat}%,${light}%)`;ctx.fill();
  ctx.lineWidth=2.5;ctx.strokeStyle='#123b25';ctx.stroke();   // a dark rim keeps the pad clear against water and sky
  ctx.fillStyle=`hsl(${hue},${sat+4}%,${light+13}%)`;ctx.beginPath();ctx.moveTo(cx,cy-1);ctx.ellipse(cx,cy-1.5,w-4,6.5,0,-1.25,Math.PI*1.82);ctx.closePath();ctx.fill();
  ctx.strokeStyle=`hsl(${hue},50%,${light-10}%)`;ctx.lineWidth=1.2;ctx.beginPath();for(let a=-2.6;a<=-0.2;a+=.55){ctx.moveTo(cx,cy-1);ctx.lineTo(cx+Math.cos(a+Math.PI)*w*.85,cy-1+Math.sin(a)*-5);}ctx.stroke();
  if(o.old){   // cracks and brown spots mark an old pad
   ctx.strokeStyle='#6b4a1f';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(cx-w*.5,cy-3);ctx.lineTo(cx-w*.3,cy);ctx.lineTo(cx-w*.1,cy-4);ctx.moveTo(cx+w*.2,cy-2);ctx.lineTo(cx+w*.42,cy+1);ctx.stroke();
   ctx.fillStyle='rgba(120,80,30,.55)';for(const f of [-.65,-.05,.55]){ctx.beginPath();ctx.ellipse(cx+w*f,cy-1,3.5,2,0,0,Math.PI*2);ctx.fill();}
  }
  if(floor&&!o.old&&hash(o.seed)>.45&&k<.5)lotus(cx+w*.55,cy-4,.8);
  if(!floor){   // the leaf's stalk, tied to the branch
   ctx.strokeStyle='#4a3420';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(cx-w*.2,cBot+4);ctx.quadraticCurveTo(cx-w*.1,cy+4,cx,cy);ctx.stroke();
  }
  if(warn){const a=reduced?.85:.55+.45*Math.sin(t*26);pad();ctx.lineWidth=3.5;ctx.strokeStyle=`rgba(255,138,50,${a})`;ctx.stroke();}
  ctx.globalAlpha=1;
 }
 if(landed&&!sunk&&!reduced&&Math.random()<(warn?0.9:k*.4)){   // bubbles on a pad, falling bits of leaf on a perch
  const px=cx+(Math.random()-.5)*w*2,py=floor?cBot-4:cTop+4;
  parts.push({x:px,y:py,vx:0,vy:floor?-50:60,life:.4,max:.4,size:2,col:floor?'rgba(230,255,250,A)':'rgba(170,140,70,A)'});
 }
 if(floor&&sunk&&gone<1){ctx.strokeStyle=`rgba(255,255,255,${.7*(1-gone)})`;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(cx,cBot-6,w*(.6+gone*.5),6+gone*6,0,0,Math.PI*2);ctx.stroke();}
 ctx.restore();
}
function pondWall(r,o,pending){
 ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.w,r.h);ctx.clip();
 const floor=o.floor,g=ctx.createLinearGradient(r.x,0,r.x+r.w,0);
 if(floor){   // a dense clump of cattails
  g.addColorStop(0,'#4f8a3e');g.addColorStop(.6,'#2f6b35');g.addColorStop(1,'#1e4a2a');ctx.fillStyle=g;ctx.fillRect(r.x,r.y,r.w,r.h);
  const n=Math.max(2,Math.round(r.w/9));
  for(let k=0;k<n;k++){const x=r.x+4+k*(r.w-8)/(n-1),top=r.y+6+hash(o.seed+k)*18;ctx.strokeStyle=k%2?'#7cc35a':'#5aa246';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,r.y+r.h);ctx.lineTo(x+(hash(k+o.seed)-.5)*4,top);ctx.stroke();
   if(k%2===0){ctx.fillStyle='#7b4a26';ctx.beginPath();ctx.ellipse(x,top+12,3.6,10,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#a06a3a';ctx.fillRect(x-1,top+4,1.5,14);}}
 }else{   // a curtain of willow vines
  g.addColorStop(0,'#5a8c3c');g.addColorStop(.6,'#3d6e2e');g.addColorStop(1,'#29512a');ctx.fillStyle=g;ctx.fillRect(r.x,r.y,r.w,r.h);
  const n=Math.max(3,Math.round(r.w/7));
  for(let k=0;k<n;k++){const x=r.x+3+k*(r.w-6)/(n-1);ctx.strokeStyle=k%2?'#8fd06a':'#6ab152';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,r.y);ctx.quadraticCurveTo(x+4,r.y+r.h*.5,x-1,r.y+r.h);ctx.stroke();
   for(let y=r.y+10+hash(o.seed+k)*12;y<r.y+r.h-4;y+=22)extraLeaf(x,y,3,9,k%2?2.6:3.6,'#a7df7f');}
 }
 ctx.restore();ctx.strokeStyle='#0c2416';ctx.lineWidth=5;ctx.strokeRect(r.x-1,r.y-1,r.w+2,r.h+2);glow('#eaffb8',10);ctx.strokeStyle=pending?'#fffbe0':'#eaffb8';ctx.lineWidth=2.5;if(pending)ctx.setLineDash([8,6]);ctx.strokeRect(r.x+1,r.y+1,Math.max(0,r.w-2),Math.max(0,r.h-2));ctx.setLineDash([]);ctx.shadowBlur=0;
}
function dragonfly(r,o){
 // A mid hazard: a floating driftwood log, with a dragonfly resting on it.
 if(o.motion){extraMid('pond',r,o);return;}
 const cx=r.x+r.w/2,cy=r.y+r.h/2;ctx.save();
 const g=ctx.createLinearGradient(0,r.y,0,r.y+r.h);g.addColorStop(0,'#9a7448');g.addColorStop(.5,'#7a5634');g.addColorStop(1,'#4e3520');
 ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(r.x,r.y,r.w,r.h,Math.min(12,r.w/3));ctx.fill();
 ctx.strokeStyle='#5c3f24';ctx.lineWidth=1.5;ctx.beginPath();for(let y=r.y+8;y<r.y+r.h-4;y+=10){ctx.moveTo(r.x+5,y);ctx.quadraticCurveTo(cx,y+3,r.x+r.w-5,y);}ctx.stroke();
 ctx.fillStyle='#86c25f';ctx.beginPath();ctx.ellipse(cx-r.w*.15,r.y+3,r.w*.3,4,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#0c2416';ctx.lineWidth=5;ctx.beginPath();ctx.roundRect(r.x-1,r.y-1,r.w+2,r.h+2,Math.min(13,r.w/3));ctx.stroke();glow('#eaffb8',10);ctx.strokeStyle='#eaffb8';ctx.lineWidth=2.5;ctx.beginPath();ctx.roundRect(r.x+1,r.y+1,r.w-2,r.h-2,Math.min(12,r.w/3));ctx.stroke();ctx.shadowBlur=0;
 tinyDragonfly(cx+r.w*.15,r.y-4,1.1);
 ctx.restore();
}
function pondFly(x,y,rr0){
 // A plump fly, a bit bigger than other orbs, with a bright glow and white rim so it reads against leaves and water.
 const rr=rr0*1.3,clock=settings.reducedMotion?0:t,bx=x+Math.sin(clock*13+x)*1.5,by=y+Math.cos(clock*17+x)*1.5;
 ctx.save();ctx.translate(bx,by);artHalo(0,0,rr*2.8,'rgba(255,236,90,.6)');
 const flap=settings.reducedMotion?.5:.5+.5*Math.sin(t*60);
 for(const d of [-1,1]){ctx.beginPath();ctx.ellipse(-1,-rr*.55,rr*.55,rr*(.55+.35*flap),d*.6,0,Math.PI*2);ctx.fillStyle=`rgba(255,255,255,${.75+.2*flap})`;ctx.fill();ctx.strokeStyle='#5a7480';ctx.lineWidth=1;ctx.stroke();}
 ctx.fillStyle='#fff8c8';ctx.beginPath();ctx.ellipse(0,0,rr*.98,rr*.73,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#1b232c';ctx.beginPath();ctx.ellipse(0,0,rr*.85,rr*.6,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#4fd18a';ctx.beginPath();ctx.ellipse(-rr*.2,-rr*.15,rr*.45,rr*.25,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#ff4b4b';ctx.beginPath();ctx.arc(rr*.72,-rr*.1,rr*.34,0,Math.PI*2);ctx.fill();
 ctx.restore();
}
function frog(p){
 flipXform(p,.3);const air=!p.grounded;
 // back legs: folded when sitting, stretched out behind while hopping
 ctx.fillStyle='#3f9a3a';ctx.strokeStyle='#1f5a2a';ctx.lineWidth=1.2;
 if(air){ctx.beginPath();ctx.ellipse(-12,6,9,3.2,.5,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.ellipse(-19,11,5,2.2,.9,0,Math.PI*2);ctx.fill();}
 else{ctx.beginPath();ctx.ellipse(-8,8,8,5,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#2f7a2f';ctx.beginPath();ctx.ellipse(-4,13,7,2,0,0,Math.PI*2);ctx.fill();}
 // body
 glow('#c8ff9a',8);const body=ctx.createLinearGradient(0,-10,0,12);body.addColorStop(0,'#7fd65a');body.addColorStop(1,'#3e9e3c');ctx.fillStyle=body;
 ctx.beginPath();ctx.ellipse(0,1,13,10,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#1f5a2a';ctx.lineWidth=1.4;ctx.stroke();
 ctx.fillStyle='#e7f5b0';ctx.beginPath();ctx.ellipse(3,6,8,4,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#2f7a2f';for(const [sx_,sy_] of [[-6,-3],[-1,-6],[-8,3]]){ctx.beginPath();ctx.arc(sx_,sy_,1.6,0,Math.PI*2);ctx.fill();}
 // front leg
 ctx.fillStyle='#3f9a3a';ctx.beginPath();ctx.ellipse(air?10:8,air?9:11,3,air?5:3,air?-.6:0,0,Math.PI*2);ctx.fill();
 // eyes on top and a wide smile
 for(const ex of [2,9]){ctx.fillStyle='#7fd65a';ctx.beginPath();ctx.arc(ex,-9,4.6,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#1f5a2a';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(ex+.5,-9.5,3,0,Math.PI*2);ctx.fill();ctx.fillStyle='#111';ctx.beginPath();ctx.arc(ex+1.2,-9.3,1.7,0,Math.PI*2);ctx.fill();}
 ctx.strokeStyle='#1f5a2a';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(4,0);ctx.quadraticCurveTo(9,3,13,-1);ctx.stroke();
 ctx.fillStyle='#f4a9c6';ctx.beginPath();ctx.arc(8,-2,1.6,0,Math.PI*2);ctx.fill();
 ctx.restore();
}
function drawTongue(){
 if(!pondTongue)return;const age=t-pondTongue.t0;if(age>.16||age<0){pondTongue=null;return;}
 const p=player,mx=PX+PS/2+11,my=p.y+PS/2,k=age<.06?age/.06:1-(age-.06)/.1;
 const tx=mx+(pondTongue.x-mx)*k,ty=my+(pondTongue.y-my)*k;
 ctx.save();ctx.lineCap='round';ctx.strokeStyle='#e8768f';ctx.lineWidth=3.5;ctx.beginPath();ctx.moveTo(mx,my);ctx.lineTo(tx,ty);ctx.stroke();
 ctx.fillStyle='#f39ab0';ctx.beginPath();ctx.arc(tx,ty,3.4,0,Math.PI*2);ctx.fill();ctx.restore();
}
function extraBG(world,scroll){
 const draw=({sky:skyBG,jungle:jungleBG,space:spaceBG,candy:candyBG,volcano:volcanoBG,nightmare:nightmareBG,pond:pondBG})[world];
 renderUprightBG(draw,scroll);
}

function extraEdges(world,scroll,rail,pulse,yMin,yMax){
 if(world==='pond'){pondEdges(scroll,rail,pulse,yMin,yMax);return;}
 const theme=EXTRA_WORLDS[world];
 for(const top of [true,false]){
  const base=top?cTop:cBot,sign=top?-1:1,far=top?yMin:yMax;
  const g=ctx.createLinearGradient(0,base,0,base+sign*100);g.addColorStop(0,theme.stone);g.addColorStop(.18,theme.shade);g.addColorStop(1,theme.ink);ctx.fillStyle=g;ctx.fillRect(0,Math.min(base,far),W,Math.abs(far-base));
  ctx.save();ctx.beginPath();ctx.rect(0,Math.min(base,far),W,Math.abs(far-base));ctx.clip();
  const step=world==='candy'?48:72;
  for(let i=Math.floor(scroll/step)-1;i<=Math.ceil((scroll+W)/step);i++){
   const x=i*step-scroll;
   if(world==='jungle'){
    ctx.strokeStyle='#254638';ctx.lineWidth=2;ctx.strokeRect(x+2,base+sign*10-(top?22:0),step-4,24);
    for(let k=0;k<3;k++)extraLeaf(x+k*22,base+sign*8,8,18+hash(i+k)*13,top?Math.PI+.4:.4,'#5e874e');
   }else if(world==='space'){
    factoryPanel(x+4,base+sign*24-7,step-8,14,'#28384e',2,'#74829c');ctx.fillStyle='#82c6d7';ctx.fillRect(x+11,base+sign*24-2,15,3);
   }else if(world==='volcano'){   // cooled rock with glowing seams
    ctx.fillStyle='#2a1410';ctx.fillRect(x+2,base+sign*(6+hash(i)*8)-6,step-6,12);
    ctx.strokeStyle=`rgba(255,${110+hash(i*3)*60|0},40,.55)`;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+4,base+sign*20);ctx.lineTo(x+step*.4,base+sign*(14+hash(i+1)*14));ctx.lineTo(x+step-6,base+sign*24);ctx.stroke();
   }else if(world==='nightmare'){   // brambles along the edges
    ctx.strokeStyle='#1d2238';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,base+sign*10);ctx.quadraticCurveTo(x+step*.5,base+sign*(2+hash(i)*16),x+step,base+sign*10);ctx.stroke();
    for(let k=0;k<3;k++){const tx=x+10+k*22,ty=base+sign*(8+hash(i*3+k)*6);artPoly([[tx,ty],[tx+4,ty-sign*9],[tx+8,ty]],'#262c47');}
   }else if(world==='candy'){
    ctx.fillStyle='#f8ded8';ctx.beginPath();ctx.ellipse(x+20,base+sign*5,28,7,0,0,Math.PI*2);ctx.fill();
    for(let k=0;k<3;k++){ctx.fillStyle=['#b1e2ce','#f7c68c','#c5a4d4'][k];ctx.fillRect(x+7+k*13,base+sign*(15+hash(i+k)*15),5,2);}
   }else{
    ctx.strokeStyle='#a3a994';ctx.lineWidth=1.5;ctx.strokeRect(x+2,base+sign*23-8,step-4,16);ctx.fillStyle='#dfc78f';ctx.fillRect(x+12,base+sign*21,9,3);
   }
  }
  ctx.restore();ctx.fillStyle=theme.accent;ctx.fillRect(0,base+(top?-5:2),W,3);
  glow(rail,8+10*pulse);ctx.strokeStyle=rail;ctx.lineWidth=2.5+1.5*pulse+2*orbFlash;ctx.beginPath();ctx.moveTo(0,base);ctx.lineTo(W,base);ctx.stroke();ctx.shadowBlur=0;
 }
}
function dartTrap(r,o){
  // Recessed idols hide a blowpipe; only its narrow mouth enters the riding lane.
  const x=sx(o.sb),warn=o.aim!==undefined&&o.fireBeat===undefined;
  ctx.save();ctx.shadowBlur=0;
  for(const g of [1,-1]){
    const live=warn&&o.aim===g,fired=o.aim===g&&o.fireBeat!==undefined;
    const age=fired?Math.max(0,(beatPos-o.fireBeat)/(bpm/60)):1,y=g===1?cBot:cTop,d=g===1?1:-1;
    const mouth=-PS/3.2;ctx.save();ctx.translate(x,y);ctx.scale(1.6,1.6*d);
    artPoly([[-22,0],[-17,-2],[17,-2],[22,5],[17,26],[-17,26]],'#4a6150','#293e34',1.2);
    artPoly([[-17,2],[-12,6],[-12,21],[-17,26],[-22,8]],'#718165');
    artPoly([[-12,5],[12,5],[15,21],[0,25],[-15,21]],'#1c372d','#768364',.8);
    ctx.strokeStyle='#8b9269';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-17,6);ctx.lineTo(-13,12);ctx.lineTo(-17,18);ctx.moveTo(16,2);ctx.lineTo(13,6);ctx.lineTo(16,10);ctx.stroke();
    // Eyes and a worn central carving remain tucked into the stone, below the rail.
    ctx.fillStyle=live?'#ffcc75':'#7d9468';ctx.fillRect(-10,9,5,2.4);ctx.fillRect(5,9,5,2.4);
    artPoly([[0,11],[3,17],[0,19],[-3,17]],live?'#d49d52':'#60785b');
    // A collar and dark opening identify the actual direction of the shot.
    artPoly([[3,1],[7,-5],[4,mouth-1],[-8,mouth-1],[-8,mouth+2],[-3,-3],[-4,1]],'#4e624a');
    ctx.strokeStyle='#7e8055';ctx.lineWidth=4.8;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-13,mouth);ctx.lineTo(4,mouth);ctx.stroke();
    ctx.strokeStyle='#b1b57c';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(-12,mouth-1.5);ctx.lineTo(2,mouth-1.5);ctx.stroke();
    if(live)artHalo(-13,mouth,15,'rgba(255,174,64,.36)');
    ctx.fillStyle=live?'#e8b566':'#a0ac7a';ctx.beginPath();ctx.ellipse(-13,mouth,3,3.9,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#071c19';ctx.beginPath();ctx.ellipse(-13.6,mouth,1.8,2.6,0,0,Math.PI*2);ctx.fill();
    if(live){ctx.fillStyle='#ffe6a8';ctx.beginPath();ctx.ellipse(-13.9,mouth,.85,1.5,0,0,Math.PI*2);ctx.fill();}
    // Fixed leaves conceal the face, without covering the muzzle or warning lane.
    for(const [lx,ly,ang,col] of [[-18,17,-.65,'#587a45'],[17,23,.65,'#66864b'],[6,29,-.2,'#365a3a']])extraLeaf(lx,ly,4.8,16,ang,col);
    ctx.strokeStyle='#365239';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(20,0);ctx.quadraticCurveTo(9,11,18,27);ctx.stroke();
    // A purely visual breath puff accompanies the existing fire event.
    const puffLife=settings.reducedMotion?.12:.28;
    if(fired&&age<puffLife){
      const k=settings.reducedMotion?.25:age/puffLife;ctx.fillStyle=`rgba(222,226,184,${.36*(1-k)})`;
      for(let j=0;j<3;j++){ctx.beginPath();ctx.ellipse(-18-j*5-k*15,mouth+(j-1)*1.5,3+k*6,1.7+k*2.5,0,0,Math.PI*2);ctx.fill();}
    }
    ctx.restore();
    if(live){
      const ly=g===1?cBot-PS/2:cTop+PS/2,a=settings.reducedMotion?.8:.68+.12*Math.sin(t*8);
      ctx.setLineDash([10,8]);ctx.lineDashOffset=settings.reducedMotion?0:-(t*16)%18;
      ctx.beginPath();ctx.moveTo(x-21,ly);ctx.lineTo(PX-20,ly);ctx.strokeStyle='rgba(12,35,27,.8)';ctx.lineWidth=4.5;ctx.stroke();
      ctx.strokeStyle=`rgba(255,193,105,${a})`;ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([]);ctx.lineDashOffset=0;
      // Clear left-pointing marks reinforce where the dart will travel.
      ctx.strokeStyle='#ffcf88';ctx.lineWidth=1.6;ctx.beginPath();for(let k=1;k<=2;k++){const xx=x-40-k*27;if(xx>PX+30){ctx.moveTo(xx+4,ly-3);ctx.lineTo(xx,ly);ctx.lineTo(xx+4,ly+3);}}ctx.stroke();
    }
  }
  if(!r.off&&r.w>=1){
    const cy=r.y+r.h/2;ctx.lineCap='round';ctx.strokeStyle='#152e25';ctx.lineWidth=5.4;ctx.beginPath();ctx.moveTo(r.x+8,cy);ctx.lineTo(r.x+r.w-3,cy);ctx.stroke();
    ctx.strokeStyle='#e8d49b';ctx.lineWidth=2.3;ctx.stroke();
    artPoly([[r.x,cy],[r.x+12,cy-4],[r.x+9,cy],[r.x+12,cy+4]],'#fff0cc','#20372c',1.2);
    artPoly([[r.x+r.w-12,cy-1],[r.x+r.w-2,cy-5],[r.x+r.w-4,cy]],'#d77d59','#253b2e',.8);
    artPoly([[r.x+r.w-12,cy+1],[r.x+r.w-2,cy+5],[r.x+r.w-4,cy]],'#b75c47','#253b2e',.8);
  }
  ctx.restore();
}
function extraWall(world,r,o,pending){
 const c=EXTRA_WORLDS[world];ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.w,r.h);ctx.clip();
 const g=ctx.createLinearGradient(r.x,0,r.x+r.w,0);g.addColorStop(0,c.stone);g.addColorStop(.65,c.shade);g.addColorStop(1,c.ink);ctx.fillStyle=g;ctx.fillRect(r.x,r.y,r.w,r.h);
 if(world==='sky'||world==='jungle'){
  ctx.strokeStyle=world==='sky'?'#a4ad9e':'#2c493c';ctx.lineWidth=2;ctx.beginPath();for(let y=r.y+22;y<r.y+r.h;y+=26){ctx.moveTo(r.x,y);ctx.lineTo(r.x+r.w,y);}ctx.stroke();
  for(let y=r.y+14;y<r.y+r.h-8;y+=38){const x=r.x+r.w/2;artPoly([[x,y-6],[x+5,y],[x,y+6],[x-5,y]],c.accent);}
  if(world==='jungle'){
   ctx.strokeStyle='#91a75c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(r.x+7,r.y);ctx.bezierCurveTo(r.x+r.w*.7,r.y+r.h*.3,r.x+r.w*.2,r.y+r.h*.7,r.x+r.w-8,r.y+r.h);ctx.stroke();
   for(let k=0;k<5;k++)extraLeaf(r.x+8+hash(o.seed+k)*Math.max(1,r.w-16),r.y+hash(o.seed*3+k)*r.h,5,13,k,'#73974d');
  }else{ctx.fillStyle='#e9ce92';ctx.fillRect(r.x+3,r.y+5,r.w-6,6);ctx.fillRect(r.x+3,r.y+r.h-11,r.w-6,6);}
 }else if(world==='space'){
  const tip=o.floor?r.y:r.y+r.h;ctx.fillStyle='#253249';ctx.fillRect(r.x+7,r.y+7,Math.max(1,r.w-14),Math.max(1,r.h-14));
  for(let y=r.y+13;y<r.y+r.h-8;y+=19){ctx.fillStyle='#8c9cb6';ctx.fillRect(r.x+8,y,Math.max(1,r.w-16),7);}
  ctx.fillStyle='#e4b0d7';ctx.fillRect(r.x,tip-(o.floor?0:9),r.w,9);ctx.fillStyle='#78f0e4';ctx.fillRect(r.x+r.w*.4,r.y+r.h*.5,r.w*.2,5);

 }else if(world==='volcano'){
  const step=Math.max(14,r.w/4);
  for(let k=0;k<Math.ceil(r.w/step);k++){
   const x=r.x+k*step,y=r.y+hash(o.seed+k)*11;
   artPoly([[x,r.y],[x+step*.3,r.y],[x+step*.3,r.y+r.h],[x,r.y+r.h]],'#523b40');
   ctx.fillStyle='#281e29';ctx.fillRect(x+step*.34,r.y,step*.56,r.h);
   ctx.strokeStyle='#78514b';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,r.y);ctx.lineTo(x,r.y+r.h);ctx.stroke();
   ctx.strokeStyle='#f48a48';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x+step*.3,y+r.h*.2);ctx.lineTo(x+step*.65,y+r.h*.35);ctx.lineTo(x+step*.35,y+r.h*.6);ctx.lineTo(x+step*.55,y+r.h*.8);ctx.stroke();
  }
  const tip=o.floor?r.y:r.y+r.h;ctx.fillStyle='#efa16b';ctx.fillRect(r.x,tip-(o.floor?0:4),r.w,4);ctx.fillStyle='#241c25';ctx.fillRect(r.x+4,tip+(o.floor?5:-8),Math.max(1,r.w-8),3);
 }else if(world==='nightmare'){
  const bark=ctx.createLinearGradient(r.x,0,r.x+r.w,0);bark.addColorStop(0,'#4d536b');bark.addColorStop(.16,'#30374d');bark.addColorStop(.62,'#141e30');bark.addColorStop(1,'#3b435b');ctx.fillStyle=bark;ctx.fillRect(r.x,r.y,r.w,r.h);
  for(let k=0;k<6;k++){const x=r.x+r.w*(.08+k*.17);ctx.strokeStyle=k%2?'#151c2c':'#5d6077';ctx.lineWidth=k%2?3:1;ctx.beginPath();ctx.moveTo(x,r.y);ctx.bezierCurveTo(x+8,r.y+r.h*.24,x-8,r.y+r.h*.65,x+4,r.y+r.h);ctx.stroke();}
  for(let k=0;k<5;k++){const y=r.y+r.h*(.12+k*.19),x=k%2?r.x:r.x+r.w,d=k%2?1:-1;artPoly([[x,y-10],[x+d*13,y-3],[x+d*8,y+8],[x+d*3,y+3]],'#7b7184');}
  const knot=r.y+r.h*(.3+hash(o.seed)*.4);ctx.strokeStyle='#777389';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(r.x+r.w*.48,knot,r.w*.2,Math.min(20,r.h*.14),-.15,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#080e1b';ctx.beginPath();ctx.ellipse(r.x+r.w*.49,knot,r.w*.12,Math.min(14,r.h*.1),-.15,0,Math.PI*2);ctx.fill();
 }else{
  ctx.strokeStyle='#fff1df';ctx.lineWidth=9;ctx.beginPath();for(let x=r.x-r.h;x<r.x+r.w+r.h;x+=25){ctx.moveTo(x,r.y);ctx.lineTo(x+r.h,r.y+r.h);}ctx.stroke();
  for(const y of [r.y+5,r.y+r.h-7])factoryPanel(r.x+2,y,r.w-4,5,'#e4b486',2);
 }
 ctx.restore();glow(c.edge,10);ctx.strokeStyle=pending?'#fff6db':c.edge;ctx.lineWidth=2;if(pending)ctx.setLineDash([8,6]);ctx.strokeRect(r.x+1,r.y+1,Math.max(0,r.w-2),Math.max(0,r.h-2));ctx.setLineDash([]);ctx.shadowBlur=0;
}
function extraMid(world,r,o){
 const c=EXTRA_WORLDS[world],cx=r.x+r.w/2,cy=r.y+r.h/2,swing=o.motion==='sun'||o.motion==='bounce';ctx.save();
 if(o.motion==='bounce'&&beatPos<o.meet){
  // the path still ahead, as a dotted candy trail, and a ring where it strikes as it reaches you
  ctx.fillStyle='rgba(176,30,110,.8)';
  for(let b=beatPos+0.07;b<o.meet;b+=0.07){const q=gobPos(o,b);ctx.beginPath();ctx.arc(sx(q.xb),q.y,2.6,0,Math.PI*2);ctx.fill();}
  const ry=o.side===1?cBot-3:cTop+3,pul=0.5+0.5*Math.sin(t*12);glow('#ff7fbf',10);ctx.strokeStyle=`rgba(255,120,190,${0.6+0.4*pul})`;ctx.lineWidth=3;
  ctx.fillStyle=`rgba(255,80,170,${0.25+0.2*pul})`;ctx.beginPath();ctx.ellipse(sx(o.meet),ry,28,9,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.shadowBlur=0;
 }
 if(o.motion==='sun'){
  const I=cBot-cTop,R=sunR(),L=I-R-2,px=sx(o.pivot),py=o.anchorTop?cTop:cBot,d=o.anchorTop?1:-1;
  ctx.strokeStyle='rgba(244,210,140,.22)';ctx.lineWidth=1.5;ctx.setLineDash([3,7]);ctx.beginPath();
  for(let k=0;k<=24;k++){const sw=sunSwing(),a=-sw+2*sw*k/24,xx=px+L*Math.sin(a),yy=py+d*L*Math.cos(a);k?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);}ctx.stroke();ctx.setLineDash([]);
  ctx.strokeStyle='#8a7a52';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(cx,cy);ctx.stroke();
  ctx.fillStyle='#d9bd7e';ctx.beginPath();ctx.arc(px,py,6,0,Math.PI*2);ctx.fill();
 }
 ctx.beginPath();if(swing)ctx.ellipse(cx,cy,r.w*.48,r.h*.48,0,0,Math.PI*2);else ctx.rect(r.x,r.y,r.w,r.h);
 const g=ctx.createLinearGradient(r.x,r.y,r.x+r.w,r.y+r.h);g.addColorStop(0,c.stone);g.addColorStop(1,c.shade);ctx.fillStyle=g;ctx.fill();glow(c.edge,12);ctx.strokeStyle=c.edge;ctx.lineWidth=2;ctx.stroke();ctx.shadowBlur=0;ctx.clip();
 if(world==='candy'){
  ctx.save();ctx.translate(cx,cy);ctx.scale(r.w*.4,r.h*.4);ctx.rotate(settings.reducedMotion?o.seed:beatPos*.7+o.seed);
  for(let k=0;k<6;k++){const a=k*Math.PI/3;artPoly([[0,0],[Math.cos(a)*1.4,Math.sin(a)*1.4],[Math.cos(a+.4)*1.4,Math.sin(a+.4)*1.4]],k%2?'#a6e1d1':'#fff0d8');}ctx.restore();
 }else if(world==='space'){
  ctx.strokeStyle='#5f6e92';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(r.x,r.y);ctx.lineTo(r.x+r.w,r.y+r.h);ctx.moveTo(r.x+r.w,r.y);ctx.lineTo(r.x,r.y+r.h);ctx.stroke();
  factoryPanel(cx-r.w*.22,cy-r.h*.17,r.w*.44,r.h*.34,'#222b45',2,'#9a9dd6');ctx.fillStyle='#8bf8e8';ctx.fillRect(cx-3,cy-3,6,6);

 }else if(world==='volcano'){
  ctx.fillStyle='#302331';ctx.fillRect(r.x,r.y,r.w,r.h);
  artPoly([[r.x,r.y],[cx,r.y+r.h*.15],[cx+r.w*.1,cy],[r.x,cy+r.h*.17]],'#604047');
  artPoly([[r.x+r.w,r.y],[cx,r.y+r.h*.15],[cx+r.w*.1,cy],[r.x+r.w,cy+r.h*.28]],'#432c37');
  ctx.strokeStyle='#f79a5c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(r.x+r.w*.1,r.y+r.h*.3);ctx.lineTo(cx+r.w*.1,cy);ctx.lineTo(r.x+r.w*.9,r.y+r.h*.35);ctx.moveTo(cx+r.w*.1,cy);ctx.lineTo(cx-r.w*.1,r.y+r.h*.9);ctx.stroke();
  ctx.strokeStyle='#ffc17a';ctx.lineWidth=.8;ctx.stroke();
 }else if(world==='nightmare'){
  // A bound, haunted relic; its whole rectangle remains visibly solid.
  ctx.fillStyle='#2b344c';ctx.fillRect(r.x,r.y,r.w,r.h);ctx.strokeStyle='#6b718d';ctx.lineWidth=2;ctx.strokeRect(r.x+5,r.y+5,Math.max(0,r.w-10),Math.max(0,r.h-10));
  for(const d of [-1,1]){ctx.strokeStyle='#111a2e';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(cx+d*r.w*.45,r.y);ctx.lineTo(cx-d*r.w*.4,r.y+r.h);ctx.stroke();ctx.strokeStyle='#77809a';ctx.lineWidth=1;ctx.stroke();}
  ctx.fillStyle='#10172a';ctx.beginPath();ctx.ellipse(cx,cy,r.w*.24,r.h*.2,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#a9b0d7';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(cx,cy,r.w*.24,r.h*.2,0,0,Math.PI*2);ctx.stroke();
 }else if(world==='sky'){
  ctx.save();ctx.translate(cx,cy);ctx.scale(r.w*.4,r.h*.4);ctx.strokeStyle='#f4d28c';ctx.lineWidth=.08;ctx.beginPath();ctx.arc(0,0,.55,0,Math.PI*2);ctx.stroke();
  for(let k=0;k<8;k++){const a=k*Math.PI/4;ctx.beginPath();ctx.moveTo(Math.cos(a)*.67,Math.sin(a)*.67);ctx.lineTo(Math.cos(a)*.9,Math.sin(a)*.9);ctx.stroke();}
  artPoly([[0,-.4],[.25,0],[0,.4],[-.25,0]],'#f6dc9d');ctx.restore();
 }else{
  ctx.fillStyle=c.ink;ctx.fillRect(cx-r.w*.25,cy-r.h*.27,r.w*.5,r.h*.53);ctx.fillStyle=c.accent;
  ctx.fillRect(cx-r.w*.19,cy-r.h*.13,r.w*.12,r.h*.09);ctx.fillRect(cx+r.w*.07,cy-r.h*.13,r.w*.12,r.h*.09);
  artPoly([[cx,cy],[cx+5,cy+r.h*.18],[cx-5,cy+r.h*.18]],c.accent);
  ctx.strokeStyle=c.accent;ctx.lineWidth=2;ctx.strokeRect(r.x+5,r.y+7,Math.max(0,r.w-10),Math.max(0,r.h-14));
 }
 ctx.restore();
}
function extraPickup(world,x,y,rr){
 if(world==='pond'){pondFly(x,y,rr);return;}
 ctx.save();ctx.translate(x,y);const c=EXTRA_WORLDS[world];
 if(world==='space'){
  glow('#b2e8ff',18);const points=[];for(let k=0;k<6;k++){const a=k*Math.PI/3;points.push([Math.cos(a)*rr,Math.sin(a)*rr]);}artPoly(points,'#bcc6e9','#edecff',1.2);ctx.shadowBlur=0;ctx.fillStyle='#20334c';ctx.beginPath();ctx.arc(0,0,rr*.65,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#8bfff0';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,rr*.38,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#d8ffff';ctx.fillRect(-1,-rr*.2,2,rr*.4);ctx.restore();return;
 }
 glow(world==='jungle'?'#ffcf79':world==='candy'?'#bdfff0':'#ffe7a4',18);
 if(world==='sky'){
  // A dark silhouette and saturated core keep pickups readable over clouds and stone.
  ctx.shadowBlur=0;artHalo(0,0,rr*2.1,'rgba(255,208,75,.16)');
  ctx.strokeStyle='#17334a';ctx.lineWidth=3.2;ctx.beginPath();
  for(let k=0;k<4;k++){const a=k*Math.PI/2;ctx.moveTo(Math.cos(a)*rr*1.15,Math.sin(a)*rr*1.15);ctx.lineTo(Math.cos(a)*rr*1.55,Math.sin(a)*rr*1.55);}ctx.stroke();
  ctx.fillStyle='#17334a';ctx.beginPath();ctx.arc(0,0,rr*1.25,0,Math.PI*2);ctx.fill();
  const sunstone=ctx.createRadialGradient(-rr*.28,-rr*.32,1,0,0,rr*1.05);sunstone.addColorStop(0,'#fff3b1');sunstone.addColorStop(.55,'#ffd34f');sunstone.addColorStop(1,'#df982c');
  ctx.fillStyle=sunstone;ctx.beginPath();ctx.arc(0,0,rr*1.02,0,Math.PI*2);ctx.fill();
  artPoly([[0,-rr*.7],[rr*.34,0],[0,rr*.7],[-rr*.34,0]],'#fff9df');
  ctx.strokeStyle='#ffda6a';ctx.lineWidth=1.4;ctx.beginPath();for(let k=0;k<4;k++){const a=k*Math.PI/2;ctx.moveTo(Math.cos(a)*rr*1.22,Math.sin(a)*rr*1.22);ctx.lineTo(Math.cos(a)*rr*1.55,Math.sin(a)*rr*1.55);}ctx.stroke();

 }else if(world==='jungle'){
  ctx.shadowBlur=0;artHalo(0,0,rr*1.8,'rgba(255,183,65,.12)');
  const amber=ctx.createLinearGradient(-rr,-rr,rr,rr);amber.addColorStop(0,'#fff1bc');amber.addColorStop(.35,'#ffc75b');amber.addColorStop(1,'#b96925');
  artPoly([[0,-rr*1.2],[rr*.8,-rr*.5],[rr*.85,rr*.45],[0,rr*1.15],[-rr*.8,rr*.45],[-rr*.75,-rr*.55]],amber,'#23382d',2);
  artPoly([[0,-rr*.8],[rr*.23,-rr*.1],[0,rr*.7],[-rr*.24,0]],'#f6e3a3');ctx.strokeStyle='#7c6e31';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-rr*.25,rr*.25);ctx.lineTo(rr*.25,-rr*.3);ctx.stroke();
 }else if(world==='volcano'){
  // Cool turquoise iridescence separates the opal from orange lava and sparks.
  ctx.shadowBlur=0;artHalo(0,0,rr*2,'rgba(91,244,207,.17)');
  const opal=ctx.createLinearGradient(-rr,-rr,rr,rr);opal.addColorStop(0,'#ffedbc');opal.addColorStop(.4,'#ffb258');opal.addColorStop(1,'#b7443a');
  const pts=[[0,-rr*1.18],[rr*.95,-rr*.25],[rr*.58,rr*1.05],[-rr*.58,rr*1.05],[-rr*.95,-rr*.25]];artPoly(pts,'#112e32','#89ead8',1.5);ctx.save();ctx.scale(.77,.77);artPoly(pts,opal);ctx.restore();
  artPoly([[0,-rr*.8],[rr*.4,-rr*.1],[0,rr*.5],[-rr*.28,-rr*.15]],'#d8ffdb');ctx.strokeStyle='#62e3d2';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-rr*.5,rr*.45);ctx.lineTo(rr*.48,rr*.1);ctx.stroke();
 }else if(world==='nightmare'){
  ctx.shadowBlur=0;artHalo(0,0,rr*2.7,'rgba(255,206,125,.18)');const flick=settings.reducedMotion?0:Math.sin(t*7+x*.05)*.08;
  // A cool rim and warm core keep the flame recognizable in the headlight and lightning.
  ctx.fillStyle='#b8e4eb';ctx.beginPath();ctx.moveTo(rr*.12,-rr*(1.55+flick));ctx.bezierCurveTo(rr*.2,-rr*.4,rr*1.1,-rr*.3,rr*.7,rr*.65);ctx.quadraticCurveTo(0,rr*1.35,-rr*.68,rr*.55);ctx.quadraticCurveTo(-rr*.9,-rr*.25,rr*.12,-rr*(1.55+flick));ctx.fill();
  const flame=ctx.createLinearGradient(0,-rr,0,rr);flame.addColorStop(0,'#fff8df');flame.addColorStop(.55,'#ffd17e');flame.addColorStop(1,'#ec8a50');ctx.fillStyle=flame;ctx.beginPath();ctx.moveTo(0,-rr*.95);ctx.bezierCurveTo(rr*.2,-rr*.15,rr*.65,rr*.1,rr*.38,rr*.65);ctx.quadraticCurveTo(0,rr*.95,-rr*.38,rr*.55);ctx.quadraticCurveTo(-rr*.62,rr*.05,0,-rr*.95);ctx.fill();
  ctx.fillStyle='#fffcee';ctx.beginPath();ctx.ellipse(0,rr*.32,rr*.18,rr*.34,0,0,Math.PI*2);ctx.fill();
 }else{
  ctx.shadowBlur=0;artHalo(0,0,rr*2,'rgba(179,255,221,.13)');
  artPoly([[-rr*.65,0],[-rr*1.45,-rr*.65],[-rr*1.45,rr*.65]],'#a6edcf','#583449',1.5);artPoly([[rr*.65,0],[rr*1.45,-rr*.65],[rr*1.45,rr*.65]],'#a6edcf','#583449',1.5);
  const mint=ctx.createLinearGradient(-rr,-rr,rr,rr);mint.addColorStop(0,'#f3ffda');mint.addColorStop(.45,'#bcf6d5');mint.addColorStop(1,'#57bca9');factoryPanel(-rr*.85,-rr*.7,rr*1.7,rr*1.4,mint,rr*.35,'#583449');
  ctx.strokeStyle='#fff9ea';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-rr*.35,-rr*.55);ctx.lineTo(rr*.3,rr*.55);ctx.stroke();ctx.fillStyle='#fffbea';ctx.beginPath();ctx.arc(-rr*.35,-rr*.27,rr*.14,0,Math.PI*2);ctx.fill();
 }

 ctx.restore();
}
function extraPlayer(world,p){
 if(world==='pond'){frog(p);return;}
 flipXform(p,world==='candy'?.3:.2);
 if(world==='sky'){
  glow('#fff1c3',10);artPoly([[-13,4],[-5,-3],[7,-8],[14,1],[4,7]],'#f5e3bb','#fff8dc');ctx.shadowBlur=0;artPoly([[-6,2],[-3,-10],[6,1]],'#4e9bb0');artPoly([[0,4],[12,7],[4,10]],'#cc9a56');ctx.fillStyle='#254d63';ctx.beginPath();ctx.arc(6,-1,2.3,0,Math.PI*2);ctx.fill();
 }else if(world==='jungle'){
  ctx.strokeStyle='#c6a25d';ctx.lineWidth=2;for(let i=0;i<3;i++){const y=-6+i*6;ctx.beginPath();ctx.moveTo(-7,y);ctx.lineTo(-13,y+4);ctx.moveTo(7,y);ctx.lineTo(13,y+4);ctx.stroke();}
  const shell=ctx.createLinearGradient(-9,-10,9,10);shell.addColorStop(0,'#f1d48b');shell.addColorStop(.5,'#b8a65b');shell.addColorStop(1,'#547c4c');glow('#d4f29c',8);ctx.fillStyle=shell;ctx.beginPath();ctx.ellipse(0,1,9,11,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#315b43';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(0,12);ctx.stroke();ctx.fillStyle='#214638';ctx.beginPath();ctx.ellipse(1,-9,5,4,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#b2ffe0';ctx.fillRect(2,-11,2,2);
 }else if(world==='space'){
  ctx.fillStyle='#777da9';ctx.fillRect(-14,-4,6,11);ctx.fillRect(9,-4,5,11);glow('#c8caff',10);ctx.fillStyle='#e1e7f6';ctx.beginPath();ctx.ellipse(0,0,11,11,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#242f4f';ctx.beginPath();ctx.ellipse(3,-1,7,6,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#99fff2';ctx.beginPath();ctx.arc(5,-1,3,0,Math.PI*2);ctx.fill();ctx.fillStyle='#a5b6cf';ctx.fillRect(-7,10,5,3);ctx.fillRect(3,10,5,3);

 }else if(world==='volcano'){
  const wig=settings.reducedMotion?0:Math.sin(t*10)*1.5;
  ctx.strokeStyle='#49202b';ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-5,1);ctx.quadraticCurveTo(-13,-5+wig,-17,2);ctx.stroke();ctx.strokeStyle='#f78645';ctx.lineWidth=3;ctx.stroke();
  ctx.strokeStyle='#ffc37c';ctx.lineWidth=2;ctx.beginPath();for(const [lx,d] of [[-4,1],[5,1],[-4,-1],[5,-1]]){ctx.moveTo(lx,d*3);ctx.lineTo(lx+(lx<0?-3:3),d*8);ctx.lineTo(lx+(lx<0?-5:5),d*8);}ctx.stroke();
  const body=ctx.createLinearGradient(-8,-6,12,6);body.addColorStop(0,'#ffe0a0');body.addColorStop(.5,'#fba44c');body.addColorStop(1,'#cf543c');ctx.fillStyle=body;ctx.strokeStyle='#362131';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(0,0,9,5.8,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.ellipse(10,-1,5,4.5,0,0,Math.PI*2);ctx.fill();ctx.stroke();
  for(const [x,y] of [[-4,-2],[1,1],[4,-2]]){ctx.fillStyle='#664042';ctx.beginPath();ctx.arc(x,y,1.4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffd88b';ctx.beginPath();ctx.arc(x-.3,y-.4,.55,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#172333';ctx.beginPath();ctx.arc(12,-2,1.7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#c6fff0';ctx.fillRect(12,-3,1,1);ctx.lineCap='butt';
 }else if(world==='nightmare'){
  const hull=ctx.createLinearGradient(-10,-7,10,8);hull.addColorStop(0,'#a6adcb');hull.addColorStop(.4,'#515b7a');hull.addColorStop(1,'#252d46');
  artPoly([[-13,6],[-10,-5],[6,-8],[14,0],[11,5],[3,8]],hull,'#bdc7e1',1);
  ctx.fillStyle='#14253a';ctx.beginPath();ctx.ellipse(1,-3,5,3,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#8fd5e0';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#d3ffff';ctx.fillRect(-1,-5,3,1);
  ctx.fillStyle='#313a54';ctx.fillRect(-10,6,17,2);ctx.fillStyle='#9ba5bc';ctx.fillRect(-8,7,3,2);ctx.fillRect(3,7,3,2);
  artHalo(13,1,13,'rgba(255,224,140,.24)');ctx.fillStyle='#eee4bf';ctx.beginPath();ctx.arc(13,1,3.1,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fffcef';ctx.beginPath();ctx.arc(13.5,.5,1.6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#e48a65';ctx.fillRect(-15,0,3,3);
 }else{
  const sugar=ctx.createLinearGradient(-10,-11,10,11);sugar.addColorStop(0,'#fffaf0');sugar.addColorStop(1,'#f0c6ce');glow('#fff5ea',9);factoryPanel(-11,-11,22,24,sugar,4,'#fff5df');ctx.shadowBlur=0;ctx.fillStyle='#734157';ctx.fillRect(1,-4,3,4);ctx.fillRect(7,-4,2,4);ctx.strokeStyle='#a45d75';ctx.lineWidth=1;ctx.beginPath();ctx.arc(5,3,3,0,Math.PI);ctx.stroke();ctx.fillStyle='#c3b1dd';ctx.fillRect(-6,-7,3,1);ctx.fillStyle='#9cd5c1';ctx.fillRect(-5,4,2,2);
 }
 ctx.restore();
}

function artHazardDetails(r, o, world) {
  ctx.save();
  if (world === 'cave') {
    if (o.type === 'wall') {
      spikePath(r, o); ctx.clip();
      const tip = o.floor ? r.y : r.y + r.h, base = o.floor ? r.y + r.h : r.y;
      const cx = r.x + r.w * 0.53;
      artPoly([[cx, tip + (base - tip) * 0.04], [r.x + r.w * 0.26, base], [cx + r.w * 0.12, base]], 'rgba(182,137,211,0.18)');
      artPoly([[cx, tip + (base - tip) * 0.07], [cx + r.w * 0.12, base], [r.x + r.w, base]], 'rgba(5,6,25,0.23)');
      for (let k = 0; k < 4; k++) {
        const y = tip + (base - tip) * (0.22 + k * 0.2);
        ctx.strokeStyle = 'rgba(210,141,255,0.26)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(r.x, y); ctx.lineTo(cx, y + (base - tip) * 0.04); ctx.lineTo(r.x + r.w, y - 8); ctx.stroke();
      }
      ctx.save(); ctx.translate(cx, base); if (!o.floor) ctx.scale(1, -1);
      for (let k = 0; k < 3; k++) artCrystal((k - 1) * r.w * 0.16, -r.h * 0.18, Math.min(10, r.w * 0.18), Math.min(r.h * 0.36, 34 + hash(o.seed + k) * 25), k === 1 ? 183 : 279, 0.9, (k - 1) * 0.09);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w * 0.4, r.h * 0.39, 0, 0, Math.PI * 2); ctx.clip();
      artCrystal(r.x + r.w * 0.48, r.y + r.h * 0.73, r.w * 0.3, r.h * 0.55, 182, 0.7, 0.1);
      artCrystal(r.x + r.w * 0.7, r.y + r.h * 0.65, r.w * 0.2, r.h * 0.35, 267, 0.8, -0.1);
    }
  } else if (world === 'sea') {
    if (o.type === 'wall') {
      spikePath(r, o); ctx.clip();
      if (o.floor) {
        const ch = (340 + hash(o.seed + 1) * 50) % 360;
        artCoral(r.x + r.w * 0.45, r.y + r.h, r.h * 0.95, o.seed, `hsl(${ch},80%,77%)`, 0.42);
        artCoral(r.x + r.w * 0.65, r.y + r.h, r.h * 0.6, o.seed + 3, `hsl(${ch},90%,38%)`, 0.6);
      } else {
        artPoly([[r.x, r.y], [r.x + r.w * 0.5, r.y + r.h], [r.x + r.w * 0.3, r.y]], 'rgba(255,255,255,0.24)');
        artPoly([[r.x + r.w * 0.65, r.y], [r.x + r.w * 0.5, r.y + r.h], [r.x + r.w, r.y]], 'rgba(24,68,129,0.2)');
      }
    } else {
      const cx = r.x + r.w / 2, by = r.y + r.h * 0.55;
      ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
      for (let k = 0; k < 5; k++) {
        const x = r.x + r.w * (0.16 + k * 0.17);
        ctx.strokeStyle = 'rgba(255,210,247,0.55)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx, r.y + 3); ctx.quadraticCurveTo(x, r.y + 5, x, by - 2); ctx.stroke();
      }
      artHalo(cx, by - r.h * 0.12, Math.max(2, r.w * 0.32), 'rgba(255,214,252,0.4)');
    }

  }
  ctx.restore();
}

function drawZeroZones() {
  for (const z of zeroZones) {
    const x = sx(z.b), w = (z.e - z.b) * PPB; if (x > W || x + w < 0) continue;
    ctx.save(); ctx.fillStyle = 'rgba(141,129,215,0.095)'; ctx.fillRect(x, cTop, w, cBot - cTop);
    glow('#b9a6ff', 10); ctx.strokeStyle = 'rgba(205,190,255,0.85)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(x, cTop); ctx.lineTo(x, cBot); ctx.moveTo(x + w, cTop); ctx.lineTo(x + w, cBot); ctx.stroke(); ctx.setLineDash([]);
    for(const bx of [x,x+w])for(const yy of [cTop+5,cBot-5]){ctx.fillStyle='#d5f5ff';ctx.fillRect(bx-3,yy-3,6,6);}
    const I = cBot - cTop, clock=settings.reducedMotion?0:t;
    for (let k = 0; k < 14; k++) { const sx2 = x + ((hash(z.b + k) * w + clock * 12 * (k % 2 ? 1 : -1)) % w + w) % w, sy = cTop + ((hash(z.b + k + 50) * I + clock * 9 * (k % 3 - 1)) % I + I) % I;
      ctx.fillStyle = 'rgba(220,210,255,0.5)'; ctx.fillRect(sx2, sy, 2, 2); }
    const sg = player.sticky;
    if (sg && !player.grounded && sg.b >= z.b && sg.b <= z.e) {   // the gap you are lined up with lights up
      const gx = sx(sg.b), gw = sg.wb * PPB, gy = cTop + sg.gc * (cBot - cTop), gh = gateGap();
      ctx.fillStyle = 'rgba(140,255,200,0.16)'; ctx.fillRect(gx - 40, gy - gh / 2, gw + 80, gh);
      glow('#8cffc8', 12); ctx.strokeStyle = 'rgba(140,255,200,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(gx - 40, gy - gh / 2); ctx.lineTo(gx + gw + 40, gy - gh / 2); ctx.moveTo(gx - 40, gy + gh / 2); ctx.lineTo(gx + gw + 40, gy + gh / 2); ctx.stroke(); ctx.shadowBlur = 0;
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgba(220,210,255,0.85)'; ctx.font = '700 12px system-ui,sans-serif'; ctx.fillText('ZERO-G', x + 10, cTop + 20); ctx.restore();
  }
}
function drawCurrents() {
  ctx.save();ctx.beginPath();ctx.rect(0,cTop,W,cBot-cTop);ctx.clip();
  for(const current of currents) {
    const x=sx(current.b),width=current.wb*PPB;if(x>W||x+width<0)continue;
    const g=ctx.createLinearGradient(x,0,x+width,0);g.addColorStop(0,'rgba(76,222,228,0)');g.addColorStop(0.5,'rgba(76,222,228,0.095)');g.addColorStop(1,'rgba(76,222,228,0)');
    ctx.fillStyle=g;ctx.fillRect(x,cTop,width,cBot-cTop);
    ctx.strokeStyle='rgba(146,250,252,0.5)';ctx.lineWidth=1.5;
    const drift=settings.reducedMotion?0:(beatPos*35)%50;
    for(let xx=x+26;xx<x+width-16;xx+=42)for(let y=cTop+52;y<cBot-30;y+=50) {
      const yy=y+current.dir*drift;ctx.beginPath();ctx.moveTo(xx-5,yy-current.dir*5);ctx.lineTo(xx,yy);ctx.lineTo(xx+5,yy-current.dir*5);ctx.stroke();
    }
    ctx.font='700 10px system-ui,sans-serif';ctx.textAlign='left';ctx.fillStyle='#ceffff'; ctx.shadowColor='#001727';ctx.shadowBlur=liteFX ? 0 : 4;
    if (vertical) { ctx.save(); ctx.translate(x + 14, cTop + 24); ctx.transform(0, 1, 1, 0, 0, 0); ctx.fillText(current.dir < 0 ? 'CURRENT \u2190' : 'CURRENT \u2192', 0, 0); ctx.restore(); }
    else ctx.fillText(current.dir<0?'RISING CURRENT':'FALLING CURRENT',x+14,cTop+24);
    ctx.shadowBlur=0;
  }
  ctx.restore();
}

function textLines(text,width,size=17,weight=500){
 ctx.font=`${weight} ${size}px system-ui,sans-serif`;
 const lines=[];let line='';for(const word of text.split(/\s+/)){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>width){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);return lines;
}
function fitText(text,size,width,weight=900) {
  ctx.font=`${weight} ${size}px system-ui,sans-serif`;
  while(ctx.measureText(text).width>width&&size>10){size--;ctx.font=`${weight} ${size}px system-ui,sans-serif`;}
}

function worldXform() {
  if (vertical) ctx.setTransform(0, dpr * scale, dpr * scale, 0, 0, 0);   // game +x points down the screen: player near the top, floor on the right
  else ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  ctx.translate(0, offY);
}
// Tie the pickup to the actual moving edges in every world. These marks add no shake or
// full-screen flash; reduced motion keeps both the chevrons and label stationary.
function drawOrbFeedback() {
  if (!orbFeedback || state !== 'play' || tr) return;
  const f = orbFeedback, fade = Math.min(1, f.life / 0.25);
  const x = Math.max(PX + PS + 26, Math.min(W - 30, f.x));
  ctx.save(); ctx.shadowBlur = 0; ctx.globalAlpha = fade;
  if (!f.full) {
    const inset = settings.reducedMotion ? 12 : 7 + 10 * f.life / 1.1;
    ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (const [edge, dir] of [[cTop, -1], [cBot, 1]]) {
      ctx.moveTo(x - 24, edge); ctx.lineTo(x + 24, edge);
      const tip = edge - dir * inset;
      ctx.moveTo(x - 6, tip - dir * 6); ctx.lineTo(x, tip); ctx.lineTo(x + 6, tip - dir * 6);
    }
    ctx.stroke();
  }
  // Match the existing upright popup transform when the gameplay track is rotated.
  const y = f.y - (settings.reducedMotion ? 0 : (1.1 - f.life) * 10);
  ctx.translate(f.x, y); if (vertical) ctx.transform(0, 1, 1, 0, 0, 0);
  const text = f.full ? 'CORRIDOR FULL' : 'MORE ROOM';
  ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const width = ctx.measureText(text).width + 18;
  ctx.fillStyle = 'rgba(5,12,24,0.9)'; ctx.fillRect(-width / 2, -12, width, 24);
  ctx.fillStyle = '#ffe08a'; ctx.fillText(text, 0, 0);
  ctx.restore();
}

function render() {
  liteFX = touchDevice.matches && worldNow() === 'sea';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#05060f';
  ctx.fillRect(0, 0, cv.width, cv.height);

  const sxk = settings.reducedMotion?0:(Math.random() - 0.5) * shake, syk = settings.reducedMotion?0:(Math.random() - 0.5) * shake;
  worldXform(); ctx.translate(sxk, syk);

  const hue = hueNow();
  const main = `hsl(${hue},100%,60%)`;
  const alt = `hsl(${(hue + 150) % 360},100%,62%)`;
  const pulse = state === 'play' && !settings.reducedMotion ? Math.pow(1 - (beatPos % 1), 4) : 0;
  const danger = state === 'play' ? Math.max(0, Math.min(1, (110 - hh) / 80)) : 0;
  const blink = settings.reducedMotion?0.5:danger > 0 ? 0.5 + 0.5 * Math.sin(t * (8 + danger * 14)) : 0;
  const railHue = hue + ((hue < 180 ? 0 : 360) - hue) * danger;
  const rail = `hsl(${railHue},100%,${60 + 15 * blink * danger}%)`;
  const yMin = -offY - 50, yMax = H + offY + 50;
  const world = worldNow(), cave = world === 'cave', scroll = beatPos * PPB + warpScroll;
  const sceneryScroll=settings.reducedMotion?0:scroll;
  const gridOffset=settings.reducedMotion?0:bgOff;

  if (world !== 'neon') {
    if (cave) { renderUprightBG(s=>caveBG(s,hue,pulse),sceneryScroll); caveEdges(sceneryScroll, rail, pulse, yMin, yMax, hue); }
    else if (world === 'sea') { seaPanorama(sceneryScroll); seaGlass(sceneryScroll, rail, pulse); }
    else if(EXTRA_WORLDS[world]){extraBG(world,sceneryScroll);extraEdges(world,sceneryScroll,rail,pulse,yMin,yMax);}
    else { renderUprightBG(factoryBG,sceneryScroll); factoryEdges(sceneryScroll, rail, pulse, yMin, yMax); }
    ctx.fillStyle = `rgba(${DUST_COL[world]},0.55)`;
    for (const d of dust) ctx.fillRect(d.x, d.y, 2, 2);
  } else {
  // corridor background grid
  ctx.save();
  ctx.beginPath(); ctx.rect(0, cTop, W, cBot - cTop); ctx.clip();
  const grd = ctx.createLinearGradient(0, cTop, 0, cBot);
  grd.addColorStop(0, `hsla(${hue},80%,12%,0.6)`);
  grd.addColorStop(0.5, 'rgba(5,6,15,0)');
  grd.addColorStop(1, `hsla(${hue},80%,12%,0.6)`);
  ctx.fillStyle = grd; ctx.fillRect(0, cTop, W, cBot - cTop);
  ctx.strokeStyle = `hsla(${hue},100%,60%,${0.07 + pulse * 0.06})`; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = -gridOffset; x < W; x += 60) { ctx.moveTo(x, cTop); ctx.lineTo(x, cBot); }
  for (let y = CY - Math.floor(hh / 60) * 60; y < cBot; y += 60) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();
  ctx.restore();

  // crushing walls outside the corridor
  ctx.fillStyle = `hsla(${railHue},60%,${8 + danger * 6}%,0.6)`;
  ctx.fillRect(0, yMin, W, cTop - yMin);
  ctx.fillRect(0, cBot, W, yMax - cBot);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, yMin, W, cTop - yMin); ctx.rect(0, cBot, W, yMax - cBot); ctx.clip();
  ctx.strokeStyle = `hsla(${railHue},100%,60%,${0.08 + danger * 0.12})`; ctx.lineWidth = 6;
  ctx.beginPath();
  for (let x = -gridOffset * 2 - 60; x < W + 800; x += 34) { ctx.moveTo(x, yMin); ctx.lineTo(x - (yMax - yMin), yMax); }
  ctx.stroke();
  ctx.restore();

  // rails (pulse on the beat)
  glow(rail, 18 + 22 * pulse + 20 * orbFlash); ctx.strokeStyle = rail; ctx.lineWidth = 3 + 2.5 * pulse + 3 * orbFlash;
  ctx.beginPath(); ctx.moveTo(0, cTop); ctx.lineTo(W, cTop); ctx.moveTo(0, cBot); ctx.lineTo(W, cBot); ctx.stroke();
  }

  if (world === 'sea') {
    if (state !== 'dead') seaLamp();
    drawCurrents();
  }
  if(world==='nightmare')drawNightmareGhost();
  drawZeroZones();
  // obstacles
  for (const o of obs) {
    const r = rect(o);
    if(o.geyser){geyserVent(r,o);continue;}
    if(o.pad){lilyPad(o);continue;}
    if ((r.off && !o.dart) || r.x > W + 10 || r.x + r.w < -10) continue;
    const c = o.type === 'mid' ? alt : main;
    const pending = o.sw && !o.done;
    if (o.rock && !o.landed) {
      // landing spot on the far surface, and a shake as the drop nears
      const ly = o.final ? cBot - r.h : cTop, bl = 0.5 + 0.5 * Math.sin(t * 10);
      ctx.shadowBlur = 0; ctx.setLineDash([5, 5]); ctx.lineWidth = 1.5;
      ctx.strokeStyle = `rgba(255,120,140,${0.3 + 0.3 * bl})`; ctx.strokeRect(r.x + 1, ly + 1, r.w - 2, r.h - 2); ctx.setLineDash([]);
      const k = o.dropped ? 0 : 1 - (o.dropBeat - beatPos);
      if (k > 0 && !settings.reducedMotion) r.x += Math.sin(t * 70) * 3 * k;
      if (k > 0 && Math.random() < 0.3 * k) parts.push({ x: r.x + Math.random() * r.w, y: o.final ? r.y + r.h : r.y, vx: 0, vy: (o.final ? 1 : -1) * 160, life: 0.4, max: 0.4, size: 2, col: 'rgba(190,160,220,A)' });
    }
    if (cave) {
      if (o.type === 'mid') boulder(r, o, 185); else rockWall(r, o, hue, pending);
    } else if (world === 'sea') {
      if (o.type === 'mid') jelly(r, o); else seaWall(r, o, pending);
    } else if (world === 'factory') {
      if(o.press)pistonRow(r,o);else if (o.type === 'mid') factoryBlock(r, o); else factoryWall(r, o, pending);
    } else if (world === 'pond') { if (o.lava) pondStrip(r, o); else if (o.type === 'mid') dragonfly(r, o); else pondWall(r, o, pending);
    } else if(EXTRA_WORLDS[world]){if(o.dart)dartTrap(r,o);else if(o.lava)lavaPool(r,o);else if(o.type==='mid')extraMid(world,r,o);else extraWall(world,r,o,pending);
    } else {
      ctx.shadowBlur = 0;
      ctx.fillStyle = o.type === 'mid' ? `hsla(${(hue + 150) % 360},100%,60%,0.18)` : `hsla(${hue},100%,60%,0.15)`;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      glow(c, 16); ctx.strokeStyle = c; ctx.lineWidth = 2.5;
      if (pending) ctx.setLineDash([8, 6]);
      ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      ctx.setLineDash([]);
    }
    if (world === 'cave' || world === 'sea') artHazardDetails(r, o, world);
    if (o.rock && !o.dropped) {
      // glowing fractures near the base: the tell that this rock will fall
      const base = o.floor ? r.y + r.h : r.y, dir = o.floor ? -1 : 1, heat = Math.max(0, Math.min(1, 1 - (o.dropBeat - beatPos) / 2));
      ctx.save(); glow("#ffb35c", 10 + 10 * heat); ctx.strokeStyle = `rgba(255,${200 - 60 * heat},120,${0.75 + 0.25 * heat})`; ctx.lineWidth = 3 + heat;
      ctx.beginPath();
      for (const [f, n] of [[0.12, 5], [0.3, 4]]) {
        const y = base + dir * f * r.h;
        for (let k = 0; k <= n; k++) { const xx = r.x + r.w * (0.15 + 0.7 * k / n), yy = y + dir * (k % 2 ? 6 : -3) * (0.6 + hash(o.seed + k + f * 10)); k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
      }
      ctx.stroke(); ctx.restore();
    }
    if (pending) {
      // ghost of where it will land + blinking arrows
      const gy = o.floor ? cTop : cBot - r.h, bl = 0.5 + 0.5 * Math.sin(t * 16);
      ctx.shadowBlur = 0; ctx.setLineDash([4, 6]); ctx.lineWidth = 1.5;
      ctx.strokeStyle = `hsla(${hue},100%,70%,${0.25 + 0.25 * bl})`;
      ctx.strokeRect(r.x + 1, gy + 1, r.w - 2, r.h - 2);
      ctx.setLineDash([]);
      const cx = r.x + r.w / 2, dir = o.floor ? -1 : 1, tip = o.floor ? r.y : r.y + r.h;
      ctx.strokeStyle = `rgba(255,255,255,${0.4 + 0.6 * bl})`; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let k2 = 0; k2 < 2; k2++) {
        const y0 = tip + dir * (14 + k2 * 12);
        ctx.moveTo(cx - 8, y0 - dir * 6); ctx.lineTo(cx, y0); ctx.lineTo(cx + 8, y0 - dir * 6);
      }
      ctx.stroke();
    }
    if (o.blink && !o.locked) {
      const gy = o.floor ? cTop : cBot - r.h;
      ctx.shadowBlur = 0; ctx.setLineDash([4, 6]); ctx.lineWidth = 1.5;
      ctx.strokeStyle = `hsla(${hue},100%,70%,0.35)`; ctx.strokeRect(r.x + 1, gy + 1, r.w - 2, r.h - 2); ctx.setLineDash([]);
    }
    if (o.swT && t - o.swT < 0.3) { ctx.shadowBlur = 0; ctx.fillStyle = `rgba(255,255,255,${(0.3 - (t - o.swT)) * 2})`; ctx.fillRect(r.x, r.y, r.w, r.h); }
  }

  if(state==='dead'&&deathHit){ctx.shadowBlur=0;ctx.strokeStyle='#ff7d8b';ctx.lineWidth=3;ctx.strokeRect(deathHit.x-4,deathHit.y-4,deathHit.w+8,deathHit.h+8);}

  // first-time tip: pulse a frame around the new thing
  if (tip && state === 'play') {
    let box = null;
    if (tip.zone) box = [sx(tip.zone.b), cTop, (tip.zone.e - tip.zone.b) * PPB, cBot - cTop];
    else if (tip.ref?.dart) box = [sx(tip.ref.sb) - 26, cTop - 26, 52, cBot - cTop + 52];
    else if (tip.ref?.press) box = [sx(tip.ref.b), cTop, tip.ref.wb * PPB, cBot - cTop];
    else if (tip.ref?.geyser) {const o=tip.ref,h=geyserHeight();box=[sx(o.b),o.floor?cBot-h:cTop,o.wb*PPB,h];}
    else if (tip.ref?.pad) box = [sx(tip.ref.b), tip.ref.floor ? cBot - 34 : cTop - 6, tip.ref.wb * PPB, 40];
    else if (tip.ref) { const r = rect(tip.ref); if (!r.off) box = [r.x, r.y, r.w, r.h]; }
    else if (tip.cur) box = [sx(tip.cur.b), cTop, tip.cur.wb * PPB, cBot - cTop];
    else box = [0, cTop, W, cBot - cTop];
    if (box) {
      const pad = 8 + 3 * Math.sin(t * 9), a = Math.min(1, tip.life / 0.4);
      ctx.save(); glow('#fff', 18); ctx.strokeStyle = `rgba(255,236,150,${0.9 * a})`; ctx.lineWidth = 3; ctx.setLineDash([10, 7]);
      ctx.strokeRect(box[0] - pad, box[1] - pad, box[2] + pad * 2, box[3] + pad * 2); ctx.restore();
    }
  }

  // orbs
  for (const o of orbs) {
    const ox = sx(o.b); if (ox > W + 20 || ox < -20) continue;
    const oy = orbY(o), rr = 8 + 2 * Math.sin(t * 8 + o.b) + 2 * pulse;
    if (cave) { gem(ox, oy, rr); continue; }
    if (world === 'sea') { bubble(ox, oy, rr); continue; }
    if (world === 'factory') { energyCell(ox, oy, rr); continue; }
    if(EXTRA_WORLDS[world]){extraPickup(world,ox,oy,rr);continue;}
    glow('hsl(50,100%,60%)', 24);
    ctx.fillStyle = 'hsl(50,100%,62%)';
    ctx.beginPath(); ctx.arc(ox, oy, rr + 3, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ox, oy, rr - 2, 0, Math.PI * 2); ctx.fill();
  }

  // trail
  ctx.shadowBlur = 0;
  const equippedTrail=GOALS.find(g=>g.id===career.equipped);
  if (state !== 'dead' && !settings.reducedMotion && (world === 'neon'||equippedTrail)) {
    for (let i = 0; i < trail.length; i++) {
      const tp = trail[i], a = i / trail.length;
      ctx.fillStyle = `hsla(${equippedTrail?equippedTrail.hue:hue},100%,65%,${a * 0.35})`;
      const s = PS * 0.6 * a;
      ctx.fillRect(tp.x - s / 2, tp.y - s / 2, s, s);
    }
  }

  // player
  if (state !== 'dead' && cave) ship(player, main, 0);
  else if (state !== 'dead' && world === 'sea') sub(player);
  else if (state !== 'dead' && world === 'factory') robotPlayer(player);
  else if(state!=='dead'&&EXTRA_WORLDS[world]){extraPlayer(world,player);if(world==='pond')drawTongue();}
  else if (state !== 'dead') {
    const p = player;
    const bob = state === 'menu' ? Math.sin(t * 6) * 2 : 0;
    ctx.save();
    ctx.translate(PX + PS / 2, p.y + PS / 2 + bob);
    ctx.scale(1 + 0.35 * p.sq, 1 - 0.35 * p.sq);
    ctx.rotate(p.rot);
    glow('#fff', 22);
    ctx.fillStyle = '#fff';
    ctx.fillRect(-PS / 2, -PS / 2, PS, PS);
    ctx.shadowBlur = 0;
    ctx.fillStyle = main;
    ctx.fillRect(-PS / 2 + 5, -PS / 2 + 5, PS - 10, PS - 10);
    ctx.fillStyle = '#05060f';
    ctx.fillRect(2, -PS / 2 + 7, 6, 6);
    ctx.restore();
  }

  // particles
  ctx.globalCompositeOperation = 'lighter';
  for (const q of parts) {
    const a = Math.max(0, q.life / q.max);
    if (q.col) {
      if (q.ring) { ctx.strokeStyle = q.col.replace('A', a * 0.8); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2); ctx.stroke(); continue; }
      ctx.fillStyle = q.col.replace('A', a * 0.5);
    } else ctx.fillStyle = `hsla(${q.hue},100%,${q.hue === 0 ? 100 : 65}%,${a})`;
    ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
  }
  for (const r of rings) {
    ctx.strokeStyle = `hsla(${r.hue},100%,70%,${r.life / r.max})`;
    ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  if (world === 'nightmare') drawDarkness();
  drawOrbFeedback();

  // popups
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const pp of popups) {
    ctx.globalAlpha = Math.min(1, pp.life * 2);
    ctx.font = pp.big ? '900 90px system-ui, sans-serif' : '700 18px system-ui, sans-serif';
    glow(main, 14); ctx.fillStyle = pp.gold ? 'hsl(48,100%,68%)' : '#fff';
    if (vertical) { ctx.save(); ctx.translate(pp.x, pp.y); ctx.transform(0, 1, 1, 0, 0, 0); ctx.fillText(pp.txt, 0, 0); ctx.restore(); }
    else ctx.fillText(pp.txt, pp.x, pp.y);
  }
  ctx.globalAlpha = 1;

  // ---- UI pass: always upright ----
  const gW = W, gOff = offY;
  if (vertical) { ctx.setTransform(dpr * uiScale, 0, 0, dpr * uiScale, 0, 0); ctx.translate(0, uiOffY); W = uiW; offY = uiOffY; }
  let hudShift = 0;
  if (vertical) { const pk = document.getElementById('world-picker'); const anchor = pk ? pk.getBoundingClientRect().top - 50 : innerHeight - 62; hudShift = anchor / uiScale - offY - 36; }

  // HUD
  if (state === 'play') {
    ctx.save();
    if (vertical) ctx.translate(0, hudShift);   // upright: score at the bottom, away from the player at the top
    if (world === 'sea') {
      const hw = daily || practiceWorld ? 330 : 260;
      factoryPanel(W/2-hw/2,5,hw,72,'rgba(9,28,44,.78)',10);
    } else if(EXTRA_WORLDS[world]){const hw=daily?330:260;factoryPanel(W/2-hw/2,5,hw,72,'rgba(13,28,43,.68)',10);}
    ctx.font = `900 ${44 + scorePop * 16}px system-ui, sans-serif`;
    glow(main, 20); ctx.fillStyle = '#fff';
    ctx.fillText(score, W / 2, 36);
    ctx.shadowBlur = 0;
    const st = tr && !tr.swapped ? tr.from : stageOf(progress), prog = tr && !tr.swapped ? 1 : (progress % STAGE_LEN) / STAGE_LEN;
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(W / 2 - 50, 62, 100, 4);
    ctx.fillStyle = main; ctx.fillRect(W / 2 - 50, 62, 100 * prog, 4);
    ctx.font = '700 11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.textAlign = 'right'; ctx.fillText((daily ? 'DAILY #' + dailyN + ' \u00b7 ' : practiceWorld ? 'PRACTICE \u00b7 ' : '') + 'STAGE ' + stageLabel(st), W / 2 - 58, 64);
    ctx.textAlign = 'left'; ctx.fillText(stageLabel(st + 1), W / 2 + 58, 64);
    ctx.textAlign = 'center';
    if (world === 'nightmare') {   // the headlight's battery
      const bx = W / 2 + 70, by = 26, low = light < 0.3, c = low ? `rgba(255,110,95,${0.6 + 0.4 * Math.sin(t * 8)})` : '#ffe08a';
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.strokeRect(bx, by, 34, 14); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(bx + 34, by + 4, 3, 6);
      ctx.fillStyle = c; ctx.fillRect(bx + 2, by + 2, 30 * light, 10);
    }
    ctx.restore();
    if (banner) {
      const e = Math.min(1, (2.4 - banner.life) * 6, banner.life * 2);
      ctx.globalAlpha = e;
      ctx.save(); ctx.translate(W / 2, CY - 18); const z = 1 + 0.25 * Math.max(0, 1 - (2.4 - banner.life) * 5); ctx.scale(z, z);
      ctx.font = '900 64px system-ui, sans-serif'; glow(main, 30); ctx.fillStyle = '#fff';
      ctx.fillText('STAGE ' + stageLabel(banner.st), 0, 0); ctx.restore(); ctx.shadowBlur = 0;
      ctx.font = '700 18px system-ui, sans-serif'; ctx.fillStyle = `hsl(${hue},100%,80%)`;
      ctx.fillText(stageInfo(banner.st), W / 2, CY + 30);
      ctx.globalAlpha = 1;
    }
    if (danger > 0.3) {
      ctx.shadowBlur = 0; ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillStyle = `rgba(255,90,90,${0.4 + 0.6 * blink})`;
      ctx.fillText('GRAB ORBS!', W / 2, vertical ? 36 + hudShift - 58 : cTop - 18);
    }
  }

  if (tip && state === 'play') {
    const [title, body] = TIPS[tip.id], a = Math.max(0, Math.min(1, (TIP_TIME - tip.life) / 0.2, tip.life / 0.35));
    const y=vertical?CY:150,bw=Math.min(W-28,480),lines=textLines(body,bw-36,17,550),bh=48+lines.length*21;
    ctx.save(); ctx.globalAlpha = a; ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(10,18,32,0.92)'; ctx.strokeStyle = 'rgba(255,224,130,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(W / 2 - bw / 2, y - bh / 2, bw, bh, 12) : ctx.rect(W / 2 - bw / 2, y - bh / 2, bw, bh); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font='800 13px system-ui,sans-serif';ctx.fillStyle='#f4d88d';ctx.fillText('NEW · '+title.toUpperCase(),W/2,y-bh/2+22);
    ctx.font='550 17px system-ui,sans-serif';ctx.fillStyle='#e5f1f5';lines.forEach((line,i)=>ctx.fillText(line,W/2,y-bh/2+49+i*21));
    ctx.restore();
  }
  ctx.shadowBlur = 0;

  if (state === 'menu') {
    overlay(.42);
    const compact=W<720,phone=coarse.matches||Math.min(innerWidth,innerHeight)<=520;
    const mark=compact?brandStacked:brandWide,mw=Math.min(W-(compact?100:110),compact?390:840);
    const top=CY-(compact?158:102),mh=mw*(compact?36/76:17/116);
    const actionY=CY+(compact?65:43),infoY=actionY+42;
    // Short portrait phones reserve room for the daily card below the start copy.
    let menuLift=0;const card=document.getElementById('daily');
    if(compact&&phone&&card&&!card.hidden){
      const bottom=infoY+(best>0?124:85)+12,limit=card.getBoundingClientRect().top/uiScale-offY-14/uiScale;
      const bar=document.querySelector('.toolbar'),maxLift=top-36+offY-((bar?bar.getBoundingClientRect().bottom:40)+12)/uiScale;
      menuLift=Math.min(Math.max(0,maxLift),Math.max(0,bottom-limit));
    }
    ctx.save();ctx.shadowBlur=0;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.translate(0,-menuLift);
    ctx.font='700 13px system-ui,sans-serif';ctx.fillStyle='#9edee7';
    ctx.fillText('ONE TAP. TEN WORLDS.',W/2,top-22);
    if(mark.complete&&mark.naturalWidth)ctx.drawImage(mark,(W-mw)/2,top,mw,mh);
    else {fitText('FLIPSIDE RUSH',64,W-48);ctx.fillStyle='#eafcff';ctx.fillText('FLIPSIDE RUSH',W/2,top+mh/2);}
    const action=coarse.matches?'TAP TO START':'CLICK OR PRESS SPACE';
    const pillW=coarse.matches?190:270;
    ctx.fillStyle='#132d3d';ctx.strokeStyle='#63e4ee';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.roundRect?ctx.roundRect(W/2-pillW/2,actionY-19,pillW,38,10):ctx.rect(W/2-pillW/2,actionY-19,pillW,38);ctx.fill();ctx.stroke();
    ctx.font=`800 ${phone?Math.max(16,14/uiScale):16}px system-ui,sans-serif`;ctx.fillStyle='#ebffff';ctx.fillText(action,W/2,actionY);
    fitText('Dodge walls. Pass floating blocks from a surface.',phone?Math.max(16,13/uiScale):16,W-44,600);ctx.fillStyle='#c0d2de';ctx.fillText('Dodge walls. Pass floating blocks from a surface.',W/2,infoY);
    fitText('Collect orbs to keep the corridor open.',phone?Math.max(16,13/uiScale):16,W-44,600);ctx.fillStyle='#f0d99e';ctx.fillText('Collect orbs to keep the corridor open.',W/2,infoY+23);
    let recordY=infoY+66;
    if(phone){
      ctx.font=`700 ${Math.max(15,13/uiScale)}px system-ui,sans-serif`;ctx.fillStyle='#b5e4e9';ctx.fillText('Play portrait or landscape.',W/2,infoY+63);
      ctx.font=`600 ${Math.max(14,13/uiScale)}px system-ui,sans-serif`;ctx.fillStyle='#c8bbd2';ctx.fillText('Portrait is much harder. Start in landscape.',W/2,infoY+85);
      recordY=infoY+124;
    }
    if(best>0){ctx.font='700 16px system-ui,sans-serif';ctx.fillStyle='#adbfce';ctx.fillText('BEST '+best+'  ·  STAGE '+stageLabel(bestStage||stageOf(best)),W/2,recordY);}
    ctx.restore();
  }

  if (state === 'dead') {
    overlay(Math.min(0.55, deadT * 1.5));
    const e = Math.min(1, deadT * 4);
    ctx.save(); ctx.translate(W / 2, H / 2 - 60); const deathScale=settings.reducedMotion?1:0.6+0.4*e;ctx.scale(deathScale,deathScale); ctx.globalAlpha = e;
    ctx.font = '900 110px system-ui, sans-serif'; glow(main, 30); ctx.fillStyle = '#fff';
    ctx.fillText(score, 0, 0);
    ctx.restore(); ctx.shadowBlur = 0; ctx.globalAlpha = e;
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillStyle = crushed ? 'rgba(255,100,100,0.9)' : 'rgba(255,255,255,0.7)';
    ctx.fillText((daily ? 'DAILY #' + dailyN + '  \u00b7  ' : practiceWorld ? 'PRACTICE  \u00b7  ' : '') + (crushed ? 'CRUSHED  \u00b7  ' : 'COLLISION  \u00b7  ') + 'STAGE ' + stageLabel(shownStage), W / 2, H / 2 - 164);
    ctx.font='500 13px system-ui,sans-serif';ctx.fillStyle='#c7d5e1';
    const cause=crushed?(worldNow()==='pond'?'Eat flies to keep the pond open.':'Collect orbs to keep the corridor open.'):deathHit?.perch?'Leaves tear loose soon after you land. Drop back to the bank before yours goes.':deathHit?.oldpad?'Yellowed pads sink much sooner. Hop off as soon as the reeds pass.':deathHit?.pad?'Lily pads sink soon after you land. Hop up to the branch before yours goes under.':deathHit?.water?'Open water! Frogs can\'t land there. Ride the branch over it.':deathHit?.reeds?'Reeds tangle the branch. Stay down on the bank or a pad to pass under them.':deathHit?.geyser?'Ride opposite the glowing vent. Let its jet pass behind you before flipping back.':deathHit?.lava?'Ride the far side, and flip as each pool ends so you land just past it.':deathHit?.world==='nightmare'&&light<0.5?'Keep your headlight charged: grab the glowing wisps.':deathHit?.type==='mid'?'Stay on a surface to pass floating hazards.':deathHit?.gob?'Watch where the gobstopper lands as it reaches you, and be on the other side.':deathHit?.gate?'In zero gravity, tap to reverse your drift and line up with the gap.':deathHit?.dart?'When a trap glows on your side, flip out of its lane.':deathHit?.sun?'Ride the side the sun weight hangs from, and flip while it swings away.':deathHit?.press?'Pistons slam on the beat. Flip to the quiet side between slams.':deathHit?.rock?'Cracked rocks fall to the far side. Ride the side they hang from.':'Move to the clear side of the wall.';
    const causes=textLines(cause,W-56,15,550);ctx.font='550 15px system-ui,sans-serif';causes.forEach((line,i)=>ctx.fillText(line,W/2,CY-134+(i-(causes.length-1)/2)*19));
    ctx.font = '700 20px system-ui, sans-serif';
    if (newBest) { ctx.fillStyle = settings.reducedMotion?main:`hsl(${(t * 300) % 360},100%,70%)`; ctx.fillText(daily ? '★ NEW DAILY BEST ★' : '★ NEW BEST ★', W / 2, H / 2 + 20); }
    else { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText(daily ? 'TODAY\'S BEST  ' + dailyToday().best : 'BEST  ' + best, W / 2, H / 2 + 20); }
    ctx.font='500 13px system-ui,sans-serif';ctx.fillStyle='#a4bdcb';ctx.fillText(`${runStats.orbs} orbs · best chain ${runStats.bestChain}${runStats.near ? ' · ' + runStats.near + ' near miss' + (runStats.near === 1 ? '' : 'es') : ''}`,W/2,H/2+46);
    worldTiles(shownStage, W / 2, H / 2 + 62);
    if (deadT > 0.22) {
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillStyle = `hsla(${hue},100%,80%,${0.6 + 0.4 * Math.sin(t * 5)})`;
      ctx.fillText('TAP TO RETRY', W / 2, H / 2 + 112);
    }
    ctx.globalAlpha = 1;
  }

  if (tr && state === 'play') {
    const tt = tr.t;
    // warp streaks
    const wi = tt < TR_WARP ? 0 : tt < TR_SWAP ? (tt - TR_WARP) / (TR_SWAP - TR_WARP) : Math.max(0, 1 - (tt - TR_SWAP) / 0.6);
    if (wi > 0&&!settings.reducedMotion) {
      ctx.save(); if (vertical) { worldXform(); W = gW; offY = gOff; }   // streaks follow the track
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = 0; i < 60; i++) {
        const y = cTop + 8 + hash(i * 1.7) * (cBot - cTop - 16), spd = 1500 + hash(i * 3.1) * 1800;
        const x = W + 200 - ((tt * spd + hash(i * 7.3) * W * 2) % (W * 1.6 + 400)), len = 30 + 320 * wi * (0.3 + hash(i * 5.9));
        ctx.strokeStyle = i % 3 ? `rgba(255,255,255,${0.85 * wi})` : `hsla(${hue},100%,72%,${0.95 * wi})`;
        ctx.lineWidth = 1 + 2 * hash(i * 2.3);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
      ctx.restore(); if (vertical) { W = uiW; offY = uiOffY; }
    }
    // whiteout around the world swap
    const wo = tt < TR_SWAP - 0.4 ? 0 : tt < TR_SWAP ? (tt - (TR_SWAP - 0.4)) / 0.4 : Math.max(0, 1 - (tt - TR_SWAP) / 0.7);
    if (wo > 0&&!settings.reducedMotion) { ctx.fillStyle = `rgba(255,255,255,${wo})`; ctx.fillRect(0, -offY, W, H + offY * 2); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // "stage complete" card
    if (tt < TR_WARP + 0.2) {
      const inE = Math.min(1, tt / 0.3), outE = Math.max(0, Math.min(1, (TR_WARP + 0.2 - tt) / 0.3)), e = Math.min(inE, outE);
      const ox = settings.reducedMotion?0:(1 - (1 - Math.pow(1 - inE, 3))) * W * 0.4;
      ctx.globalAlpha = e;
      fitText('STAGE '+stageLabel(tr.from)+' COMPLETE',44,W-40,'italic 900'); glow(main, 26); ctx.fillStyle = '#fff';
      ctx.fillText('STAGE ' + stageLabel(tr.from) + ' COMPLETE', W / 2 + ox, CY - 24);
      ctx.shadowBlur = 0; ctx.font = '700 18px system-ui, sans-serif'; ctx.fillStyle = `hsl(${hue},100%,82%)`;
      ctx.fillText(tr.orbs + ' orb' + (tr.orbs === 1 ? '' : 's') + '  \u00b7  ' + tr.secs + 's', W / 2 + ox, CY + 18);
      ctx.globalAlpha = 1;
    }
    // arrival title card
    if (tt >= TR_SWAP) {
      const k = tt - TR_SWAP, e = Math.min(1, k / 0.35, (TR_END - tt) / 0.5);
      const z = settings.reducedMotion?1:1 + 0.35 * Math.max(0, 1 - k / 0.35);
      ctx.globalAlpha = Math.max(0, e);
      ctx.save(); ctx.translate(W / 2, CY - 30); ctx.scale(z, z);
      ctx.font = '800 20px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText('STAGE ' + stageLabel(tr.to), 0, -38);
      fitText(WORLD_TITLE[worldOf(tr.to)],54,(W-40)/z,'italic 900'); glow(main, 30); ctx.fillStyle = '#fff';
      ctx.fillText(WORLD_TITLE[worldOf(tr.to)], 0, 6);
      ctx.restore(); ctx.shadowBlur = 0;
      const tip = POND ? (tr.to > 1 ? 'faster now' : '') : STAGE_TIP[tr.to] || (tr.to > WORLDS.length ? ((tr.to - 1) % WORLDS.length === 0 ? 'loop ' + (Math.floor((tr.to - 1) / WORLDS.length) + 1) + ' \u00b7 faster now \u00b7 walls blink on the beat' : 'faster now') : '');
      if (tip) { fitText(tip,17,W-32,700); ctx.fillStyle = `hsl(${hue},100%,82%)`; ctx.fillText(tip, W / 2, CY + 34); }
      ctx.globalAlpha = 1;
    }
  }

  if (flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${settings.reducedMotion?Math.min(0.035,flash*0.035):flash * 0.35})`;
    ctx.fillRect(0, -offY, W, H + offY * 2);
  }


  W = gW; offY = gOff;
}

function overlay(a) {
  ctx.shadowBlur = 0;
  ctx.fillStyle = `rgba(5,6,15,${a})`;
  ctx.fillRect(0, -offY, W, H + offY * 2);
}

// ---------- Loop ----------
let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(1 / 30, (nowMs - last) / 1000);
  last = nowMs;
  if (state === 'play' && !paused && runStats) runStats.real = (runStats.real || 0) + dt;
  if (MODE === 'music') { if (!paused) { t += dt; beatPos += dt * bpm / 60; mixWorld(worldNow()); music(); } }   // soundtrack only
  else {
    if (tip && !paused) { tip.life -= dt; if (tip.life <= 0 || state !== 'play') tip = null; }
    update(dt * tipScale());
  }
  render();
  requestAnimationFrame(frame);
}
// ----- Preview pages: start a practice run in any world -----
function previewWorld(st, pond = false) {
  if (MODE !== 'game') setPond(pond);
  reset(); practice = true; score = progress = (st - 1) * STAGE_LEN; shownStage = st;
  dispHue = hueFor(st); state = 'play'; stageT0 = t; if (MODE === 'music') bpm = 120;
  syncUI(); applyAudioSettings();
}
window.Flipside = { previewWorld, toggleMute, audio, isMuted: () => muted, setMuted: v => { muted = v; applyAudioSettings(); syncUI(); } };

setupBoardUI();
reset();
initUI();
render();
requestAnimationFrame(frame);

// debug hook for automated testing
window.__fs = () => ({ currents: currents.map(c => ({ x: sx(c.b), w: c.wb * PPB, dir: c.dir })), progress, near: runStats ? runStats.near || 0 : 0, nearKinds: runStats ? runStats.nearKinds || {} : {}, tip: tip ? tip.id : '', tr: tr ? tr.t : -1, world: worldNow(), state, score, crushed, stage: stageOf(progress), paused, tutorial:tutorial?.phase??-1, dispHue, player, zero: zeroZones.map(z => ({ x: sx(z.b), w: (z.e - z.b) * PPB })), obs: obs.map(o => ({ ...rect(o), type: o.type, pad: o.pad ? (o.old ? 2 : 1) : 0, padId: o.pad ? o.seed : 0, geyser: o.geyser ? { floor:o.floor, b:o.b, wb:o.wb, erupt:o.erupt, end:o.end, warnAt:o.warnAt } : null, gate: o.gate ? { gc: o.gc, floor: o.floor } : null, motion:o.motion, sw: !!(o.sw && !o.done), blink: !!(o.blink && !o.locked), dart: o.dart ? { aim: o.aim ?? 0, fired: o.fireBeat !== undefined, age: o.aim === undefined ? 0 : (beatPos - o.lockBeat) / (bpm / 60) } : null, rock: o.rock && !o.landed ? (o.final ? 1 : -1) : 0, press: o.press ? { floor: o.floor, at: o.pressAt } : null, sun: o.motion === 'sun' ? { pivot: o.pivot, top: o.anchorTop } : null, gob: o.motion === 'bounce' ? { meet: o.meet, side: o.side } : null, pzx: o.press ? sx(o.b) : 0, pzw: o.press ? o.wb * PPB : 0 })),
  orbs: orbs.filter(o => !o.got).map(o => ({ b: o.b, x: sx(o.b), y: orbY(o), pos: o.pos })), bpm, beat: beatPos, hh, cTop, cBot, TFLIP, PX, PS, speed: bpm / 60 * PPB });
})();

