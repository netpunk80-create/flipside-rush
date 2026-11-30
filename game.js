// Flipside Rush: the whole game, shared by index.html, world-preview.html and music-preview.html.
(() => {
'use strict';
// One game, three pages: <body data-mode="game"> (index.html), "world" (world-preview.html,
// practice runs in any world) or "music" (music-preview.html, soundtrack only, no obstacles).
const MODE = document.body.dataset.mode || 'game';

// ---------- Canvas & scaling ----------
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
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
const WORLDS = ['neon', 'cave', 'sea', 'mansion'];
const worldOf = st => WORLDS[(st - 1) % WORLDS.length];
const worldNow = () => (state === 'menu' ? 'neon' : worldOf(shownStage));
const WORLD_TITLE = { neon: 'NEON GRID', cave: 'CRYSTAL CAVE', sea: 'DEEP SEA', mansion: 'HAUNTED MANSION' };
// "3" on the first loop through the worlds, "3-2" on the second, "3-3" on the third...
const stageLabel = st => { const n = (st - 1) % WORLDS.length + 1, loop = Math.floor((st - 1) / WORLDS.length) + 1; return loop > 1 ? n + '-' + loop : String(n); };
const STAGE_TIP = { 2: 'rockfalls cross the middle · surfaces stay clear', 3: 'currents shift your flips · walls can switch sides', 4: 'pendulums swing through the middle' };
// warp timeline (seconds): card 0-1.4, warp 1.4-2.4, whiteout peak 2.4 (world swaps), title 2.4-4.2
const TR_WARP = 1.4, TR_SWAP = 2.4, TR_END = 4.4;
let shownStage = 1, tr = null, stageOrbs = 0, stageT0 = 0, warpScroll = 0, dropUntil = -1;
const NEON_HUES = [190, 330, 140];
const WORLD_HUE = { cave: 290, sea: 195, mansion: 36 };
const hueFor = st => { const w = worldOf(st); return w === 'neon' ? NEON_HUES[Math.floor((st - 1) / 4) % 3] : WORLD_HUE[w]; };
const TAPER_W = { cave: 1, sea: 1 };   // worlds whose walls are tapered spikes
const ROUND_M = { cave: 1, sea: 1 };   // worlds whose floating blocks are round
const DUST_COL = { cave: '170,150,200', sea: '200,230,255', mansion: '170,140,120' };
const AUD = { neon: { echo: 0.13, cut: 18000, delay: 0.75 }, cave: { echo: 0.36, cut: 14000, delay: 0.75 }, sea: { echo: 0.28, cut: 5200, delay: 1.5 }, mansion: { echo: 0.24, cut: 8500, delay: 1 } };
const WORLD_NAME = { neon: 'back on the grid', cave: 'the crystal caves', sea: 'the deep sea', mansion: 'the haunted mansion' };
const stageInfo = st => st === 2 ? 'the crystal caves \u00b7 watch for boulders' : st === 3 ? 'the deep sea \u00b7 walls can switch sides!'
  : st === 4 ? 'the haunted mansion' : WORLD_NAME[worldOf(st)] + ' \u00b7 faster now';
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
let side, genEnd, beatPos, bpm, step, hh, push, cTop, cBot;
let shake, deadT, flash, buffer, bgOff = 0, t = 0, scorePop = 0, orbFlash = 0;

// ---------- Preferences, progress, and run helpers ----------
const readStore = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; } };
const writeStore = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };
const clamp01 = value => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 1;
const savedSettings = readStore('flipside_rush_settings_v1', {});
const settings = {
  music: clamp01(savedSettings?.music), effects: clamp01(savedSettings?.effects),
  reducedMotion: typeof savedSettings?.reducedMotion === 'boolean' ? savedSettings.reducedMotion : matchMedia('(prefers-reduced-motion: reduce)').matches,
  tips: savedSettings?.tips !== false
};
const GOALS = [
  { id:'first-world', title:'Through the grid', copy:'Reach Crystal Cave.', trail:'Amber', hue:42, target:2, value:c => c.maxStage },
  { id:'orb-chain', title:'In the flow', copy:'Collect five orbs in a row without missing one.', trail:'Mint', hue:158, target:5, value:c => c.bestChain },
  { id:'orb-collector', title:'Little by little', copy:'Collect 25 orbs across your runs.', trail:'Rose', hue:332, target:25, value:c => c.totalOrbs },
  { id:'night-visitor', title:'Night visitor', copy:'Reach Haunted Mansion.', trail:'Violet', hue:276, target:4, value:c => c.maxStage },
  { id:'clean-world', title:'Perfect passage', copy:'Finish a world with at least three orbs collected and none missed.', trail:'Pearl', hue:204, target:1, value:c => c.cleanWorld ? 1 : 0 },
  { id:'world-walker', title:'World walker', copy:'Complete the four-world cycle.', trail:'Sunset', hue:18, target:5, value:c => c.maxStage }
];
const savedCareer = readStore('flipside_rush_progress_v1', {});
const safeCount = n => Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
const career = {
  maxStage: Math.max(1, safeCount(savedCareer?.maxStage)), totalOrbs:safeCount(savedCareer?.totalOrbs),
  bestChain:safeCount(savedCareer?.bestChain), cleanWorld: savedCareer?.cleanWorld === true,
  unlocked:Array.isArray(savedCareer?.unlocked) ? savedCareer.unlocked.filter(id => GOALS.some(g => g.id === id)) : [],
  equipped:typeof savedCareer?.equipped === 'string' ? savedCareer.equipped : ''
};
if (!career.unlocked.includes(career.equipped)) career.equipped = '';
let lessonComplete = readStore('flipside_rush_tutorial_v1', false) === true;
let paused = false, openDialog = '', previousFocus = null, retryQueued = false, deathHit = null, practice = false;
let tutorial = null, runStats, currents = [], patternQueue = [], patternName = '', dryWalls = 0, generated = 0;
let freshSide = false; // after a warp the player may be on either surface
// ----- Daily challenge: same course for everyone on the same local date -----
const DAILY_EPOCH = Date.UTC(2026, 10, 29);                 // Daily #1
const GAME_URL = 'https://netpunk80-create.github.io/flipside-rush/';
const WORLD_EMOJI = { neon: '\u{1F7E6}', cave: '\u{1F7EA}', sea: '\u{1F7E9}', mansion: '\u{1F7E7}' };
const dailyNumber = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - DAILY_EPOCH) / 86400000) + 1;
// Reseeded at every stage so the course stays identical even though players reach each stage at different moments.
function dailySeed(n, st) { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(st + 0x27d4eb2f, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) || 1; }
let daily = false, dailyN = dailyNumber(), dailyRec = readStore('flipside_rush_daily_v1', {});
function dailyToday() { const n = dailyNumber(); if (dailyRec.n !== n) dailyRec = { n, best: 0, stage: 1, tries: 0 }; return dailyRec; }
function shareText() {
  const r = dailyToday(), st = r.stage || 1;
  let row = ''; for (let k = 1; k <= Math.max(4, st); k++) row += k <= st ? WORLD_EMOJI[worldOf(k)] : '\u2B1B';
  return `Flipside Rush Daily #${r.n}\n${row}\n${r.best} pts \u00b7 Stage ${stageLabel(st)}\n${GAME_URL}`;
}
let genSeed = 1, noticeTimer = 0, worldChallengeStage = 0;
const SAFE_TFLIP = (-FLIP_V + Math.sqrt(FLIP_V * FLIP_V + 2 * G * 0.82 * TRAVEL)) / (G * 0.82);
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
  if (stageOrbs >= 3 && runStats.stageMisses === 0) career.cleanWorld = true;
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
function goLandscape() {
  if (!coarse.matches || document.fullscreenElement || !document.fullscreenEnabled) return;
  try { document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch (e) {}
}
matchMedia('(orientation: portrait)').addEventListener?.('change', () => { if (state === 'play' && !paused) setPaused(true, 'Screen turned. Resume when you are ready.'); });
function syncUI() {
  document.getElementById('pause-button').hidden = state !== 'play';
  const sound = document.getElementById('sound-button'); sound.textContent = muted ? 'Sound off' : 'Sound on';
  sound.setAttribute('aria-pressed',String(muted)); sound.setAttribute('aria-label',muted ? 'Unmute sound' : 'Mute sound');
  document.getElementById('pause-panel').hidden = !paused || !!openDialog;
  document.getElementById('lesson').hidden = !tutorial || paused;
  const dc = document.getElementById('daily'), onMenu = state === 'menu', onDead = state === 'dead' && daily;
  if (dc) dc.hidden = MODE !== 'game' || !(onMenu || onDead) || !!openDialog || !!tutorial || paused;   // daily challenge lives on the main game page
  if (dc && !dc.hidden) {
    const r = dailyToday();
    document.getElementById('daily-title').textContent = onDead ? `Daily #${r.n} \u00b7 today's best ${r.best}` : `Daily challenge #${r.n}`;
    document.getElementById('daily-sub').textContent = onDead ? 'Tap the game to try again. Same course all day.'
      : r.best ? `Today's best: ${r.best} \u00b7 Stage ${stageLabel(r.stage)}` : 'Same course for everyone today. Unlimited tries.';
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
function showDialog(name) {
  previousFocus = document.activeElement; openDialog = name;
  if (state === 'play') setPaused(true);
  document.getElementById('settings-panel').hidden = name !== 'settings';
  document.getElementById('goals-panel').hidden = name !== 'goals';
  if (name === 'goals') renderGoals();
  syncUI();document.getElementById(name+'-panel').querySelector('.panel').scrollTop=0;
  document.getElementById(name === 'settings' ? 'music-volume' : 'goals-title').focus({preventScroll:true});
}
function closeDialog() {
  document.getElementById('settings-panel').hidden = true; document.getElementById('goals-panel').hidden = true; document.getElementById('share-panel').hidden = true;
  openDialog = ''; syncUI();
  if (paused) document.getElementById('resume-button').focus();
  else if (previousFocus?.isConnected) previousFocus.focus();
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
  fall: ['Falling boulder', 'Boulders drop through the middle. The surfaces stay clear.'],
  pendulum: ['Pendulum', 'Pendulums swing through the middle. Pass on a surface.'],
  current: ['Current', 'Currents speed up or slow down a flip. Follow the arrows.'],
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
    const id = o.sw && !o.done ? 'switch' : o.type === 'mid' ? (o.motion || 'mid') : null;
    if (!id || tipsSeen[id] || !TIPS[id]) continue;
    const r = rect(o); if (r.off || !inView(r.x)) continue;
    found = { id, ref: o }; break;
  }
  if (!found && !tipsSeen.current) for (const c of currents) if (inView(sx(c.b))) { found = { id: 'current', cur: c }; break; }
  if (!found && !tipsSeen.squeeze && hh < 95) found = { id: 'squeeze' };
  if (!found) return;
  tipsSeen[found.id] = 1; writeStore('flipside_rush_tips_v1', tipsSeen);
  tip = { ...found, life: TIP_TIME };
  if (ac && !muted) { const n = ac.currentTime; osc('sine', 880, 880, n, 0.25, 0.06, master); osc('sine', 1320, 1320, n + 0.08, 0.3, 0.05, master); }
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
  document.getElementById('pause-button').onclick = () => setPaused(!paused);
  document.getElementById('resume-button').onclick = () => { if (!document.hidden) setPaused(false); };
  document.getElementById('sound-button').onclick = toggleMute;
  document.getElementById('settings-open').onclick = () => showDialog('settings');
  document.getElementById('pause-settings').onclick = () => showDialog('settings');
  document.getElementById('goals-open').onclick = () => showDialog('goals');
  document.getElementById('settings-close').onclick = closeDialog;
  document.getElementById('goals-close').onclick = closeDialog;
  document.getElementById('settings-close-top').onclick = closeDialog;
  document.getElementById('goals-close-top').onclick = closeDialog;
  document.getElementById('tutorial-replay').onclick = () => { tipsSeen = {}; writeStore('flipside_rush_tips_v1', tipsSeen); beginTutorial(); };
  document.getElementById('tutorial-skip').onclick = () => finishTutorial(true);
  document.getElementById('daily-play').onclick = () => { audio(); goLandscape(); start(true, true); cv.focus({preventScroll:true}); };
  document.getElementById('daily-menu').onclick = () => { reset(); daily = false; state = 'menu'; syncUI(); cv.focus({preventScroll:true}); };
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
      const focusable=[...panel.querySelectorAll('button:not(:disabled), input')];const first=focusable[0],end=focusable.at(-1);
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
  currents=[];patternQueue=[];patternName='';dryWalls=0;generated=0;worldChallengeStage=0;
  genSeed=(Math.random()*4294967296)>>>0;
  runStats={orbs:0,chain:0,bestChain:0,stageMisses:0};
  nextWarning = 0;
  if (ac && musicBus) { musicBus.gain.cancelScheduledValues(ac.currentTime); musicBus.gain.setTargetAtTime(0.55, ac.currentTime, 0.05); }
  player = { y: CY + HH0 - PS, vy: 0, g: 1, grounded: true, rot: 0, rotT: 0, sq: 0 };
  obs = []; orbs = []; parts = []; popups = []; rings = []; trail = [];
  score = 0; progress = 0; newBest = false; crushed = false; side = 1;
  genEnd = 3; beatPos = 0; bpm = 115; step = 0;
  hh = HH0; push = 0; cTop = CY - hh; cBot = CY + hh;
  shake = 0; deadT = 0; flash = 0; buffer = 0; scorePop = 0; orbFlash = 0; banner = null; dust = [];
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
    else if(world!=='neon'&&(worldChallengeStage!==st||genRandom()<0.32)) {
      pattern={name:world==='cave'?'Rockfall':world==='sea'?'Tidal passage':'Clockwork',steps:[world==='sea'?'current':'challenge','hold','flip','detour']};worldChallengeStage=st;
    }
    else pattern=PATTERNS[Math.floor(genRandom()*PATTERNS.length)];
    patternName=pattern.name;patternQueue=pattern.steps.slice();
  }
  let intent=patternQueue.shift();
  if(dryWalls>=3&&intent==='hold') intent='detour';
  if(intent==='current') {
    const b=Math.ceil((genEnd+clr+react)*2)/2;
    currents.push({b,wb:1.6,dir:genRandom()<0.5?-1:1});genEnd=b+1.6;generated++;return;
  }
  let o,gap,orb=null;
  if(intent==='mid'||intent==='challenge') {
    o={type:'mid',wb:0.28+genRandom()*0.12,hf:0.12+genRandom()*0.025,off:0};
    if(intent==='challenge')o.motion=world==='cave'?'fall':'pendulum';
    gap=clr+react+tf+0.4*bp;
  } else {
    const safe=intent==='flip'?-side:side;
    o={type:'wall',wb:0.25+genRandom()*(opening?0.12:0.35),frac:(opening?0.32:0.34)+genRandom()*(opening?0.12:0.32),floor:safe===-1,safe};
    if(intent==='flip') {
      gap=clr+tf+react;
      // never right after a floating hazard: it would block the flip the switch demands
      if(!opening&&st>=3&&generated%7===5&&!(obs.length&&obs[obs.length-1].type==='mid')) {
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
  if(o.sw) {o.swBeat=o.b-(clr+tf+react+0.2*bp);o.floor=!o.floor;o.done=false;}
  if(orb)orbs.push({b:genEnd+orb.rel,pos:orb.pos,got:false});
  // A surface orb after at most two walls supplies a reachable recovery route.
  if(orb) dryWalls=0;
  if(o.type==='wall'&&dryWalls>=6) {orbs.push({b:o.b+o.wb*0.5,pos:side,got:false,safe:true});dryWalls=0;}
  obs.push(o);genEnd=o.b+o.wb;generated++;
}

const sx = b => PX + PS / 2 + (b - beatPos) * PPB;
function rect(o) {
  const x = sx(o.b), w = o.wb * PPB, I = cBot - cTop;
  if (o.type === 'wall') {
    const h = Math.max(0, Math.min(o.frac * I, I - PS - 14));
    return { x, w, y: o.floor ? cBot - h : cTop, h };
  }
  const half = Math.min(o.hf * I, I / 2 - PS - 8);
  if (half < 6) return { x, w, y: 0, h: 0, off: true };
  let cy = CY + o.off * I;
  const margin=PS+26+half, low=cTop+margin, high=cBot-margin;
  if(o.motion==='fall') {
    const approach=Math.max(0,Math.min(1,1-(o.b-beatPos)/(2.8*bpm/60)));
    cy=low+Math.max(0,high-low)*approach*approach;
  } else if(o.motion==='pendulum') cy=CY+Math.sin((beatPos-o.b)*1.6+o.seed)*Math.max(0,(high-low)*0.5);
  cy = Math.max(cTop + PS + 8 + half, Math.min(cBot - PS - 8 - half, cy));
  return { x:o.motion==='pendulum'?x+Math.sin((beatPos-o.b)*1.6+o.seed)*Math.min(12,w*0.2):x, w, y: cy - half, h: half * 2 };
}
const orbY = o => o.pos === -1 ? cTop + PS / 2 : o.pos === 1 ? cBot - PS / 2 : CY;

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

// Four original looping compositions. All share the gameplay clock, but each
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
  mansion: {
    title: 'The Thirteenth Hour', meter: 12, tonic: 74, level: 1.55,
    roots: [38,43,34,33,38,36,34,33],
    chords: [[62,65,69],[62,67,70],[62,65,70],[61,64,69],[62,65,69],[60,64,67],[62,65,70],[61,64,69]],
    melodies: [[0,7,3,2,0,-1],[5,10,8,7,5,2],[12,10,8,7,3,2],[7,5,3,2,-1,-1]]
  }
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
  } else {
    // 3/4: a low note, then two organ chords. Obstacle timing stays unchanged.
    if (i === 0) { musicNote('sine', root, tm, six * 3.8, 0.18); musicNote('triangle', root + 12, tm, six * 3, 0.06, 1000); }
    if (i === 4 || i === 8) for (const note of chord) {
      musicNote('sine', note, tm, six * 3.6, 0.04, 0, 0.025);
      musicNote('sine', note + 12, tm, six * 3.2, 0.012, 0, 0.025);
    }
    if (i % 4 === 0) noise(tm, 0.026, 0.035, 'bandpass', i === 0 ? 2200 : 3500, themeBus);
    if (i % 2 === 0) crystalTone(song.tonic + melody[i / 2], tm, six * (i === 10 ? 3.6 : 2.8), 0.07);
    if (bar === 0 && i === 0) {
      const f = mtof(50); osc('sine', f, f, tm, 2.6, 0.035, themeBus);
      osc('sine', f * 2.76, f * 2.76, tm, 1.5, 0.012, themeBus);
    }
  }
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
    if (world === 'mansion') effectTone('sine', f * 0.5, f * 0.5, tm, dur * 1.3, vol * 0.4, 0, 0.025);
  });
}
const sfx = {
  flip(up) {
    if (!play()) return; const n = now(), world = worldNow();
    if (world === 'cave') {
      effectSweep(1700, 450, n, 0.13, 0.055); effectTone('triangle', up ? 190 : 460, up ? 460 : 190, n, 0.12, 0.095, 2100);
    } else if (world === 'sea') {
      effectTone('sine', up ? 280 : 620, up ? 780 : 240, n, 0.14, 0.12);
      effectTone('sine', 900, 1250, n + 0.04, 0.065, 0.045);
    } else if (world === 'mansion') {
      effectSweep(900, 2400, n, 0.17, 0.035); effectTone('sine', up ? 350 : 700, up ? 700 : 350, n, 0.17, 0.085, 0, 0.015);
    } else {
      effectTone('triangle', up ? 260 : 660, up ? 660 : 260, n, 0.09, 0.13);
      effectTone('square', up ? 520 : 1320, up ? 1320 : 520, n, 0.06, 0.022, 2400);
    }
  },
  land() {
    if (!play()) return; const n = now(), world = worldNow();
    if (world === 'cave') { noise(n, 0.065, 0.1, 'lowpass', 1800, sfxBus); effectTone('sine', 100, 48, n, 0.085, 0.13); }
    else if (world === 'sea') { effectTone('sine', 100, 55, n, 0.09, 0.09); effectTone('sine', 640, 940, n + 0.02, 0.055, 0.035); }
    else if (world === 'mansion') { noise(n, 0.09, 0.045, 'bandpass', 1300, sfxBus); effectTone('sine', 190, 110, n, 0.12, 0.075); }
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
    if (world === 'sea') {
      [0,4,7].forEach((v,i) => { const f = mtof(base + v); effectTone('sine', f * 0.7, f * 1.35, now() + i * 0.055, 0.12, 0.1); });
    } else effectChime([base,base + 7,base + 12], 0.045, 0.1, world === 'mansion' ? 0.4 : 0.25);
  },
  switchWarn() {
    if (!play()) return;
    const n = now(); effectTone('sine', 880, 880, n, 0.055, 0.07); effectTone('sine', 1174, 1174, n + 0.09, 0.055, 0.07);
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
  thunder() {
    if (!play()) return;
    effectSweep(190, 70, now() + 0.25, 1.6, 0.23, 'lowpass');
  },
  die() {
    if (!play()) return; const n = now(), world = worldNow();
    resetMusic(); duckMusic(0.1, 0.85);
    if (world === 'cave') { effectSweep(2600, 180, n, 0.42, 0.2, 'lowpass'); effectTone('triangle', 160, 35, n, 0.5, 0.15, 1400); }
    else if (world === 'sea') {
      effectSweep(950, 110, n, 0.5, 0.16, 'lowpass'); effectTone('sine', 120, 32, n, 0.55, 0.24);
      [0,1,2].forEach(i => effectTone('sine', 500 + i * 120, 220, n + 0.08 * i, 0.17, 0.055));
    } else if (world === 'mansion') {
      effectSweep(1800, 380, n, 0.6, 0.08); effectTone('sine', 622, 146, n, 0.6, 0.14, 0, 0.015);
      effectTone('triangle', 311, 73, n, 0.7, 0.085, 1100, 0.02);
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
  p.g *= -1; p.vy = FLIP_V * p.g; p.grounded = false; buffer = 0;
  p.rotT += Math.PI;
  sfx.flip(p.g === -1);
  burst(PX + PS / 2, p.g === -1 ? cBot : cTop, 10, hueNow(), 180, 0.35, 3);
}

function startTransition(st) {
  recordStage(st);patternQueue=[];currents=[];dryWalls=0;freshSide=true;
  if(daily){genSeed=dailySeed(dailyN,st);generated=0;}
  tr = { t: 0, to: st, from: shownStage, orbs: stageOrbs, secs: Math.round(t - stageT0), swapped: false, warped: false };
  // clear everything ahead of the player into sparkles
  for (const o of obs) {
    const r = rect(o);
    if (r.x > PX + PS + 4 && r.x < W + 40 && !r.off) for (let k = 0; k < 6; k++) burst(r.x + Math.random() * r.w, r.y + Math.random() * r.h, 2, hueNow(), 160, 0.6, 3);
  }
  obs = obs.filter(o => rect(o).x <= PX + PS + 4);
  orbs = [];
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
  state = 'dead'; crushed = !!byCrush; deadT = 0; shake = 20; flash = 1;
  const cx = PX + PS / 2, cy = player.y + PS / 2;
  burst(cx, cy, 60, hueNow(), 520, 0.9, 5);
  burst(cx, cy, 25, 0, 300, 0.7, 3);
  rings.push({ x: cx, y: cy, r: 10, life: 0.6, max: 0.6, hue: hueNow() });
  sfx.die();
  if (daily&&!practice) { const r=dailyToday(); if (score > r.best) { r.best=score; r.stage=shownStage; newBest=score>0; writeStore('flipside_rush_daily_v1',r); } }
  if (!practice&&!daily&&score > best) { best = score; bestStage = shownStage; newBest = score > 0; try { localStorage.setItem('flipside_best', best); localStorage.setItem('flipside_rush_best_stage', bestStage); } catch (e) {} }
  if (navigator.vibrate) navigator.vibrate(60);
  syncUI();
}

function start(skipLesson = false, isDaily = daily) {
  reset();state='play';daily=isDaily;
  if(daily){ dailyN=dailyNumber(); genSeed=dailySeed(dailyN,1); const r=dailyToday(); r.tries++; writeStore('flipside_rush_daily_v1',r); }
  if(!lessonComplete&&!skipLesson&&!daily)beginTutorial();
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
  audio(); goLandscape();
  if(paused){setPaused(false);return;}
  if (state === 'menu') start();
  else if (state === 'play') buffer = 0.2;
  else if (state === 'dead') {if(deadT>=0.22)start();else retryQueued=true;}
}
cv.addEventListener('pointerdown', e => { e.preventDefault(); press(e.clientX, e.clientY); });
// Swallow every touch so the host app never reads a drag or swipe as "close" or "back".
for (const ev of ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'gesturestart'])
  cv.addEventListener(ev, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.repeat) return;
  if(e.code==='Escape') {e.preventDefault();if(openDialog)closeDialog();else setPaused(!paused);return;}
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
    currents=currents.filter(c=>c.b+c.wb>beatPos-2);
    music();
    const world = worldNow(), cave = world === 'cave';
    mixWorld(world);
    if (!tr && !tutorial && hh < 100 && t >= nextWarning) {
      sfx.warning(hh < 65); nextWarning = t + (hh < 65 ? 0.85 : 1.8);
    }
    if (world === 'mansion' && Math.random() < dt / 7) { if(!settings.reducedMotion)lightning = 1; sfx.thunder(); }
    if (world !== 'neon') {
      const dg = Math.max(0, Math.min(1, (110 - hh) / 80));
      if (dg > 0) shake = Math.max(shake, dg * 2.5);
      if (Math.random() < (5 + 40 * dg) * dt) dust.push({ x: Math.random() * W, y: cTop + 2, vy: 30 + Math.random() * 60, life: 2 });
    }

    const p = player;
    buffer -= dt;
    if (buffer > 0 && p.grounded) flip();
    if (p.grounded) p.y = p.g === 1 ? cBot - PS : cTop;
    else {
      const current=currents.find(c=>beatPos>=c.b&&beatPos<=c.b+c.wb);
      p.vy += G * (p.g+(current?current.dir*0.12:0)) * dt;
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
        } else if (ROUND_M[world] || o.motion==='pendulum') {
          // round boulder
          const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
          const nx = Math.max(ax, Math.min(cx, ax + aw)), ny = Math.max(ay, Math.min(cy, ay + ah));
          hit = ((nx - cx) / (r.w * 0.45)) ** 2 + ((ny - cy) / (r.h * 0.45)) ** 2 < 1;
        }
        if (hit) { die(false,{...r,type:o.motion==='pendulum'?'pendulum':o.type,world}); return; }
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
        if (o.near) { runStats.near = (runStats.near || 0) + 1; (runStats.nearKinds = runStats.nearKinds || {})[o.near] = (runStats.nearKinds[o.near] || 0) + 1; if (play()) { osc('triangle', 1100, 1650, now(), 0.14, 0.07, master); osc('sine', 1650, 2200, now() + 0.06, 0.16, 0.05, master); } }
        addPoint(PX + PS / 2, p.g === 1 ? p.y - 16 : p.y + PS + 16, o.near ? '+3 ' + o.near.toUpperCase() + '!' : '+1', o.near ? 3 : 1);
      }
    }
    const pcx = PX + PS / 2, pcy = p.y + PS / 2;
    for (const o of orbs) {
      const ox = sx(o.b), oy = orbY(o);
      if (!o.got && Math.hypot(ox - pcx, oy - pcy) < 27) {
        o.got = true; stageOrbs++; recordOrb(); push += ORB_PUSH + 10 * diff(); orbFlash = 1; sfx.orb();
        burst(ox, oy, 24, 50, 320, 0.6, 4);
        rings.push({ x: ox, y: oy, r: 8, life: 0.5, max: 0.5, hue: 50 });
        addPoint(ox, oy - 24, '+1 ↕');
      }
    }
    updateTutorial();

    if (world === 'sea' && Math.random() < 0.5) parts.push({ x: PX - 2, y: pcy + (Math.random() - 0.5) * 8, vx: -60, vy: -40 - Math.random() * 40, life: 0.7, max: 0.7, size: 2 + Math.random() * 3, col: 'rgba(210,240,255,A)', ring: true });
    if (world === 'mansion') parts.push({ x: PX + 2, y: pcy + (Math.random() - 0.5) * 14, vx: -40, vy: (Math.random() - 0.5) * 20, life: 0.5, max: 0.5, size: 3 + Math.random() * 4, col: 'rgba(220,230,255,A)' });
    if (cave) parts.push({ x: PX + 1, y: pcy + 3 * Math.cos(p.rot) + (Math.random() - 0.5) * 4, vx: -140 - Math.random() * 80, vy: (Math.random() - 0.5) * 30, life: 0.28, max: 0.28, size: 2 + Math.random() * 3, hue: 35 });
    trail.push({ x: pcx, y: pcy });
    for (const tp of trail) tp.x -= dx;
    if (trail.length > 22) trail.shift();
  } else if (state === 'menu') {
    player.y = cBot - PS;
  } else if (state === 'dead') {
    deadT += dt;
    if(retryQueued&&deadT>=0.22){start();return;}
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
}

function land(y, surf) {
  const p = player;
  p.y = y; p.vy = 0; p.grounded = true; p.sq = 1; p.landT = t;
  shake = Math.max(shake, 4);
  sfx.land();
  burst(PX + PS / 2, surf, 12, hueNow(), 220, 0.4, 3);
}

// ---------- Render ----------
function glow(color, blur) { ctx.shadowColor = color; ctx.shadowBlur = blur; }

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
function artCoral(x, y, size, seed, color, alpha = 1) {
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color; ctx.lineCap = 'round';
  for (let j = 0; j < 5; j++) {
    const dx = (j - 2) * size * 0.19, h = size * (0.5 + hash(seed + j) * 0.5);
    ctx.lineWidth = Math.max(1, size * 0.065);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(dx * 0.3, -h * 0.3, dx, -h * 0.4, dx, -h); ctx.stroke();
    ctx.lineWidth *= 0.6;
    for (let k = 0; k < 3; k++) {
      const yy = -h * (0.4 + k * 0.2), s = (j % 2 ? 1 : -1) * size * 0.16;
      ctx.beginPath(); ctx.moveTo(dx * 0.8, yy); ctx.quadraticCurveTo(dx + s, yy, dx + s, yy - size * 0.14); ctx.stroke();
    }
  }
  ctx.restore();
}


function caveBG(scroll, hue, pulse) {
  ctx.save(); ctx.beginPath(); ctx.rect(0, cTop, W, cBot - cTop); ctx.clip();
  const g = ctx.createLinearGradient(0, cTop, 0, cBot);
  g.addColorStop(0, '#170f33'); g.addColorStop(0.47, '#10152c'); g.addColorStop(1, '#17102a');
  ctx.fillStyle = g; ctx.fillRect(0, cTop, W, cBot - cTop);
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
  const fog = ctx.createLinearGradient(0, CY - 30, 0, cBot);
  fog.addColorStop(0, 'transparent'); fog.addColorStop(1, 'rgba(95,66,148,0.12)');
  ctx.fillStyle = fog; ctx.fillRect(0, CY - 30, W, Math.max(0, cBot - CY + 30));
  for (let i = 0; i < Math.ceil(W / 28); i++) {
    const span = W + 100, x = ((hash(i * 9.1) * span - scroll * 0.4) % span + span) % span - 50;
    const y = cTop + 14 + hash(i * 3.3) * Math.max(1, cBot - cTop - 28), tw = 0.5 + 0.5 * Math.sin(t * 1.7 + i);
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
function seaBG(scroll, hue, pulse) {
  ctx.save(); ctx.beginPath(); ctx.rect(0, cTop, W, cBot - cTop); ctx.clip();
  const g = ctx.createLinearGradient(0, cTop, 0, cBot);
  g.addColorStop(0, '#124962'); g.addColorStop(0.4, '#092c44'); g.addColorStop(1, '#061c30');
  ctx.fillStyle = g; ctx.fillRect(0, cTop, W, cBot - cTop);
  // Broad soft shafts with a brighter core, fading before the floor.
  const ps = scroll * 0.12;
  for (let i = Math.floor(ps / 210) - 1; i <= Math.ceil((ps + W) / 210); i++) {
    const x = i * 210 - ps + Math.sin(t * 0.3 + i) * 20;
    const ray = ctx.createLinearGradient(0, cTop, 0, cBot);
    ray.addColorStop(0, 'rgba(109,216,224,0.13)'); ray.addColorStop(1, 'rgba(51,130,159,0)');
    artPoly([[x, cTop], [x + 28, cTop], [x + 220, cBot], [x + 60, cBot]], ray);
    artPoly([[x + 8, cTop], [x + 15, cTop], [x + 155, cBot], [x + 100, cBot]], ray);
  }
  // Sunken arcade in the far background.
  const ruins = scroll * 0.18;
  for (let i = Math.floor(ruins / 270) - 1; i <= Math.ceil((ruins + W) / 270); i++) {
    const x = i * 270 - ruins, y = cBot - 135;
    ctx.strokeStyle = '#183d4c'; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(x, cBot); ctx.lineTo(x, y + 40); ctx.arc(x + 60, y + 40, 60, Math.PI, 0); ctx.lineTo(x + 120, cBot); ctx.stroke();
    ctx.strokeStyle = 'rgba(77,124,129,0.17)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + 60, y + 40, 68, Math.PI, 0); ctx.stroke();
  }
  for (let layer = 0; layer < 2; layer++) {
    const kp = scroll * (0.26 + layer * 0.12), step = 105 + layer * 45;
    for (let i = Math.floor(kp / step) - 1; i <= Math.ceil((kp + W) / step); i++) {
      const x = i * step - kp, height = 50 + hash(i * 2.9 + layer) * 120;
      if (i % 3 === 0) artCoral(x, cBot + 5, height * 0.7, i, '#3f6376', 0.4);
      else {
        for (let k = 0; k < 3; k++) {
          ctx.beginPath(); ctx.moveTo(x + k * 10, cBot);
          for (let j = 1; j <= 9; j++) ctx.lineTo(x + k * 10 + Math.sin(t * 0.9 + i + j * 0.5) * j * 1.4, cBot - height * j / 9);
          ctx.strokeStyle = layer ? '#235c62' : '#1b4956'; ctx.lineWidth = 3 + layer * 2; ctx.stroke();
        }
      }
    }
  }
  // Schools of small, subdued fish are scenery, never collectible shapes.
  for (let school = 0; school < Math.ceil(W / 450); school++) for (let k = 0; k < 7; k++) {
    const span = W + 180, x = ((school * 467 + k * 19 - scroll * 0.2 - t * 9) % span + span) % span - 70;
    const y = CY - 65 + Math.sin(k * 4 + school) * 27 + Math.sin(t + school) * 8;
    ctx.fillStyle = 'rgba(107,164,176,0.26)'; ctx.beginPath(); ctx.ellipse(x, y, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
    artPoly([[x + 4, y], [x + 8, y - 3], [x + 8, y + 3]], 'rgba(107,164,176,0.26)');
  }
  for (let i = 0; i < Math.ceil(W / 32); i++) {
    const span = W + 100, x = ((hash(i * 7.7) * span - scroll * 0.48) % span + span) % span - 50;
    const h = Math.max(1, cBot - cTop), y = cBot - ((hash(i * 2.2) * h + t * 9) % h);
    ctx.fillStyle = 'rgba(170,224,236,0.3)'; ctx.beginPath(); ctx.arc(x, y, 0.8 + hash(i) * 0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function seaEdges(scroll, rail, pulse, yMin, yMax) {
  let g = ctx.createLinearGradient(0, cTop, 0, cTop - 90);
  g.addColorStop(0, '#81bcc9'); g.addColorStop(0.15, '#2c617b'); g.addColorStop(1, '#091c30');
  ctx.fillStyle = g; edgeBand(cTop, -1, 2.2, yMin, scroll); ctx.fill();
  ctx.save(); edgeBand(cTop, -1, 2.2, yMin, scroll); ctx.clip();
  for (let i = Math.floor(scroll / 75) - 1; i <= Math.ceil((scroll + W) / 75); i++) {
    const x = i * 75 - scroll;
    const depth = 18 + hash(i) * 50;
    artPoly([[x, cTop], [x + 32, cTop - depth], [x + 74, cTop - 12]], 'rgba(139,211,225,0.09)', 'rgba(176,234,241,0.11)');
  }
  ctx.restore(); edgeRim(cTop, -1, 2.2, scroll, rail, pulse);
  g = ctx.createLinearGradient(0, cBot, 0, cBot + 100);
  g.addColorStop(0, '#3d7576'); g.addColorStop(0.2, '#23454e'); g.addColorStop(1, '#091b28');
  ctx.fillStyle = g; edgeBand(cBot, 1, 5.9, yMax, scroll); ctx.fill();
  ctx.save(); edgeBand(cBot, 1, 5.9, yMax, scroll); ctx.clip();
  for (let i = Math.floor(scroll / 62) - 1; i <= Math.ceil((scroll + W) / 62); i++) {
    const x = i * 62 - scroll;
    ctx.fillStyle = '#29404e'; ctx.beginPath(); ctx.ellipse(x + 20, cBot + 38, 32, 14, -0.2, 0, Math.PI * 2); ctx.fill();
    if (hash(i * 3.3) > 0.4) artCoral(x + 12, cBot + 52, 20 + hash(i) * 24, i, i % 2 ? '#ad607b' : '#4d9c99', 0.65);
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = 'rgba(154,181,164,0.3)'; ctx.fillRect(x + hash(i + k * 3) * 60, cBot + 12 + hash(i * 8 + k) * 60, 2, 1);
    }
  }
  ctx.restore(); edgeRim(cBot, 1, 5.9, scroll, rail, pulse);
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
function bubble(x, y, rr) {
  glow('rgba(255,255,255,0.9)', 20);
  ctx.strokeStyle = 'rgba(235,250,255,0.95)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, rr + 3, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(180,230,255,0.25)'; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.ellipse(x - rr * 0.4, y - rr * 0.45, rr * 0.38, rr * 0.2, -0.6, 0, Math.PI * 2); ctx.fill();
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

// ===== HAUNTED MANSION =====
function mansionBG(scroll) {
  ctx.save(); ctx.beginPath(); ctx.rect(0, cTop, W, cBot - cTop); ctx.clip();
  const bg = ctx.createLinearGradient(0, cTop, 0, cBot);
  bg.addColorStop(0, '#171522'); bg.addColorStop(0.55, '#30202c'); bg.addColorStop(1, '#14121f');
  ctx.fillStyle = bg; ctx.fillRect(0, cTop, W, cBot - cTop);
  const ps = scroll * 0.42;
  // Wallpaper, wood paneling, and pilasters establish an actual hall.
  for (let i = Math.floor(ps / 38) - 1; i <= Math.ceil((ps + W) / 38); i++) {
    const x = i * 38 - ps;
    ctx.fillStyle = 'rgba(174,103,127,0.05)'; ctx.fillRect(x, cTop, 17, cBot - cTop);
    for (let y = cTop + 28; y < cBot - 60; y += 42) {
      ctx.strokeStyle = 'rgba(174,103,127,0.14)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(x + 8, y, 4, 9, 0.5, 0, Math.PI * 2); ctx.ellipse(x + 14, y, 4, 9, -0.5, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.fillStyle = '#211820'; ctx.fillRect(0, cBot - 60, W, 60);
  ctx.fillStyle = '#584034'; ctx.fillRect(0, cBot - 62, W, 3);
  for (let i = Math.floor(ps / 90) - 1; i <= Math.ceil((ps + W) / 90); i++) {
    const x = i * 90 - ps;
    ctx.strokeStyle = '#3f2c2a'; ctx.lineWidth = 2; ctx.strokeRect(x + 9, cBot - 51, 69, 40);
  }
  for (let i = Math.floor(ps / 325) - 1; i <= Math.ceil((ps + W) / 325); i++) {
    const x = i * 325 - ps + 58, top = CY - 152, ww = 104, h = 245;
    // Moon glow stays behind the window, with muted blue cast light on the wall.
    artHalo(x + ww / 2, top + 90, 150, 'rgba(98,130,195,0.15)');
    ctx.save(); ctx.beginPath(); ctx.moveTo(x, top + h); ctx.lineTo(x, top + 52); ctx.arc(x + 52, top + 52, 52, Math.PI, 0); ctx.lineTo(x + ww, top + h); ctx.closePath();
    const sky = ctx.createLinearGradient(0, top, 0, top + h);
    sky.addColorStop(0, '#42567b'); sky.addColorStop(1, '#182839'); ctx.fillStyle = sky; ctx.fill(); ctx.clip();
    ctx.fillStyle = '#b1bdd0'; ctx.beginPath(); ctx.arc(x + 69, top + 53, 23, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8294b2'; ctx.beginPath(); ctx.arc(x + 77, top + 48, 21, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#192333'; ctx.lineWidth = 4; ctx.beginPath();
    ctx.moveTo(x + 17, top + h); ctx.lineTo(x + 29, top + 116); ctx.lineTo(x + 18, top + 75);
    ctx.moveTo(x + 27, top + 139); ctx.lineTo(x + 56, top + 113); ctx.lineTo(x + 66, top + 82); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#78665a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x, top + h); ctx.lineTo(x, top + 52); ctx.arc(x + 52, top + 52, 52, Math.PI, 0); ctx.lineTo(x + ww, top + h); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = '#171722'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x + 52, top + 3); ctx.lineTo(x + 52, top + h); ctx.moveTo(x, top + 99); ctx.lineTo(x + ww, top + 99); ctx.moveTo(x, top + 170); ctx.lineTo(x + ww, top + 170); ctx.stroke();
    // Drapery remains low contrast to separate it from the outlined drape hazards.
    for (const side of [-1, 1]) {
      const xx = side < 0 ? x - 18 : x + ww - 10;
      const velvet = ctx.createLinearGradient(xx, 0, xx + 30, 0); velvet.addColorStop(0, '#221826'); velvet.addColorStop(0.5, '#543044'); velvet.addColorStop(1, '#2b1b2b');
      artPoly([[xx, top - 5], [xx + 30, top - 5], [xx + 19, top + 120], [xx + 27, top + h + 5], [xx - 2, top + h + 5]], velvet);
      ctx.fillStyle = '#856744'; ctx.fillRect(xx + 7, top + 117, 15, 4);
    }
    const colX = x + 177;
    const col = ctx.createLinearGradient(colX, 0, colX + 28, 0); col.addColorStop(0, '#221b24'); col.addColorStop(0.4, '#4c3b40'); col.addColorStop(1, '#1b1822');
    ctx.fillStyle = col; ctx.fillRect(colX, cTop, 28, cBot - cTop); ctx.fillStyle = '#5e4744'; ctx.fillRect(colX - 5, cTop + 14, 38, 7);
    const sy = CY - 18, flame = 0.8 + Math.sin(t * 9 + i) * 0.12;
    artHalo(colX + 14, sy, 85, `rgba(232,153,76,${0.19 * flame})`);
    ctx.strokeStyle = '#9c7850'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(colX + 14, sy + 28); ctx.lineTo(colX + 14, sy + 12); ctx.lineTo(colX + 4, sy + 12); ctx.stroke();
    ctx.fillStyle = '#c4ae8d'; ctx.fillRect(colX + 1, sy, 6, 13);
    ctx.fillStyle = '#f8ca84'; ctx.beginPath(); ctx.ellipse(colX + 4, sy - 4, 2.4, flame * 6, 0.1, 0, Math.PI * 2); ctx.fill();
  }
  // A translucent floor mist follows the hall instead of obscuring hazards.
  const mist = ctx.createLinearGradient(0, cBot - 48, 0, cBot);
  mist.addColorStop(0, 'transparent'); mist.addColorStop(1, 'rgba(119,151,158,0.1)');
  ctx.fillStyle = mist; ctx.fillRect(0, cBot - 48, W, 48);
  if (lightning > 0) { ctx.fillStyle = `rgba(190,209,255,${lightning * 0.16})`; ctx.fillRect(0, cTop, W, cBot - cTop); }
  ctx.restore();
}

function mansionEdges(scroll, rail, pulse, yMin, yMax) {
  // crown molding
  let g = ctx.createLinearGradient(0, cTop, 0, cTop - 80);
  g.addColorStop(0, '#3a1d12'); g.addColorStop(1, '#0f0604');
  ctx.fillStyle = g; ctx.fillRect(0, yMin, W, cTop - yMin);
  ctx.fillStyle = 'rgba(200,150,80,0.35)';
  for (let x = -(scroll % 16); x < W; x += 16) ctx.fillRect(x, cTop - 14, 8, 6);
  ctx.fillStyle = 'rgba(200,150,80,0.5)'; ctx.fillRect(0, cTop - 20, W, 2);
  // floorboards
  g = ctx.createLinearGradient(0, cBot, 0, cBot + 90);
  g.addColorStop(0, '#5a3520'); g.addColorStop(1, '#140905');
  ctx.fillStyle = g; ctx.fillRect(0, cBot, W, yMax - cBot);
  ctx.strokeStyle = 'rgba(20,8,4,0.7)'; ctx.lineWidth = 2; ctx.beginPath();
  for (let row = 0; row < 4; row++) {
    const y = cBot + 14 + row * 18; ctx.moveTo(0, y); ctx.lineTo(W, y);
    for (let i = Math.floor(scroll / 110) - 1; i <= Math.floor((scroll + W) / 110) + 1; i++) {
      const x = i * 110 - scroll + hash(i * 3 + row) * 60; ctx.moveTo(x, y - 18 + (row ? 0 : 4)); ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
  for (const [y] of [[cTop], [cBot]]) {
    glow(rail, 10 + 16 * pulse); ctx.strokeStyle = rail; ctx.lineWidth = 2.5 + 1.5 * pulse + 3 * orbFlash;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); ctx.shadowBlur = 0;
  }
}
function mansionWall(r, o, pending) {
  const amber = 'hsl(36,100%,60%)', kind = hash(o.seed) < 0.5 ? 0 : 1;
  ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  if (!o.floor) { // hanging drapes
    const g = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0);
    const n = Math.max(2, Math.round(r.w / 16));
    for (let k = 0; k <= n; k++) g.addColorStop(k / n, k % 2 ? '#7a1424' : '#3a0812');
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = '#c9a050'; ctx.fillRect(r.x, r.y, r.w, 5);
    for (let x = r.x + 3; x < r.x + r.w - 2; x += 6) { ctx.fillRect(x, r.y + r.h - 7, 2, 7); }
  } else if (kind === 0) { // bookshelf
    ctx.fillStyle = '#3d2214'; ctx.fillRect(r.x, r.y, r.w, r.h);
    for (let y = r.y + 6, row = 0; y < r.y + r.h - 6; y += 24, row++) {
      let x = r.x + 4;
      while (x < r.x + r.w - 6) {
        const bw = 3 + hash(o.seed + row * 13 + x) * 5, bh = 12 + hash(o.seed + x * 0.7 + row) * 7;
        ctx.fillStyle = `hsl(${hash(o.seed + x + row * 7) * 360},45%,${30 + hash(x + row) * 20}%)`;
        ctx.fillRect(x, y + 20 - bh, bw, bh); x += bw + 1;
      }
      ctx.fillStyle = '#1e0f08'; ctx.fillRect(r.x, y + 20, r.w, 4);
    }
  } else { // grandfather clock
    ctx.fillStyle = '#4a2814'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = '#2a140a'; ctx.fillRect(r.x + 4, r.y + Math.min(r.h * 0.4, 70), r.w - 8, r.h);
    const cr = Math.min(r.w * 0.36, 16), cy = r.y + cr + 6;
    ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.arc(r.x + r.w / 2, cy, cr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2a140a'; ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.moveTo(r.x + r.w / 2, cy); ctx.lineTo(r.x + r.w / 2 + Math.cos(t) * cr * 0.7, cy + Math.sin(t) * cr * 0.7);
    ctx.moveTo(r.x + r.w / 2, cy); ctx.lineTo(r.x + r.w / 2 + Math.cos(t / 12) * cr * 0.5, cy + Math.sin(t / 12) * cr * 0.5); ctx.stroke();
    const py = Math.min(r.y + r.h - 20, cy + cr + 40), sw = Math.sin(t * 3) * 0.35;
    ctx.strokeStyle = '#c9a050'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(r.x + r.w / 2, cy + cr); ctx.lineTo(r.x + r.w / 2 + Math.sin(sw) * 40, py); ctx.stroke();
    ctx.fillStyle = '#c9a050'; ctx.beginPath(); ctx.arc(r.x + r.w / 2 + Math.sin(sw) * 40, py, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  glow(amber, 14); ctx.strokeStyle = pending ? '#ffe2a8' : amber; ctx.lineWidth = 2;
  if (pending) ctx.setLineDash([8, 6]);
  ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2); ctx.setLineDash([]); ctx.shadowBlur = 0;
}
function portrait(r, o) {
  ctx.fillStyle = '#20141c'; ctx.fillRect(r.x, r.y, r.w, r.h);
  const cx = r.x + r.w / 2, fy = r.y + r.h * 0.42;
  ctx.fillStyle = 'rgba(200,190,210,0.25)'; ctx.beginPath(); ctx.ellipse(cx, fy, r.w * 0.28, r.h * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(cx - r.w * 0.32, fy + r.h * 0.2, r.w * 0.64, r.h * 0.4);
  const blink = Math.sin(t * 2 + o.seed) > 0.95 ? 0.15 : 1;
  glow('#ff3a3a', 10); ctx.fillStyle = `rgba(255,70,70,${0.9 * blink})`;
  ctx.beginPath(); ctx.ellipse(cx - r.w * 0.1, fy - 2, 2, 2 * blink + 0.5, 0, 0, Math.PI * 2); ctx.ellipse(cx + r.w * 0.1, fy - 2, 2, 2 * blink + 0.5, 0, 0, Math.PI * 2); ctx.fill();
  glow('hsl(45,90%,55%)', 12); ctx.strokeStyle = '#c9a050'; ctx.lineWidth = 5; ctx.strokeRect(r.x + 2.5, r.y + 2.5, r.w - 5, r.h - 5);
  ctx.shadowBlur = 0; ctx.strokeStyle = '#8a6a30'; ctx.lineWidth = 1; ctx.strokeRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12);
}
function wisp(x, y, rr) {
  const f = Math.sin(t * 10 + x * 0.05) * 2;
  glow('hsl(160,100%,60%)', 24); ctx.fillStyle = 'hsla(160,100%,62%,0.9)';
  ctx.beginPath(); ctx.moveTo(x, y - rr * 2 - f); ctx.quadraticCurveTo(x + rr * 1.4, y, x, y + rr); ctx.quadraticCurveTo(x - rr * 1.4, y, x, y - rr * 2 - f); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(230,255,245,0.95)'; ctx.beginPath(); ctx.arc(x, y + rr * 0.1, rr * 0.45, 0, Math.PI * 2); ctx.fill();
}
function ghostPlayer(p) {
  flipXform(p, 0.3);
  glow('#fff', 20); ctx.fillStyle = 'rgba(245,245,255,0.95)';
  const w = Math.sin(t * 10) * 2.5;
  ctx.beginPath(); ctx.moveTo(-12, 11); ctx.lineTo(-12, -1); ctx.arc(0, -1, 12, Math.PI, 0); ctx.lineTo(12, 11);
  for (let k = 0; k < 3; k++) { const x0 = 12 - k * 8; ctx.quadraticCurveTo(x0 - 4, 15 + (k % 2 ? w : -w), x0 - 8, 11); }
  ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = '#1c0b12';
  ctx.beginPath(); ctx.ellipse(2, -3, 2.2, 3.2, 0, 0, Math.PI * 2); ctx.ellipse(8.5, -3, 2, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5.5, 4, 1.6, 0, Math.PI * 2); ctx.fill();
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
  } else if (world === 'mansion') {
    ctx.beginPath(); ctx.rect(r.x + 3, r.y + 3, Math.max(0, r.w - 6), Math.max(0, r.h - 6)); ctx.clip();
    if (o.type === 'wall' && !o.floor) {
      const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h); g.addColorStop(0, 'rgba(243,150,141,0.19)'); g.addColorStop(0.6, 'transparent'); g.addColorStop(1, 'rgba(7,3,14,0.35)');
      ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = '#d0a761'; ctx.lineWidth = 1; ctx.beginPath();
      ctx.moveTo(r.x + 3, r.y + r.h - 10); ctx.quadraticCurveTo(r.x + r.w / 2, r.y + r.h - 18, r.x + r.w - 3, r.y + r.h - 10); ctx.stroke();
    } else {
      const g = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0); g.addColorStop(0, 'rgba(255,211,155,0.23)'); g.addColorStop(0.15, 'transparent'); g.addColorStop(0.88, 'transparent'); g.addColorStop(1, 'rgba(0,0,0,0.4)');
      ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = '#ae8750'; ctx.lineWidth = 1;
      ctx.strokeRect(r.x + 5, r.y + 5, Math.max(0, r.w - 10), Math.max(0, r.h - 10));
    }
  }
  ctx.restore();
}

function drawCurrents() {
  ctx.save();ctx.beginPath();ctx.rect(0,cTop,W,cBot-cTop);ctx.clip();
  for(const current of currents) {
    const x=sx(current.b),width=current.wb*PPB;if(x>W||x+width<0)continue;
    const g=ctx.createLinearGradient(x,0,x+width,0);g.addColorStop(0,'rgba(76,222,228,0)');g.addColorStop(0.5,'rgba(76,222,228,0.095)');g.addColorStop(1,'rgba(76,222,228,0)');
    ctx.fillStyle=g;ctx.fillRect(x,cTop,width,cBot-cTop);
    ctx.strokeStyle='rgba(133,236,237,0.3)';ctx.lineWidth=1.5;
    const drift=settings.reducedMotion?0:(beatPos*35)%50;
    for(let xx=x+26;xx<x+width-16;xx+=42)for(let y=cTop+52;y<cBot-30;y+=50) {
      const yy=y+current.dir*drift;ctx.beginPath();ctx.moveTo(xx-5,yy-current.dir*5);ctx.lineTo(xx,yy);ctx.lineTo(xx+5,yy-current.dir*5);ctx.stroke();
    }
    ctx.font='700 10px system-ui,sans-serif';ctx.textAlign='left';ctx.fillStyle='rgba(160,242,243,0.8)';
    if (vertical) { ctx.save(); ctx.translate(x + 14, cTop + 24); ctx.transform(0, 1, 1, 0, 0, 0); ctx.fillText(current.dir < 0 ? 'CURRENT \u2190' : 'CURRENT \u2192', 0, 0); ctx.restore(); }
    else ctx.fillText(current.dir<0?'RISING CURRENT':'FALLING CURRENT',x+14,cTop+24);
  }
  ctx.restore();
}
function pendulum(r,o) {
  const cx=r.x+r.w/2,cy=r.y+r.h/2,rx=r.w*0.48,ry=r.h*0.48;
  ctx.save();ctx.strokeStyle='rgba(148,126,96,0.3)';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(sx(o.b)+r.w/2,cTop);ctx.lineTo(cx,cy-ry);ctx.stroke();
  const g=ctx.createRadialGradient(cx-rx*.3,cy-ry*.35,1,cx,cy,Math.max(rx,ry));g.addColorStop(0,'#d3bd83');g.addColorStop(0.45,'#6f5437');g.addColorStop(1,'#281a20');
  glow('#ffc46e',12);ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#efc980';ctx.lineWidth=2;ctx.stroke();ctx.shadowBlur=0;
  ctx.fillStyle='#261d24';ctx.beginPath();ctx.ellipse(cx,cy,rx*.76,ry*.76,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#d7c295';ctx.lineWidth=1;
  for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*rx*.64,cy+Math.sin(a)*ry*.64);ctx.lineTo(cx+Math.cos(a)*rx*.71,cy+Math.sin(a)*ry*.71);ctx.stroke();}
  const a=beatPos*.3;ctx.beginPath();ctx.moveTo(cx+Math.sin(a)*rx*.48,cy-Math.cos(a)*ry*.48);ctx.lineTo(cx,cy);ctx.lineTo(cx-rx*.3,cy+ry*.14);ctx.stroke();ctx.restore();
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
function render() {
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
    if (cave) { caveBG(sceneryScroll, hue, pulse); caveEdges(sceneryScroll, rail, pulse, yMin, yMax, hue); }
    else if (world === 'sea') { seaBG(sceneryScroll, hue, pulse); seaEdges(sceneryScroll, rail, pulse, yMin, yMax); }
    else { mansionBG(sceneryScroll); mansionEdges(sceneryScroll, rail, pulse, yMin, yMax); }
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

  if(world==='sea')drawCurrents();
  // obstacles
  for (const o of obs) {
    const r = rect(o);
    if (r.off || r.x > W + 10 || r.x + r.w < -10) continue;
    const c = o.type === 'mid' ? alt : main;
    const pending = o.sw && !o.done;
    if (cave) {
      if (o.type === 'mid') boulder(r, o, 185); else rockWall(r, o, hue, pending);
    } else if (world === 'sea') {
      if (o.type === 'mid') jelly(r, o); else seaWall(r, o, pending);
    } else if (world === 'mansion') {
      if(o.motion==='pendulum')pendulum(r,o);else if (o.type === 'mid') portrait(r, o); else mansionWall(r, o, pending);
    } else {
      ctx.shadowBlur = 0;
      ctx.fillStyle = o.type === 'mid' ? `hsla(${(hue + 150) % 360},100%,60%,0.18)` : `hsla(${hue},100%,60%,0.15)`;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      glow(c, 16); ctx.strokeStyle = c; ctx.lineWidth = 2.5;
      if (pending) ctx.setLineDash([8, 6]);
      ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      ctx.setLineDash([]);
    }
    if (world !== 'neon'&&o.motion!=='pendulum') artHazardDetails(r, o, world);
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
    if (o.swT && t - o.swT < 0.3) { ctx.shadowBlur = 0; ctx.fillStyle = `rgba(255,255,255,${(0.3 - (t - o.swT)) * 2})`; ctx.fillRect(r.x, r.y, r.w, r.h); }
  }

  if(state==='dead'&&deathHit){ctx.shadowBlur=0;ctx.strokeStyle='#ff7d8b';ctx.lineWidth=3;ctx.strokeRect(deathHit.x-4,deathHit.y-4,deathHit.w+8,deathHit.h+8);}

  // first-time tip: pulse a frame around the new thing
  if (tip && state === 'play') {
    let box = null;
    if (tip.ref) { const r = rect(tip.ref); if (!r.off) box = [r.x, r.y, r.w, r.h]; }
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
    if (world === 'mansion') { wisp(ox, oy, rr); continue; }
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
  else if (state !== 'dead' && world === 'mansion') ghostPlayer(player);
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
    ctx.font = `900 ${44 + scorePop * 16}px system-ui, sans-serif`;
    glow(main, 20); ctx.fillStyle = '#fff';
    ctx.fillText(score, W / 2, 36);
    ctx.shadowBlur = 0;
    const st = tr && !tr.swapped ? tr.from : stageOf(progress), prog = tr && !tr.swapped ? 1 : (progress % STAGE_LEN) / STAGE_LEN;
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(W / 2 - 50, 62, 100, 4);
    ctx.fillStyle = main; ctx.fillRect(W / 2 - 50, 62, 100 * prog, 4);
    ctx.font = '700 11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.textAlign = 'right'; ctx.fillText((daily ? 'DAILY #' + dailyN + ' \u00b7 ' : '') + 'STAGE ' + stageLabel(st), W / 2 - 58, 64);
    ctx.textAlign = 'left'; ctx.fillText(stageLabel(st + 1), W / 2 + 58, 64);
    ctx.textAlign = 'center';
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
    const y = vertical ? CY : 150, bw = Math.min(W - 24, 470), bh = 64;
    ctx.save(); ctx.globalAlpha = a; ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(10,18,32,0.92)'; ctx.strokeStyle = 'rgba(255,224,130,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(W / 2 - bw / 2, y - bh / 2, bw, bh, 12) : ctx.rect(W / 2 - bw / 2, y - bh / 2, bw, bh); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 13px system-ui, sans-serif'; ctx.fillStyle = 'hsl(48,100%,70%)'; ctx.fillText('NEW \u00b7 ' + title.toUpperCase(), W / 2, y - 14);
    fitText(body, 16, bw - 24, 600); ctx.fillStyle = '#eef6ff'; ctx.fillText(body, W / 2, y + 12);
    ctx.restore();
  }
  ctx.shadowBlur = 0;
  if (state === 'menu') {
    overlay(0.35);
    const pz = settings.reducedMotion?1:1 + Math.sin(t * 3) * 0.03;
    // Title on one line: FLIPSIDE in white, RUSH in the world colour, scaled down to fit narrow screens.
    ctx.save(); ctx.translate(W / 2, H / 2 - 80); ctx.scale(pz, pz);
    ctx.font = '900 72px system-ui, sans-serif';
    const tw1 = ctx.measureText('FLIPSIDE ').width, tw2 = ctx.measureText('RUSH').width, fit = Math.min(1, (W - 40) / (tw1 + tw2));
    ctx.scale(fit, fit); ctx.textAlign = 'left';
    glow(main, 30); ctx.fillStyle = '#fff'; ctx.fillText('FLIPSIDE ', -(tw1 + tw2) / 2, 0);
    ctx.fillStyle = `hsl(${hue},100%,72%)`; ctx.fillText('RUSH', -(tw1 + tw2) / 2 + tw1, 0);
    ctx.restore(); ctx.textAlign = 'center';
    ctx.shadowBlur = 0;
    ctx.font = '600 20px system-ui, sans-serif'; ctx.fillStyle = `hsla(${hue},100%,80%,${0.6 + 0.4 * Math.sin(t * 4)})`;
    ctx.fillText('TAP TO START', W / 2, H / 2 - 20);
    ctx.font = '500 15px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('dodge the walls · don’t flip into floating blocks', W / 2, H / 2 + 12);
    ctx.fillStyle = 'hsl(50,100%,70%)';
    ctx.fillText('grab orbs to stop the corridor closing in', W / 2, H / 2 + 34);
    if (best > 0) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '700 18px system-ui, sans-serif'; ctx.fillText('BEST  ' + best + '  \u00b7  STAGE ' + stageLabel(bestStage || stageOf(best)), W / 2, H / 2 + 74); }
    ctx.font='500 13px system-ui,sans-serif';ctx.fillStyle='#9eb8c9';ctx.fillText('One tap. Four worlds. Keep your space.',W/2,H/2+104);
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
    ctx.fillText((daily ? 'DAILY #' + dailyN + '  \u00b7  ' : '') + (crushed ? 'CRUSHED  \u00b7  ' : 'COLLISION  \u00b7  ') + 'STAGE ' + stageLabel(shownStage), W / 2, H / 2 - 140);
    ctx.font='500 13px system-ui,sans-serif';ctx.fillStyle='#c7d5e1';
    const cause=crushed?'Collect orbs to keep the corridor open.':deathHit?.type==='pendulum'?'Watch the pendulum’s swing.':deathHit?.type==='mid'?'Stay on a surface to pass floating hazards.':'Move to the clear side of the wall.';
    ctx.fillText(cause,W/2,H/2-112,W-38);
    ctx.font = '700 20px system-ui, sans-serif';
    if (newBest) { ctx.fillStyle = settings.reducedMotion?main:`hsl(${(t * 300) % 360},100%,70%)`; ctx.fillText(daily ? '★ NEW DAILY BEST ★' : '★ NEW BEST ★', W / 2, H / 2 + 20); }
    else { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText(daily ? 'TODAY\'S BEST  ' + dailyToday().best : 'BEST  ' + best, W / 2, H / 2 + 20); }
    ctx.font='500 13px system-ui,sans-serif';ctx.fillStyle='#a4bdcb';ctx.fillText(`${runStats.orbs} orbs · best chain ${runStats.bestChain}${runStats.near ? ' · ' + runStats.near + ' near miss' + (runStats.near === 1 ? '' : 'es') : ''}`,W/2,H/2+46);
    if (deadT > 0.22) {
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillStyle = `hsla(${hue},100%,80%,${0.6 + 0.4 * Math.sin(t * 5)})`;
      ctx.fillText('TAP TO RETRY', W / 2, H / 2 + 86);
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
      fitText('STAGE '+stageLabel(tr.from)+' COMPLETE',46,W-32); glow(main, 26); ctx.fillStyle = '#fff';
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
      fitText(WORLD_TITLE[worldOf(tr.to)],56,(W-32)/z); glow(main, 30); ctx.fillStyle = '#fff';
      ctx.fillText(WORLD_TITLE[worldOf(tr.to)], 0, 6);
      ctx.restore(); ctx.shadowBlur = 0;
      const tip = STAGE_TIP[tr.to] || (tr.to > 4 ? ((tr.to - 1) % WORLDS.length === 0 ? 'loop ' + (Math.floor((tr.to - 1) / WORLDS.length) + 1) + ' \u00b7 faster now' : 'faster now') : '');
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
  if (MODE === 'music') { if (!paused) { t += dt; beatPos += dt * bpm / 60; mixWorld(worldNow()); music(); } }   // soundtrack only
  else {
    if (tip && !paused) { tip.life -= dt; if (tip.life <= 0 || state !== 'play') tip = null; }
    update(dt * tipScale());
  }
  render();
  requestAnimationFrame(frame);
}
// ----- Preview pages: start a practice run in any world -----
function previewWorld(st) {
  reset(); practice = true; score = progress = (st - 1) * STAGE_LEN; shownStage = st;
  dispHue = hueFor(st); state = 'play'; stageT0 = t; if (MODE === 'music') bpm = 120;
  syncUI(); applyAudioSettings();
}
window.Flipside = { previewWorld, toggleMute, audio, isMuted: () => muted, setMuted: v => { muted = v; applyAudioSettings(); syncUI(); } };

reset();
initUI();
render();
requestAnimationFrame(frame);

// debug hook for automated testing
window.__fs = () => ({ progress, near: runStats ? runStats.near || 0 : 0, nearKinds: runStats ? runStats.nearKinds || {} : {}, tip: tip ? tip.id : '', tr: tr ? tr.t : -1, world: worldNow(), state, score, crushed, stage: stageOf(progress), paused, tutorial:tutorial?.phase??-1, dispHue, player, obs: obs.map(o => ({ ...rect(o), type: o.type, motion:o.motion, sw: !!(o.sw && !o.done) })),
  orbs: orbs.filter(o => !o.got).map(o => ({ x: sx(o.b), y: orbY(o), pos: o.pos })), bpm, hh, cTop, cBot, TFLIP, PX, PS, speed: bpm / 60 * PPB });
})();
