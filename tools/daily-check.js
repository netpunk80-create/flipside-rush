// Checks that the daily challenge gives every player the same course.
// Two bots with different orb habits (B passes up one orb per stage, so they reach each
// stage at different moments with different orb counts) play today's daily; their
// obstacle sequences are compared stage by stage.
// Only obstacles a bot actually passes count: the warp clears obstacles planned ahead, and
// how many were planned by then depends on when the stage ended (orbs count toward it).
//
//   node tools/daily-check.js [--secs 150]
const { args, prepare, startRun, installBot, chromium } = require('./lib');
const o = args({ secs: 150 });

async function run(bot, url) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  await page.goto(url); await page.waitForTimeout(300);
  await startRun(page, { daily: true });
  await page.evaluate(() => {
    window.__seen = {}; window.__order = []; window.__orbsAt = {};
    setInterval(() => { for (const [seed, st, type, floor, passed] of window.__fs().seeds) { const k = seed + type; if (passed && !window.__seen[k]) { window.__seen[k] = 1; if (!(st in window.__orbsAt)) window.__orbsAt[st] = window.__fs().orbsGot; window.__order.push([st, `${seed}${type[0]}${floor}`]); } } }, 30);
  });
  await installBot(page, bot);
  for (let i = 0; i < o.secs; i++) { await page.waitForTimeout(1000); if (await page.evaluate(() => window.__fs().state === 'dead')) break; }
  const out = await page.evaluate(() => ({ order: window.__order, orbsAt: window.__orbsAt, score: window.__fs().score }));
  await browser.close(); return out;
}

(async () => {
  const url = prepare('index.html', { seeds: true });
  const [a, b] = await Promise.all([run({ chase: 1 }, url), run({ chase: 1, skip: 1 }, url)]);
  console.log(`bot A scored ${a.score}, bot B scored ${b.score}`);
  const byStage = r => r.order.reduce((m, [st, k]) => ((m[st] = m[st] || []).push(k), m), {});
  const A = byStage(a), B = byStage(b); let bad = 0;
  for (const st of Object.keys(A)) {
    if (!B[st]) { console.log(`stage ${st}: only one bot reached it`); continue; }
    const n = Math.min(A[st].length, B[st].length); let same = 0;
    for (let i = 0; i < n; i++) if (A[st][i] === B[st][i]) same++;
    if (same < n) bad++;
    console.log(`stage ${st}: ${same} of ${n} obstacles identical`);
  }
  // Orbs held when each stage began. If they never differ, this run could not catch a course
  // that depends on orb pickups.
  const st2 = Object.keys(A).filter(st => st > 1 && B[st] && st in a.orbsAt && st in b.orbsAt);
  console.log('orbs at stage start: ' + st2.map(st => `stage ${st} A ${a.orbsAt[st]} B ${b.orbsAt[st]}`).join(', '));
  if (!st2.some(st => a.orbsAt[st] !== b.orbsAt[st])) console.log('Warning: both bots reached every stage with the same orbs, so this run proves little.');
  console.log(bad ? 'Courses differ.' : 'Courses match.');
  process.exit(bad ? 1 : 0);
})();
