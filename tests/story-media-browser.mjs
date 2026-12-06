// Run with the static server active. Playwright is an optional authoring dependency.
// PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs CHROME_BIN=/path/to/chrome node tests/story-media-browser.mjs
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}), args: ['--enable-unsafe-swiftshader'] });
const screenshots = process.env.MEDIA_SCREENSHOTS;
if (screenshots) await mkdir(screenshots, { recursive: true });
const errors = [], requests = [];
try {
  for (const width of [1440, 390]) {
    requests.length = 0;
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 1000 }, reducedMotion: 'reduce', hasTouch: width === 390 });
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => { if (/youtube|youtu\.be|ytimg|googlevideo/.test(request.url())) requests.push(request.url()); });
    page.on('response', response => { if (response.url().includes('youtube-nocookie.com/embed/')) console.log('YouTube embed HTTP status:', response.status()); });
    page.on('requestfailed', request => { if (request.url().includes('youtube-nocookie.com/embed/')) console.log('YouTube embed network result:', request.failure()?.errorText); });
    await page.goto(process.env.BASE_URL || 'http://localhost:4173', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#loader.done', { state: 'attached' });
    for (const province of ['Bắc Ninh', 'Đắk Lắk']) {
      await page.locator('.language-switch [data-language="vi"]').click();
      const index = await page.evaluate(async name => (await import('./province-shapes.js')).PROVINCE_SHAPES.findIndex(p => p.name === name), province);
      await page.locator(`[data-province-index="${index}"]`).dispatchEvent('click');
      await page.waitForFunction(name => document.getElementById('card-name').textContent === name, province);
      // Finish the existing map transition before using the keyboard shortcuts.
      await page.locator('#back-button').waitFor({ state: 'visible' });
      for (const kind of ['culture', 'cuisine']) {
        await page.locator(kind === 'culture' ? '#explore-culture' : '#discover-cuisine').click();
        for (const language of ['vi', 'zh']) {
          await page.locator(`[data-story-language="${language}"]`).click();
          const pane = page.locator(kind === 'culture' ? '#culture-pane' : '#cuisine-pane');
          await pane.locator('.image-slot[data-state="ready"]').waitFor();
          assert.equal(await pane.locator('.image-slot').count(), 1);
          assert.equal(await pane.locator('.video-slot .media-video-activate:disabled').count(), 1);
          assert.equal(await page.locator('iframe').count(), 0);
          assert.ok((await pane.locator('.image-slot .media-slot-label').innerText()).startsWith(province));
          assert.ok((await pane.locator('.media-field').first().innerText()).includes(`${kind}Image`));
          const thumbnailURL = await page.locator(`${kind === 'culture' ? '#explore-culture' : '#discover-cuisine'} img`).getAttribute('src');
          assert.equal(await pane.locator('.image-slot img').getAttribute('src'), thumbnailURL);
          const dimensions = await page.evaluate(() => {
            const scroll = document.querySelector('.story-scroll');
            const dialog = document.getElementById('story-dialog').getBoundingClientRect();
            return { client: scroll.clientWidth, scroll: scroll.scrollWidth, left: dialog.left, right: dialog.right, viewport: innerWidth };
          });
          assert.ok(dimensions.scroll <= dimensions.client + 1, `horizontal overflow: ${JSON.stringify(dimensions)}`);
          assert.ok(dimensions.left >= 0 && dimensions.right <= dimensions.viewport);
          await page.locator('.story-scroll').evaluate(el => el.scrollTop = 0);
          if (screenshots) await page.screenshot({ path: `${screenshots}/${width}-${index}-${kind}-${language}-cover.png` });
          await pane.locator('.video-slot').scrollIntoViewIfNeeded();
          const ratio = await pane.locator('.video-stage').evaluate(el => el.clientWidth / el.clientHeight);
          assert.ok(Math.abs(ratio - 16/9) < .02);
          if (screenshots) await page.screenshot({ path: `${screenshots}/${width}-${index}-${kind}-${language}-video.png` });
          // Toolbar remains available even at the bottom of long content.
          assert.ok(await page.locator('#story-close').isVisible());
          console.log(`Layout OK: ${width}px / ${province} / ${kind} / ${language}`);
        }
        await page.locator('#story-close').click();
      }
      await page.locator('#back-button').click();
      await page.waitForFunction(() => document.body.classList.contains('view-globe'));
    }
    assert.equal(requests.length, 0, 'Empty video slots must not contact YouTube');
    // All fault-injection changes below are in memory; reload restores the saved inventory.
    const index = await page.evaluate(async () => (await import('./province-shapes.js')).PROVINCE_SHAPES.findIndex(p => p.name === 'Đắk Lắk'));
    await page.locator(`[data-province-index="${index}"]`).dispatchEvent('click');
    await page.locator('#back-button').waitFor({ state: 'visible' });
    await page.evaluate(async () => {
      const item = (await import('./province-stories.js')).PROVINCE_STORIES['Đắk Lắk'].cuisine;
      item.video.url = 'https://youtube.com.evil.example/watch?v=M7lc1UVf-VE';
      item.image.url = './public/images/does-not-exist.png';
    });
    await page.locator('#discover-cuisine').click();
    await page.locator('#cuisine-pane .image-slot[data-state="failed"]').waitFor();
    assert.equal(await page.locator('#cuisine-pane .media-video-activate:disabled').count(), 1);
    assert.equal(await page.locator('iframe').count(), 0);
    assert.ok(await page.locator('#cuisine-pane .media-image-status').isVisible());
    if (screenshots) await page.screenshot({ path: `${screenshots}/${width}-failed-image.png` });
    await page.locator('#story-close').click();
    await page.evaluate(async () => {
      const item = (await import('./province-stories.js')).PROVINCE_STORIES['Đắk Lắk'].cuisine;
      item.video.url = 'https://youtu.be/M7lc1UVf-VE?autoplay=1';
      item.video.title = { vi: 'Video thử nghiệm', zh: '测试视频' };
      item.image.url = './public/images/media-preview.png';
      item.image.temporary = false;
      item.image.attribution = 'Test credit';
      item.additionalMedia = [
        { ...item.image, type: 'image', section: 'story', temporary: true, slotLabel: 'Đắk Lắk / Cuisine / Gallery 01' },
        { ...item.video, type: 'video', section: 'preparation', url: '', slotLabel: 'Đắk Lắk / Cuisine / Video 02' },
      ];
    });
    await page.locator('#discover-cuisine').click();
    await page.locator('#cuisine-pane .image-slot[data-state="ready"]').first().waitFor();
    assert.equal(await page.locator('#food-hero .media-slot-label').count(), 0);
    assert.equal(await page.locator('#food-hero .media-preview-notice').count(), 0);
    assert.equal(await page.locator('#food-hero .media-caption').innerText(), 'Test credit');
    assert.equal(await page.locator('#cuisine-story + .section-media .image-slot').count(), 1);
    assert.equal(await page.locator('#cuisine-preparation + .section-media .video-slot').count(), 1);
    assert.equal(await page.locator('iframe').count(), 0);
    const before = requests.length;
    await page.locator('#cuisine-media .media-video-activate').click();
    const frame = page.locator('#cuisine-media iframe');
    await frame.waitFor({ state: 'attached' });
    assert.equal(await frame.getAttribute('src'), 'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?autoplay=0&rel=0');
    assert.ok(await frame.getAttribute('title'));
    assert.notEqual(await frame.getAttribute('allowfullscreen'), null);
    await page.waitForTimeout(3000);
    assert.ok(requests.length > before, 'Activation must request the safe player');
    console.log(`Embed request (${width}px):`, requests.slice(before, before + 2));
    if (screenshots) await page.screenshot({ path: `${screenshots}/${width}-active-video.png` });
    await page.locator('#cuisine-media .media-tools button').click();
    assert.equal(await page.locator('iframe').count(), 0);
    assert.equal(await page.locator('#cuisine-media .video-slot').getAttribute('data-state'), 'failed');
    await page.locator('#story-close').click();
    await page.reload({ waitUntil: 'domcontentloaded' });
    const savedURL = await page.evaluate(async () => (await import('./province-stories.js')).PROVINCE_STORIES['Đắk Lắk'].cuisine.video.url);
    assert.equal(savedURL, '');
    await page.close();
    console.log(`PASS ${width}px: both provinces, entries and languages; thumbnail consistency; ratios; scrolling; no overflow or early video requests; invalid URL; broken image; real-image labels removed; additional section media; explicit safe embed; failure fallback; reload removes test data.`);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
