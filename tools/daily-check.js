// Checks that the daily challenge gives every player the same course.
// Two bots with different orb habits (so they reach each stage at different
// moments) play today's daily; their obstacle sequences are compared stage by stage.
//
//   node tools/daily-check.js [--secs 150]
const { args, prepare, startRun, installBot, chromium } = require('./lib');
const o = args({ secs: 150 });

async function run(chase, url) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  await page.goto(url); await page.waitForTimeout(300);
  await startRun(page, { daily: true });
  await page.evaluate(() => {
    window.__seen = {}; window.__order = [];
    setInterval(() => { for (const [seed, st, type, floor] of window.__fs().seeds) { const k = seed + type; if (!window.__seen[k]) { window.__seen[k] = 1; window.__order.push([st, `${seed}${type[0]}${floor}`]); } } }, 30);
  });
  await installBot(page, { chase });
  for (let i = 0; i < o.secs; i++) { await page.waitForTimeout(1000); if (await page.evaluate(() => window.__fs().state === 'dead')) break; }
  const out = await page.evaluate(() => ({ order: window.__order, score: window.__fs().score }));
  await browser.close(); return out;
}

(async () => {
  const url = prepare('index.html', { seeds: true });
  const [a, b] = await Promise.all([run(1, url), run(0.5, url)]);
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
  console.log(bad ? 'Courses differ.' : 'Courses match.');
  process.exit(bad ? 1 : 0);
})();
