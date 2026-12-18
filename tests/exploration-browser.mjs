// Optional browser checks: start node serve.mjs, then run with Playwright installed.
// PLAYWRIGHT_MODULE and CHROME_BIN may point to an existing authoring installation.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const shots = process.env.EXPLORATION_SCREENSHOTS;
if (shots) await mkdir(shots, { recursive: true });
const presets = { desktop: [1440, 900, false], mobile: [390, 844, true], short: [1024, 560, false] };
const selected = process.env.EXPLORATION_VIEWPORT ? [[process.env.EXPLORATION_VIEWPORT, presets[process.env.EXPLORATION_VIEWPORT]]] : Object.entries(presets);
for (const [name, [width, height, touch]] of selected) {
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}), args: ['--enable-unsafe-swiftshader'] });
  try {
    const errors = [];
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, reducedMotion: name === 'short' ? 'reduce' : 'no-preference' });
    page.on('pageerror', error => errors.push(error.message));
    const settled = async () => page.evaluate(async () => {
      const modal = document.querySelector('dialog[open]');
      if (modal) await Promise.all(modal.getAnimations().map(animation => animation.finished.catch(() => {})));
    });
    const shot = async label => { await settled(); if (shots) await page.screenshot({ path: `${shots}/${name}-${label}.png` }); };
    const paused = async () => {
      await page.waitForTimeout(150);
      const before = await page.evaluate(() => window.__dbg().frame);
      await page.waitForTimeout(400);
      assert.equal(await page.evaluate(() => window.__dbg().frame), before, 'World renders must pause behind reading panels');
    };
    const viewportSafe = async selector => {
      const bounds = await page.locator(selector).evaluate(el => {
        const r = el.getBoundingClientRect();
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, client: el.clientWidth, scroll: el.scrollWidth };
      });
      assert.ok(bounds.left >= -.5 && bounds.top >= -.5 && bounds.right <= width + .5 && bounds.bottom <= height + .5, `${selector} out of viewport: ${JSON.stringify(bounds)}`);
      assert.ok(bounds.scroll <= bounds.client + 1, `${selector} horizontal overflow`);
    };
    const noOverlap = async (first, second) => {
      const overlap = await page.evaluate(([a, b]) => {
        const x = document.querySelector(a).getBoundingClientRect(), y = document.querySelector(b).getBoundingClientRect();
        return Math.min(x.right, y.right) > Math.max(x.left, y.left) && Math.min(x.bottom, y.bottom) > Math.max(x.top, y.top);
      }, [first, second]);
      assert.equal(overlap, false, `${first} overlaps ${second}`);
    };
    await page.goto(process.env.BASE_URL || 'http://localhost:4173', { waitUntil: 'domcontentloaded' });
    await page.locator('#loader.done').waitFor({ state: 'attached' });
    for (const selector of ['.masthead', '.language-switch', '.audio-controls', '#wheel-panel', '.exploration-actions']) await viewportSafe(selector);
    await noOverlap('.masthead', '.language-switch');
    if (touch) { await noOverlap('.masthead', '.audio-controls'); await noOverlap('#wheel-panel', '.exploration-actions'); }
    assert.equal(await page.locator('#journey-progress').getAttribute('aria-valuenow'), '0');
    await shot('home');
    await page.locator('#quiz-launch').click();
    await paused();
    assert.ok(await page.locator('.quiz-start').isVisible());
    await viewportSafe('#quiz-dialog');
    await shot('quiz-empty');
    // The empty state uses the same roulette and completion path as S / the wheel.
    await page.locator('.quiz-start').click();
    await page.locator('#roulette-dialog[open]').waitFor();
    await page.locator('#roulette-result.is-visible').waitFor({ timeout: 20000 });
    const firstId = await page.evaluate(() => JSON.parse(sessionStorage.getItem('cham-viet-visited-province-ids'))[0]);
    assert.ok(firstId);
    assert.equal(await page.locator('#journey-progress').getAttribute('aria-valuenow'), '1');
    assert.equal(await page.locator('.wheel-segment.is-visited').count(), 1);
    await shot('roulette-result');
    await page.locator('#roulette-dialog').waitFor({ state: 'hidden', timeout: 20000 });
    await page.locator('#back-button').waitFor({ state: 'visible' });
    await noOverlap('#card', '.exploration-actions');
    await shot('map');
    const distance = await page.evaluate(() => window.__dbg().cameraDistance);
    assert.equal(await page.locator('#roulette-launch').count(),1);
    await page.keyboard.press('s');
    await page.locator('#roulette-result.is-visible').waitFor({ timeout: 20000 });
    assert.equal(await page.evaluate(() => window.__dbg().view), 'map');
    assert.ok(Math.abs(await page.evaluate(() => window.__dbg().cameraDistance) - distance) < .05, 'The camera must hold its distance during a map roulette spin');
    assert.equal(await page.locator('#journey-progress').getAttribute('aria-valuenow'), '2');
    const ids = await page.evaluate(() => JSON.parse(sessionStorage.getItem('cham-viet-visited-province-ids')));
    assert.equal(new Set(ids).size, 2, 'Roulette must exclude already selected provinces');
    await page.locator('#roulette-dialog').waitFor({ state: 'hidden', timeout: 20000 });
    await page.waitForTimeout(2500);
    assert.equal(await page.evaluate(() => window.__dbg().view), 'map', 'Continuation must stay in map view');
    const nextDistance = await page.evaluate(() => window.__dbg().cameraDistance);
    assert.ok(nextDistance > 0 && distance > 0);
    // Verify existing C/F shortcuts and the equivalent visible panel switch.
    await page.keyboard.press('c');
    await page.locator('#story-dialog[open]').waitFor();
    await paused();
    const province = await page.locator('#story-dialog').getAttribute('data-province-id');
    await page.locator('[data-story-kind="cuisine"]').click();
    assert.equal(await page.locator('#story-dialog').getAttribute('data-kind'), 'cuisine');
    assert.equal(await page.locator('#story-dialog').getAttribute('data-province-id'), province);
    assert.equal(await page.locator('[data-story-kind="cuisine"]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-story-language="zh"]').click();
    assert.equal(await page.locator('[data-story-kind="cuisine"] span').innerText(), '美食');
    await viewportSafe('#story-dialog');
    await viewportSafe('.story-dialog .modal-toolbar');
    assert.equal(await page.locator('iframe').count(), 0);
    await shot('cuisine-zh');
    await page.keyboard.press('c');
    assert.equal(await page.locator('#story-dialog').getAttribute('data-kind'), 'culture');
    await page.keyboard.press('f');
    assert.equal(await page.locator('#story-dialog').getAttribute('data-kind'), 'cuisine');
    await page.keyboard.press('Escape');
    await page.locator('#story-dialog').waitFor({ state: 'hidden' });
    const before = await page.evaluate(() => window.__dbg().frame);
    await page.waitForFunction(frame => window.__dbg().frame > frame, before);
    await page.locator('#quiz-launch').click();
    assert.equal(await page.locator('.quiz-option').count(), 4);
    const wrong=await page.evaluate(async()=>{
      const {PROVINCE_QUIZ}=await import('./data/province-quiz.js');
      const id=document.getElementById('quiz-content').dataset.questionId;
      const q=PROVINCE_QUIZ.find(q=>q.id===id);
      return Object.keys(q.options).find(letter=>letter!==q.correctAnswer);
    });
    await page.locator(`[data-answer="${wrong}"]`).click();
    assert.equal(await page.locator('.quiz-feedback').getAttribute('data-correct'), 'false');
    assert.equal(await page.locator('.quiz-option.is-correct').count(), 1);
    assert.equal(await page.locator('.quiz-option.is-wrong').count(), 1);
    assert.ok((await page.locator('.quiz-feedback').innerText()).includes('正确答案'));
    await shot('quiz-correction-zh');
    await page.locator('[data-quiz-nav="next"]').click();
    const right=await page.evaluate(async()=>{
      const {PROVINCE_QUIZ}=await import('./data/province-quiz.js');
      return PROVINCE_QUIZ.find(q=>q.id===document.getElementById('quiz-content').dataset.questionId).correctAnswer;
    });
    await page.locator(`[data-answer="${right}"]`).focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.quiz-feedback').getAttribute('data-correct'), 'true');
    assert.equal(await page.locator('.quiz-option:disabled').count(), 4);
    assert.equal(await page.locator('.quiz-feedback').evaluate(el => el === document.activeElement), true);
    await shot('quiz-success-zh');
    await page.keyboard.press('Escape');
    await page.locator('#quiz-dialog').waitFor({ state: 'hidden' });
    // Live reduced-motion changes freeze ambient rotation, not navigation controls.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('#back-button').click();
    await page.waitForFunction(() => window.__dbg().view === 'globe');
    const angle = await page.evaluate(() => window.__dbg().globeAngle);
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.__dbg().globeAngle), angle);
    const firstSegment = page.locator('[data-destination-index="0"]');
    await firstSegment.focus(); await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.destinationIndex), '1');
    await page.keyboard.press('Enter');
    await page.locator('#back-button').waitFor({ state: 'visible' });
    assert.equal(await page.evaluate(() => window.__dbg().selected), 1);
    const visitsBeforeSpin=await page.locator('.destination-star.is-visited').count();
    await page.keyboard.press('s');
    await page.locator('#roulette-dialog[open]').waitFor();
    await page.locator('#roulette-dialog').waitFor({ state: 'hidden', timeout: 15000 });
    assert.equal(await page.locator('.wheel-segment.is-visited').count(), visitsBeforeSpin+1);
    // Finale uses its original renderer/assembly/pulse; main scene stays paused.
    if (name === 'desktop') await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.locator('#finale-launch').click();
    await page.locator('.finale-stage:not(.finale-loading)').waitFor({ timeout: 60000 });
    await page.waitForFunction(() => document.querySelector('.finale-stage')?.dataset.scene === 'finale', undefined, { timeout: 40000 });
    await paused();
    assert.equal(await page.locator('.finale-stage canvas').count(), 1);
    assert.equal(await page.locator('.finale-render-error').count(), 0);
    await shot('finale');
    await page.locator('.finale-exit').click();
    await page.locator('.finale-stage').waitFor({ state: 'detached' });
    assert.equal(await page.locator('#finale-launch').evaluate(el => el === document.activeElement), true);
    const resumed = await page.evaluate(() => window.__dbg().frame);
    await page.waitForFunction(frame => window.__dbg().frame > frame, resumed);
    assert.deepEqual(errors, []);
    console.log(`PASS ${name} ${width}×${height}: layouts; keyboard/touch controls; empty-state route; two unique roulette results; map continuation; progress; C/F/S; Story/Cuisine switch; VI/ZH; both quiz outcomes; paused/resumed world; live reduced motion; finale completion and focus return.`);
  } finally { await browser.close(); }
}
