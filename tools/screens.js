// Screenshots each page on several phones (both orientations) and desktop,
// on the title screen and a couple of seconds into a run. Saved to tools/out/.
//
//   node tools/screens.js
const { ROOT, path, fs, chromium, devices } = require('./lib');
const OUT = path.join(__dirname, 'out');
const TARGETS = [
  ['pixel7-upright', devices['Pixel 7']], ['pixel7-sideways', devices['Pixel 7 landscape']],
  ['iphoneSE-upright', devices['iPhone SE']], ['iphoneSE-sideways', devices['iPhone SE landscape']],
  ['desktop', { viewport: { width: 1280, height: 800 } }],
];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(), errors = [];
  for (const page of ['index.html', 'world-preview.html', 'music-preview.html']) for (const [name, dev] of TARGETS) {
    const ctx = await browser.newContext({ ...dev }), p = await ctx.newPage();
    p.on('pageerror', e => errors.push(`${page} ${name}: ${e.message}`));
    await p.goto('file://' + path.join(ROOT, page)); await p.waitForTimeout(500);
    const base = path.join(OUT, `${page.replace('.html', '')}-${name}`);
    await p.screenshot({ path: base + '-start.png' });
    if (page === 'index.html') { await p.mouse.click(150, 150); await p.waitForTimeout(300); if (await p.isVisible('#tutorial-skip')) await p.click('#tutorial-skip'); }
    else await p.click('#world-picker [data-world="3"]');
    await p.waitForTimeout(2000); await p.screenshot({ path: base + '-play.png' });
    await ctx.close();
  }
  await browser.close();
  console.log(`Saved to ${OUT}`); if (errors.length) { console.log('Errors:\n' + errors.join('\n')); process.exit(1); }
})();
