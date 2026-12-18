import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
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
    failures = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.url().startsWith('http://localhost') && r.status() >= 400) failures.push(r.url());
  });
  // Instrument native media elements; playback and decoding still run in Chromium.
  await page.addInitScript(() => {
    window.playedTracks = [];
    const nativePlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      if (!window.playedTracks.includes(this)) window.playedTracks.push(this);
      return nativePlay.apply(this, args);
    };
  });
  await page.goto(process.env.BASE_URL || 'http://localhost:4173');
  await page.locator('#loader.done').waitFor();
  const audio = await page.evaluate(async () => {
    const context = new AudioContext(),
      rows = [];
    for (const name of ['bgmusic.mp3', 'quizmusic.mp3', 'finale.mp3']) {
      const r = await fetch(new URL('./public/' + name, location.href));
      if (!r.ok) throw Error(name);
      const a = await context.decodeAudioData(await r.arrayBuffer());
      rows.push({ name, duration: a.duration, channels: a.numberOfChannels });
    }
    await context.close();
    return rows;
  });
  await page.mouse.click(1250, 150);
  await page.waitForFunction(() =>
    window.playedTracks.some(
      (a) => a.src.endsWith('/bgmusic.mp3') && !a.paused && a.currentTime > 0.25,
    ),
  );
  const samples = [];
  for (let cycle = 0; cycle < 4; cycle++) {
    for (const index of [11, 14, 25]) {
      await page.locator('#destinations-launch').click();
      await page.locator(`[data-list-destination="${index}"]`).click();
      await page.waitForFunction(() => window.__dbg().view === 'map' && !window.__dbg().transition);
    }
    const d = await page.evaluate(() => window.__dbg());
    assert.equal(d.cachedLandmarks, 3);
    assert.equal(await page.locator('#app canvas').count(), 1);
    samples.push({ cycle, memory: d.memory, calls: d.calls });
    if (cycle > 1)
      assert.deepEqual(
        samples[cycle].memory,
        samples[cycle - 1].memory,
        'GPU geometry/texture counts stabilize on repeat visits',
      );
  }
  const playback = () =>
    page.evaluate(() => {
      const audio = window.playedTracks.find((a) => a.src.endsWith('/bgmusic.mp3'));
      return { paused: audio.paused, time: audio.currentTime };
    });
  const continues = async (action, label) => {
    const before = await playback();
    await action();
    await page.waitForTimeout(300);
    const after = await playback();
    assert.equal(after.paused, false, `${label}: BGM keeps playing`);
    assert.ok(after.time > before.time, `${label}: same track advances without reset`);
  };
  await continues(() => page.locator('#explore-culture').click(), 'Open Culture');
  for (const language of ['vi', 'zh']) {
    await continues(() => page.locator(`[data-story-language="${language}"]`).click(), language);
    for (const kind of ['cuisine', 'culture']) {
      await continues(
        () => page.locator(`[data-story-kind="${kind}"]`).click(),
        `${language} ${kind}`,
      );
    }
  }
  await page.waitForFunction(
    () => document.querySelector('#culture-media .image-slot')?.dataset.state === 'ready',
  );
  await continues(() => page.locator('#culture-media .image-stage').first().click(), 'Full image');
  await page.locator('.image-viewer[open] img').evaluate((img) => img.decode());
  await continues(() => page.locator('.image-viewer[open] .story-close').click(), 'Close image');
  await continues(() => page.locator('#story-close').click(), 'Close Story');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await continues(() => page.locator('#roulette-launch').click(), 'Roulette');
  await continues(() => page.locator('#wheel-close').click(), 'Cancel roulette');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#quiz-launch').click();
  await page.waitForFunction(() =>
    window.playedTracks.some(
      (a) => a.src.endsWith('/quizmusic.mp3') && !a.paused && a.currentTime > 0.25,
    ),
  );
  await page.keyboard.press('Escape');
  await page.waitForFunction(
    () => window.playedTracks.find((a) => a.src.endsWith('/quizmusic.mp3')).paused,
  );
  await page.locator('#finale-launch').click();
  await page.waitForFunction(
    () =>
      window.playedTracks.some(
        (a) => a.src.endsWith('/finale.mp3') && !a.paused && a.currentTime > 0.25,
      ),
    undefined,
    { timeout: 60000 },
  );
  assert.ok(
    await page.evaluate(() =>
      window.playedTracks.filter((a) => !a.paused).every((a) => a.src.endsWith('/finale.mp3')),
    ),
    'Finale soundtrack never overlaps BGM/Quiz',
  );
  await page.locator('.finale-exit').click();
  await page.locator('.finale-stage').waitFor({ state: 'detached' });
  await page.waitForFunction(
    () => !window.playedTracks.find((a) => a.src.endsWith('/bgmusic.mp3')).paused,
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(failures, []);
  if (process.env.LIFECYCLE_RESULTS)
    await writeFile(
      process.env.LIFECYCLE_RESULTS,
      JSON.stringify({ audio, samples, base: page.url() }, null, 2),
    );
  await page.close();
  const touch = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  touch.on('pageerror', (e) => errors.push(e.message));
  await touch.goto(process.env.BASE_URL || 'http://localhost:4173');
  await touch.locator('#loader.done').waitFor();
  await touch.locator('[data-destination-index="11"]').tap();
  await touch.waitForFunction(() => window.__dbg().view === 'map');
  await touch.locator('#explore-culture').tap();
  await touch.locator('[data-story-language="zh"]').tap();
  await touch.waitForFunction(
    () => document.querySelector('#culture-media .image-slot')?.dataset.state === 'ready',
  );
  await touch.locator('#culture-media .image-stage').first().tap();
  await touch.locator('.image-viewer[open] img').evaluate((img) => img.decode());
  await touch.locator('.image-viewer[open] .story-close').tap();
  await touch.locator('#story-close').tap();
  await touch.locator('#back-button').tap();
  await touch.waitForFunction(() => window.__dbg().view === 'globe');
  assert.equal((await touch.evaluate(() => window.__dbg())).visited.length, 1);
  assert.deepEqual(errors, []);
  await touch.close();
  console.log('PASS native mobile taps: star, Culture 中文, full image and Back.');
  console.log(
    'PASS: twelve actual stage trips; one exploration canvas; stable GPU geometry/textures; native decoding/playback of all three MP3s; continuous BGM through Culture/Cuisine/languages/image viewer/roulette; Quiz/Finale audio without overlap; no page errors or local HTTP failures.',
  );
} finally {
  await browser.close();
}
