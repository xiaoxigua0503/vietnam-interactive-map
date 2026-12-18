import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { PROVINCE_SHAPES } from '../province-shapes.js';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  args: ['--enable-unsafe-swiftshader'],
});
const shots = process.env.GALAXY_SCREENSHOTS,
  results = [];
if (shots) await mkdir(shots, { recursive: true });
try {
  for (const [width, height] of process.env.GALAXY_VIEWPORT === 'mobile'
    ? [[390, 844]]
    : process.env.GALAXY_VIEWPORT === 'presentation'
      ? [[1920, 1080]]
      : [[1440, 900]]) {
    const page = await browser.newPage({
        viewport: { width, height },
        reducedMotion: process.env.GALAXY_MOTION === 'reduce' ? 'reduce' : 'no-preference',
      }),
      errors = [],
      failures = [],
      youtube = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.url().startsWith('http://localhost') && r.status() >= 400) failures.push(r.url());
    });
    page.on('request', (r) => {
      if (/youtube|ytimg/.test(r.url())) youtube.push(r.url());
    });
    await page.goto(process.env.BASE_URL || 'http://localhost:4173');
    await page.locator('#loader.done').waitFor();
    assert.equal(await page.locator('.destination-star').count(), 34);
    assert.equal(await page.locator('[data-list-destination]').count(), 34);
    assert.equal((await page.evaluate(() => window.__dbg())).cachedLandmarks, 0, 'Lazy build');
    await page.evaluate(
      (names) => {
        window.testProvinceNames = names;
      },
      PROVINCE_SHAPES.map((p) => p.name),
    );
    await page.evaluate(() => {
      window.isolationFailures = [];
      function check() {
        const d = window.__dbg();
        if (
          d.terrainMeshes ||
          d.geographicLabels ||
          d.visibleLandmarks.length > 1 ||
          (['map', 'entering'].includes(d.view) &&
            d.visibleLandmarks.some((name) => name !== window.testProvinceNames[d.selected]))
        )
          window.isolationFailures.push(d);
        requestAnimationFrame(check);
      }
      requestAnimationFrame(check);
    });
    await page.waitForTimeout(300);
    if (shots) await page.screenshot({ path: `${shots}/galaxy-${width}.png` });
    // Native keyboard focus/name/preview, then a real star click.
    await page.locator('[data-destination-index="11"]').focus();
    assert.equal(await page.locator('#star-preview strong').innerText(), 'Hà Nội');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.destinationIndex), '12');
    await page.keyboard.press('ArrowLeft');
    await page.locator('[data-destination-index="11"]').click();
    assert.equal(
      (await page.evaluate(() => window.__dbg())).view,
      'entering',
      'Immediate feedback',
    );
    if (shots) {
      await page.waitForTimeout(750);
      await page.screenshot({ path: `${shots}/transition-${width}.png` });
    }
    await page.waitForFunction(() => window.__dbg().view === 'map' && !window.__dbg().transition);
    assert.deepEqual((await page.evaluate(() => window.__dbg())).visited, ['Hà Nội']);
    assert.deepEqual((await page.evaluate(() => window.__dbg())).unlocked, ['Hà Nội']);
    // All 34 real generated landmarks, in canonical order, selected through the accessible list.
    const names = process.env.GALAXY_PROVINCES?.split(',');
    for (const [i, p] of PROVINCE_SHAPES.entries()) {
      if (names && !names.includes(p.name)) continue;
      if ((await page.evaluate(() => window.__dbg())).selected !== i) {
        await page.locator('#destinations-launch').click();
        await page.locator(`[data-list-destination="${i}"]`).click();
        await page.waitForFunction(
          () => window.__dbg().view === 'map' && !window.__dbg().transition,
        );
      }
      const audit = await page.evaluate(() => window.__provinceSceneAudit()),
        r = audit.viewport;
      assert.equal(audit.provinceId, p.name);
      assert.ok(audit.landmarkScale > 0.99);
      for (const [x, y, z] of audit.projected)
        assert.ok(
          x >= r.left - 2 &&
            x <= r.right + 2 &&
            y >= r.top - 2 &&
            y <= r.bottom + 2 &&
            z > -1 &&
            z < 1,
          `${width} ${p.name} clipped ${x},${y} in ${JSON.stringify(r)}`,
        );
      const d = await page.evaluate(() => window.__dbg());
      assert.deepEqual(d.visibleLandmarks, [p.name]);
      assert.ok(d.cachedLandmarks <= 3, 'Bounded LRU');
      await page.waitForTimeout(120);
      if (process.env.GALAXY_MOTION !== 'reduce' && audit.animated.length)
        assert.notDeepEqual(
          (await page.evaluate(() => window.__provinceSceneAudit())).animated,
          audit.animated,
          `${p.name}: actual component animation advances`,
        );
      results.push({
        width,
        province: p.name,
        viewport: r,
        bounds: audit.bounds,
        animatedComponents: audit.animated.length,
        memory: d.memory,
      });
      if (shots && ['Hà Nội', 'Huế', 'Đà Nẵng', 'Quảng Ninh', 'Cần Thơ'].includes(p.name))
        await page.screenshot({ path: `${shots}/diorama-${width}-${i}.png` });
      console.log(
        `PASS ${width}px ${p.name}: landmark animation, stage bounds, isolated scene, bounded cache`,
      );
    }
    if (process.env.GALAXY_MOTION !== 'reduce') {
      const a = await page.evaluate(() => window.__dbg());
      await page.waitForTimeout(700);
      const b = await page.evaluate(() => window.__dbg());
      assert.notDeepEqual(a.position, b.position);
      assert.deepEqual(a.target, b.target);
      await page.mouse.move(width * 0.7, height * 0.3);
      await page.mouse.down();
      await page.mouse.move(width * 0.73, height * 0.31, { steps: 5 });
      await page.mouse.up();
      assert.equal((await page.evaluate(() => window.__dbg())).idle, false);
      await page.waitForTimeout(5400);
      assert.equal((await page.evaluate(() => window.__dbg())).idle, true);
    }
    for (const language of ['vi', 'zh']) {
      await page.locator(`[data-language="${language}"]`).click();
      for (const button of ['#explore-culture', '#discover-cuisine']) {
        await page.locator(button).click();
        await page.waitForFunction(() =>
          [...document.querySelectorAll('#story-dialog .image-slot')]
            .filter((e) => e.closest('[hidden]') === null)
            .every((e) => e.dataset.state === 'ready'),
        );
        await page.waitForTimeout(100);
        const d = await page.evaluate(() => window.__dbg());
        await page.waitForTimeout(150);
        assert.equal(
          (await page.evaluate(() => window.__dbg())).frame,
          d.frame,
          'Reading pauses world',
        );
        await page.locator('#story-close').click();
      }
    }
    await page.locator('#quiz-launch').click();
    assert.equal(await page.locator('.quiz-options').count(), 1);
    await page.locator('.quiz-option').first().click();
    assert.equal(await page.locator('.quiz-feedback').count(), 1);
    await page.keyboard.press('Escape');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(150);
    const still = await page.evaluate(() => window.__dbg());
    await page.waitForTimeout(250);
    assert.ok(
      (await page.evaluate(() => window.__dbg())).position.every(
        (v, i) => Math.abs(v - still.position[i]) < 1e-8,
      ),
    );
    const count = (await page.evaluate(() => window.__dbg())).visited.length;
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__dbg().view === 'globe');
    assert.equal((await page.evaluate(() => window.__dbg())).visited.length, count);
    if (shots) await page.screenshot({ path: `${shots}/galaxy-visited-${width}.png` });
    assert.deepEqual(await page.evaluate(() => window.isolationFailures), []);
    assert.deepEqual(errors, []);
    assert.deepEqual(failures, []);
    assert.deepEqual(youtube, []);
    await page.close();
  }
} finally {
  await browser.close();
  if (process.env.GALAXY_RESULTS)
    await writeFile(process.env.GALAXY_RESULTS, JSON.stringify(results, null, 2));
}
console.log(
  'PASS galaxy: native star/list navigation, canonical 34 destinations, animated original models, no geographic render, bounded cache, idle, bilingual media, quiz, progress, Escape and console/network checks.',
);
