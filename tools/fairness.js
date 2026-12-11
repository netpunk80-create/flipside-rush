// Bots play real runs and report how each one ended.
// A crush is normal. A collision means a bot met something it could not avoid,
// which may be an unfair layout: the last second of play is printed for it.
//
//   node tools/fairness.js [--runs 4] [--secs 150] [--start 0] [--chase 1] [--page index.html]
//
// --start  begin at this score (and its stage), e.g. 240 for stage 3-2
// --chase  chance the bot goes for orbs on the far surface: 1 = always, 0 = never
// --page   which page to play, e.g. world-preview.html#pond for the Lily Pond preview
// Exits with code 1 if any run ended in a collision.
const { args, prepare, startRun, installBot, chromium } = require('./lib');
const o = args({ runs: 4, secs: 150, start: 0, chase: 1, page: 'index.html' });

async function run(id, url) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(url); await page.waitForTimeout(300);
  await startRun(page); await installBot(page, { chase: o.chase });
  let s;
  for (let i = 0; i < o.secs * 4; i++) {
    await page.waitForTimeout(250);
    s = await page.evaluate(() => { const f = window.__fs(); return { state: f.state, score: f.score, stage: f.stage, world: f.world, crushed: f.crushed }; });
    if (s.state === 'dead') break;
  }
  const trace = s.state === 'dead' && !s.crushed ? await page.evaluate(() => window.__trace.slice(-10)) : null;
  await browser.close();
  return { id, ...s, trace, errors };
}

(async () => {
  const url = prepare(o.page, { score: o.start });
  console.log(`${o.runs} runs, ${o.secs}s each, starting at ${o.start} points, chase ${o.chase}`);
  const results = await Promise.all(Array.from({ length: o.runs }, (_, i) => run(i + 1, url)));
  let collisions = 0;
  for (const r of results) {
    const end = r.state !== 'dead' ? 'survived' : r.crushed ? 'crushed' : 'COLLISION';
    if (end === 'COLLISION') collisions++;
    console.log(`run ${r.id}: ${end} at ${r.score} points, stage ${r.stage} (${r.world})${r.errors.length ? '  errors: ' + r.errors.join('; ') : ''}`);
    if (r.trace) for (const t of r.trace) console.log('    ', JSON.stringify(t));
  }
  console.log(collisions ? `${collisions} collision(s): check the traces above.` : 'No collisions.');
  process.exit(collisions ? 1 : 0);
})();
