// Builds a disposable browser regression page. No packages or production test hooks.
// Run: node tools/focus-orb-check.js, then open the printed file URL in a browser.
const fs = require('node:fs'), path = require('node:path');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '..'), out = path.join(__dirname, 'out', 'focus-orb');

function checks() {
  // Stop the live loop and audio only in this disposable test copy.
  audio = () => {}; music = () => {}; mixWorld = () => {};
  const results = [], errors = [];
  const assert = (value, message) => { if (!value) throw new Error(message); };
  const test = (name, fn) => {
    try { fn(); results.push('PASS: ' + name); }
    catch (e) { results.push('FAIL: ' + name + ' — ' + e.message); errors.push(name); }
  };
  const key = (code, shiftKey = false) => {
    const e = new KeyboardEvent('keydown', { code, key: code === 'Tab' ? 'Tab' : code, shiftKey, bubbles: true, cancelable: true });
    document.activeElement.dispatchEvent(e); return e;
  };
  const menu = () => { reset(); state = 'menu'; lessonComplete = true; syncUI(); };
  const el = id => document.getElementById(id);
  for (const name of ['settings', 'goals', 'worlds', 'feedback']) {
    test(name + ': Done/Close returns focus to game', () => {
      menu(); el(name + '-open').focus(); el(name + '-open').click();
      assert(openDialog === name, 'dialog did not open');
      el(name === 'feedback' ? 'feedback-cancel' : name + '-close').click();
      assert(!openDialog && document.activeElement === cv, 'game does not have focus');
    });
    test(name + ': Escape then Space starts a run', () => {
      menu(); el(name + '-open').focus(); el(name + '-open').click(); key('Escape');
      assert(document.activeElement === cv, 'Escape did not focus game'); key('Space');
      assert(state === 'play' && !openDialog, 'Space did not start play');
    });
  }
  test('Leaderboard and name dialogs return focus to game', () => {
    for (const name of ['board', 'name']) {
      menu(); el('daily-board').focus(); showPanel(name); closeDialog();
      assert(document.activeElement === cv, name + ' left focus behind');
    }
  });
  test('Death screen: close Settings then Space retries', () => {
    menu(); state = 'dead'; deadT = 1; showDialog('settings'); closeDialog(); key('Space');
    assert(state === 'play' && !openDialog, 'retry did not start');
  });
  test('Paused Settings returns to Resume; resume restores flip control', () => {
    menu(); start(true); showDialog('settings');
    assert(paused, 'opening settings did not pause'); closeDialog();
    assert(paused && document.activeElement === el('resume-button'), 'Resume is not focused');
    el('resume-button').click(); assert(!paused && document.activeElement === cv, 'resume did not focus game');
    const g = player.g; key('Space'); update(0.01); assert(player.g === -g, 'Space did not flip');
  });
  test('Pointer play releases toolbar focus', () => {
    menu(); start(true); el('sound-button').focus();
    cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    assert(document.activeElement === cv && buffer > 0, 'pointer did not focus/flip game');
  });
  test('Settings keeps Tab and Shift+Tab within the dialog', () => {
    menu(); showDialog('settings'); el('settings-close').focus();
    assert(key('Tab').defaultPrevented && document.activeElement === el('settings-close-top'), 'Tab escaped');
    assert(key('Tab', true).defaultPrevented && document.activeElement === el('settings-close'), 'Shift+Tab escaped');
    closeDialog();
  });
  const collect = (st = 1, full = false) => {
    previewWorld(st); genEnd = 1e6; obs = []; tip = null;
    hh = full ? HH0 : 170; push = 0; cTop = CY - hh; cBot = CY + hh;
    player.y = cBot - PS; player.g = 1; player.grounded = true;
    orbs = [{ b: beatPos, pos: 1, got: false }]; update(0);
  };
  test('Orb pickup retains score/recovery and expires cleanly', () => {
    collect(); assert(score === 1 && runStats.orbs === 1 && push === ORB_PUSH, 'pickup reward changed');
    assert(orbFeedback && !orbFeedback.full, 'feedback was not created');
    update(0.1); assert(hh > 170 && hh <= HH0, 'corridor did not widen');
    setPaused(true); const life = orbFeedback.life; update(0.5);
    assert(orbFeedback.life === life, 'feedback expired while paused'); setPaused(false);
    update(1.2); assert(!orbFeedback, 'feedback did not expire');
    collect(); reset(); assert(!orbFeedback, 'feedback survived restart');
  });
  test('Full corridor uses accurate pickup copy', () => {
    collect(1, true); assert(orbFeedback.full && hh === HH0, 'full corridor was not recognized');
  });
  test('Reduced motion keeps markers and label stationary', () => {
    collect(); settings.reducedMotion = true;
    const commands = [], originals = {};
    for (const method of ['moveTo', 'lineTo', 'translate', 'fillText']) {
      originals[method] = ctx[method]; ctx[method] = (...args) => commands.push([method, ...args]);
    }
    try {
      drawOrbFeedback(); const before = JSON.stringify(commands); commands.length = 0;
      orbFeedback.life = 0.5; drawOrbFeedback();
      assert(JSON.stringify(commands) === before, 'markers or label moved');
    } finally { for (const method in originals) ctx[method] = originals[method]; }
    settings.reducedMotion = false;
  });
  for (const reduced of [false, true]) {
    test('Every world renders pickup feedback, reduced motion ' + reduced, () => {
      settings.reducedMotion = reduced;
      for (let st = 1; st <= WORLDS.length; st++) { collect(st); render(); }
      setPond(true); collect(); render(); setPond(false);
    });
  }
  test('Upright layout renders pickup feedback', () => {
    collect(); const oldVertical = vertical; vertical = true;
    try { render(); } finally { vertical = oldVertical; }
  });
  test('Tube walls reopen with the playable gap', () => {
    collect(5);
    const ellipse = ctx.ellipse, radii = [];
    ctx.ellipse = function(x, y, rx, ry, ...args) {
      radii.push(ry);
      return ellipse.call(this, x, y, rx, ry, ...args);
    };
    try {
      const before = hh;
      drawTube('sky', 0, hueNow());
      assert(radii.length && radii.every(r => Math.abs(r - before) < 1e-6), 'incorrect initial radius');
      radii.length = 0; update(.1); drawTube('sky', 0, hueNow());
      assert(hh > before && radii.length && radii.every(r => Math.abs(r - hh) < 1e-6), 'tube did not reopen with the rails');
    } finally { ctx.ellipse = ellipse; }
  });
  test('Every tube renders upright and sideways down to the crush limit', () => {
    const oldVertical = vertical;
    try {
      for (let st = 1; st <= WORLDS.length; st++) {
        collect(st); assert(TUBES[worldNow()], 'missing tube for ' + worldNow());
        for (const size of [HH0, 77, PS / 2 + 2]) {
          hh = size; cTop = CY - hh; cBot = CY + hh; player.y = cBot - PS;
          for (const upright of [true, false]) { vertical = upright; render(); }
        }
      }
      assert(!TUBES.pond, 'pond should remain open');
    } finally { vertical = oldVertical; }
  });
  test('Reduced motion freezes tube scenery and Nightmare roots', () => {
    const oldTime = t, oldBeat = beatPos, original = drawTube;
    const snapshots = [];
    try {
      settings.reducedMotion = true; collect(10);
      drawTube = (...args) => {
        const curve = ctx.bezierCurveTo, points = [];
        ctx.bezierCurveTo = (...p) => points.push(p);
        try { original(...args); } finally { ctx.bezierCurveTo = curve; }
        snapshots.push(JSON.stringify([args[1], points]));
      };
      render(); t += .4; beatPos += .75; render();
      assert(snapshots.length === 2 && snapshots[0] === snapshots[1], 'tube animation still running');
    } finally {
      drawTube = original; t = oldTime; beatPos = oldBeat; settings.reducedMotion = false;
    }
  });
  // Leave a frozen representative pickup for visual review.
  settings.reducedMotion = false; setPond(false); collect(); update(0.12); render();
  const report = document.createElement('section'); report.id = 'qa-report';
  report.style.cssText = 'position:fixed;right:12px;top:60px;z-index:99;max-width:620px;max-height:85vh;overflow:auto;background:#07111ff5;color:white;padding:18px;font:14px system-ui;border:2px solid ' + (errors.length ? '#f88' : '#8fc') + ';border-radius:12px';
  const heading = document.createElement('h1'); heading.textContent = errors.length ? errors.length + ' CHECKS FAILED' : results.length + ' CHECKS PASSED';
  report.append(heading);
  for (const text of results) { const p = document.createElement('p'); p.textContent = text; report.append(p); }
  document.body.append(report); document.title = heading.textContent + ' — Flipside QA';
}

const source = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
const marker = '// debug hook for automated testing';
if (!source.includes(marker)) throw new Error('Cannot locate game test insertion point');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'game.qa.js'), source.replace(marker, '(' + checks.toString() + ')();\n' + marker));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace('<head>', '<head><base href="' + pathToFileURL(root + path.sep).href + '">')
  .replace(/<script src="game\.js(?:\?[^\"]*)?"><\/script>/, '<script>window.requestAnimationFrame=()=>0;</script><script src="' + pathToFileURL(path.join(out, 'game.qa.js')).href + '"></script>');
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log(pathToFileURL(path.join(out, 'index.html')).href);
