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
  test('Deep Sea shows the family, wreck and ray without changing the run', () => {
    const oldTime=t, oldVertical=vertical, oldLite=liteFX;
    const whale=seaWhale, wreck=seaWreck, ray=seaRay, seen=[];
    try {
      settings.reducedMotion=false; collect(3);
      seaWhale=(...args)=>{seen.push(args[4]?'calf':'whale');whale(...args);};
      seaWreck=(...args)=>{seen.push('wreck');wreck(...args);};
      seaRay=(...args)=>{seen.push('ray');ray(...args);};
      const run=()=>JSON.stringify([genSeed,beatPos,score,progress,hh,push,player,obs,orbs,currents]);
      const before=run();
      for(const upright of [false,true]) {
        vertical=upright; liteFX=upright;
        for(const age of [2,12,18]){
          t=stageT0+age;
          seaPanorama(age*400);
          seaGlass(age*400,'#59deff',0);
        }
      }
      for(const name of ['calf','whale','wreck','ray']) assert(seen.includes(name),'missing '+name);
      assert(before===run(),'scenery altered the run');
    } finally {
      t=oldTime; vertical=oldVertical; liteFX=oldLite;
      seaWhale=whale; seaWreck=wreck; seaRay=ray;
    }
  });
  test('Deep Sea glass follows orb recovery without moving the ocean', () => {
    collect(3);
    const ellipse=ctx.ellipse, radii=[];
    ctx.ellipse=function(x,y,rx,ry,...args){
      if(ry>100) radii.push(ry);
      return ellipse.call(this,x,y,rx,ry,...args);
    };
    try {
      const before=hh; update(.1);
      seaGlass(0,'#59deff',0);
      assert(hh>before && radii.length && radii.every(r=>Math.abs(r-hh)<1e-6),'glass radius is out of sync');
      const calls=[], original=seaWhale;
      try {
        seaWhale=(...args)=>calls.push(args);
        seaPanorama(0); hh=80; cTop=CY-hh; cBot=CY+hh; seaPanorama(0);
        assert(calls.length===4 && JSON.stringify(calls.slice(0,2))===JSON.stringify(calls.slice(2)),'whales moved with the gap');
      } finally { seaWhale=original; }
    } finally { ctx.ellipse=ellipse; }
  });
  test('Reduced motion holds the Deep Sea panorama still', () => {
    const oldTime=t, original=seaWhale, snapshots=[];
    try {
      settings.reducedMotion=true; collect(3);
      seaWhale=(...args)=>snapshots.push(args);
      render(); t+=15; render();
      assert(snapshots.length===4 && JSON.stringify(snapshots.slice(0,2))===JSON.stringify(snapshots.slice(2)),'whales moved');
    } finally { seaWhale=original; settings.reducedMotion=false; t=oldTime; }
  });
  test('Deep Sea renders both layouts down to the crush limit', () => {
    const wasVertical=vertical, oldTime=t;
    try {
      collect(3);
      for(const upright of [false,true]) {
        vertical=upright;
        for(const size of [HH0,77,PS/2+2]) {
          hh=size; cTop=CY-hh; cBot=CY+hh; player.y=cBot-PS;
          t=stageT0+12; render();
        }
      }
    } finally { vertical=wasVertical; t=oldTime; }
  });
  test('Deep Sea currents keep both directions visible', () => {
    collect(3);
    const saved=currents, oldVertical=vertical, text=ctx.fillText, labels=[];
    try {
      currents=[{b:beatPos,wb:1,dir:-1},{b:beatPos+1,wb:1,dir:1}];
      ctx.fillText=(s)=>labels.push(s);
      vertical=false; drawCurrents(); vertical=true; drawCurrents();
      for (const s of ['RISING CURRENT','FALLING CURRENT','CURRENT ←','CURRENT →'])
        assert(labels.includes(s),'missing label '+s);
    } finally { ctx.fillText=text; vertical=oldVertical; currents=saved; }
  });
  test('Deep Sea practice retries on the same stage with a fresh dive', () => {
    const oldPractice=practiceWorld;
    try {
      startPractice(3); t+=11;
      state='dead'; deadT=1; cv.focus(); key('Space');
      assert(state==='play' && worldNow()==='sea' && stageT0===t && hh===HH0,'retry failed');
    } finally { practiceWorld=oldPractice; }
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
