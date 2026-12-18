import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    }),
    errors = [],
    localFailures = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.url().startsWith('http://localhost:') && r.status() >= 400) localFailures.push(r.url());
  });
  await page.goto(process.env.BASE_URL || 'http://localhost:4173');
  await page.locator('#loader.done').waitFor();
  await page.locator('[data-destination-index="11"]').click();
  await page.waitForFunction(() => window.__dbg().view === 'map');
  assert.deepEqual((await page.evaluate(() => window.__dbg())).visited, ['Hà Nội']);
  for (let i = 1; i <= 3; i++) {
    if (i === 1) await page.locator('#roulette-launch').click();
    else await page.keyboard.press('s');
    await page.waitForFunction(
      (count) =>
        JSON.parse(sessionStorage.getItem('cham-viet-visited-province-ids') || '[]').length ===
        count,
      i + 1,
    );
    await page.locator('#roulette-dialog').waitFor({ state: 'hidden' });
    await page.waitForFunction(() => {
      const d = window.__dbg();
      return d.view === 'map' && !d.transition;
    });
    const d = await page.evaluate(() => window.__dbg());
    assert.equal(d.visibleLandmarks.length, 1);
    assert.equal(d.terrainMeshes, 0);
    assert.ok(d.cachedLandmarks <= 3);
    assert.equal(new Set(d.visited).size, i + 1);
    assert.deepEqual(d.unlocked, d.visited);
    assert.equal(
      await page.locator('#journey-progress').getAttribute('aria-valuenow'),
      String(i + 1),
    );
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForTimeout(800);
  const before = await page.evaluate(() => window.__dbg());
  await page.waitForTimeout(1000);
  const after = await page.evaluate(() => window.__dbg());
  assert.notDeepEqual(after.position, before.position);
  assert.deepEqual(after.target, before.target);
  await page.mouse.move(900, 260);
  await page.mouse.wheel(0, 50);
  assert.equal((await page.evaluate(() => window.__dbg())).idle, false);
  for (const selector of ['#explore-culture', '#quiz-launch', '#destinations-launch']) {
    await page.locator(selector).click();
    await page.waitForTimeout(200);
    const d = await page.evaluate(() => window.__dbg());
    await page.waitForTimeout(300);
    assert.equal((await page.evaluate(() => window.__dbg())).frame, d.frame);
    await page.keyboard.press('Escape');
  }
  await page.locator('#back-button').click();
  await page.waitForFunction(() => window.__dbg().view === 'globe');
  assert.equal((await page.evaluate(() => window.__dbg())).selected, -1);
  // Journey and quiz remain the same after a reload; all newly visited stars have rings.
  await page.reload();
  await page.locator('#loader.done').waitFor();
  assert.equal(await page.locator('.destination-star.is-visited').count(), 4);
  assert.equal((await page.evaluate(() => window.__dbg())).unlocked.length, 4);
  // Rehydrate the legitimate persisted full-journey state, then exercise the native reset.
  await page.evaluate(async () => {
    const { PROVINCE_SHAPES } = await import('./province-shapes.js');
    sessionStorage.setItem(
      'cham-viet-visited-province-ids',
      JSON.stringify(PROVINCE_SHAPES.map((p) => p.name)),
    );
  });
  await page.reload();
  await page.locator('#loader.done').waitFor();
  await page.locator('#roulette-launch').click();
  await page.locator('#roulette-dialog[open]').waitFor();
  assert.equal(await page.locator('#roulette-reset').isVisible(), true);
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#roulette-reset').click();
  assert.equal((await page.evaluate(() => window.__dbg())).visited.length, 0);
  assert.equal((await page.evaluate(() => window.__dbg())).unlocked.length, 0);
  assert.equal(await page.locator('.destination-star.is-visited').count(), 0);
  assert.equal(await page.locator('#spin-button').isEnabled(), true);
  await page.locator('#wheel-close').click();
  await page.locator('#quiz-launch').click();
  assert.equal(await page.locator('.quiz-start').isVisible(), true);
  await page.keyboard.press('Escape');
  assert.deepEqual(errors, []);
  assert.deepEqual(localFailures, []);
  console.log(
    'PASS: native star click; three roulette results excluding visited destinations; shared persisted journey/quiz unlocks; bounded cache; idle, wheel and modal pauses; Back, reload and native full-journey reset; no page errors/local HTTP failures.',
  );
} finally {
  await browser.close();
}
