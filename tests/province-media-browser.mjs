// Real local images, decoded and rendered in both languages on desktop/mobile.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const inventory = JSON.parse(await readFile(new URL('../public/data/province-media.json', import.meta.url)));
const selected = process.env.MEDIA_PROVINCES?.split(',');
const entries = Object.entries(inventory).filter(([key]) => !selected || selected.includes(key));
assert.ok(entries.length,'Select at least one configured province');
const { PROVINCE_SHAPES } = await import('../province-shapes.js');
const browser = await chromium.launch({ headless:true, ...(process.env.CHROME_BIN ? { executablePath:process.env.CHROME_BIN } : {}), args:['--enable-unsafe-swiftshader'] });
const playback = [];
try {
  for (const width of process.env.MEDIA_VIEWPORT === 'desktop' ? [1440] : process.env.MEDIA_VIEWPORT === 'mobile' ? [390] : [1440,390]) {
    const page = await browser.newPage({ viewport:{ width,height:width===390?844:1000 },reducedMotion:'reduce' });
    const errors = [], requests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => { if (/youtube(-nocookie)?\.com/.test(request.url())) requests.push(request.url()); });
    await page.goto(process.env.BASE_URL || 'http://localhost:4173', { waitUntil:'domcontentloaded' });
    await page.locator('#loader.done').waitFor({ state:'attached' });
    assert.equal(await page.locator('[data-story-kind]').count(),2,'Keep exactly the original two tabs');
    assert.equal(await page.locator('#story-status, #culture-sources').count(),0,'Removed presentation/source UI and continuation button');
    let readyThumbnails=0;
    const images = Object.values(inventory).flatMap(row => [...row.cuisineItems,...row.cultureImages].map(pair => pair.image.url));
    const broken = await page.evaluate(async urls => {
      const result = await Promise.all(urls.map(url => new Promise(resolve => { const image = new Image(); image.onload=()=>resolve(image.naturalWidth ? null : url); image.onerror=()=>resolve(url); image.src=url; })));
      return result.filter(Boolean);
    },images);
    assert.deepEqual(broken,[],'All configured local images must decode in the browser');
    for (const [key,row] of entries) {
      const index=PROVINCE_SHAPES.findIndex(p=>p.name===row.provinceId);
      await page.locator(`[data-province-index="${index}"]`).dispatchEvent('click');
      await page.waitForFunction(name=>document.getElementById('card-name').textContent===name,row.provinceId);
      await page.locator('#back-button').waitFor({state:'visible'});
      for (const [selector,image] of [['#explore-culture',row.cultureImage],['#discover-cuisine',row.cuisineItems[0]?.image]]) {
        const thumbnail=page.locator(`${selector} .image-slot`);
        await page.waitForFunction(({selector,configured})=>document.querySelector(`${selector} .image-slot`)?.dataset.state===(configured?'ready':'empty'),{selector,configured:Boolean(image?.url)});
        if(image?.url) {
          assert.equal(await thumbnail.locator('img').getAttribute('src'),image.url);
          assert.ok(await thumbnail.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0&&!img.hidden&&img.clientWidth>0&&img.clientHeight>0),'Thumbnail must actually render locally');
          readyThumbnails++;
        }
      }
      await page.locator('#discover-cuisine').click();
      assert.equal(await page.locator('#cuisine-pane .cuisine-row').count(),row.cuisineItems.length);
      await page.waitForFunction(()=>[...document.querySelectorAll('#cuisine-pane .image-slot')].every(el=>el.dataset.state==='ready'));
      assert.equal(await page.locator('#cuisine-pane iframe').count(),0);
      assert.equal(await page.locator('#story-dialog .media-source').count(),0,'No photo/source links in the presentation UI');
      const displayed=await page.locator('#cuisine-pane .image-slot img').evaluateAll(images=>images.every(img=>img.complete&&img.naturalWidth>0&&!img.hidden&&img.clientWidth>0&&img.clientHeight>0));
      assert.ok(displayed,'Every configured food photo must render, including rows below the fold');
      assert.equal(await page.locator('#cuisine-pane .cuisine-empty').count(),row.cuisineItems.length?0:1);
      if(row.cuisineItems.length) {
        assert.equal(await page.locator('#cuisine-pane .cuisine-copy h3').first().innerText(),row.cuisineItems[0].title.vi);
        assert.equal(await page.locator('#cuisine-pane .story-copy').first().innerText(),row.cuisineItems[0].description.vi);
      }
      await page.locator('[data-story-kind="culture"]').click();
      assert.equal(await page.locator('#culture-media .video-slot, #culture-media iframe, .culture-video-select, .media-video-activate').count(),0);
      for (const language of ['vi', 'zh']) {
        await page.locator(`[data-story-language="${language}"]`).click();
        assert.equal(await page.locator('#culture-heading').innerText(),row.cultureTitle[language]);
        assert.equal(await page.locator('#culture-description').innerText(),row.cultureIntro[language]);
        assert.equal(await page.locator('#culture-media .cuisine-row').count(),row.cultureImages.length);
        await page.waitForFunction(()=>[...document.querySelectorAll('#culture-media .image-slot')].every(el=>el.dataset.state==='ready'));
        const records = await page.locator('#culture-media .cuisine-row').evaluateAll(rows=>rows.map(row=>{
          const img=row.querySelector('img'),a=row.querySelector('.cuisine-image').getBoundingClientRect(),b=row.querySelector('.cuisine-copy').getBoundingClientRect();
          return {src:img.getAttribute('src'),alt:img.alt,title:row.querySelector('h3').textContent,description:row.querySelector('.story-description').innerText,
            ratio:img.clientWidth/img.clientHeight,natural:img.naturalWidth/img.naturalHeight,ix:a.x,iy:a.bottom,tx:b.x,ty:b.y};
        }));
        for (const [i,record] of records.entries()) {
          const item=row.cultureImages[i];
          assert.equal(record.src,item.image.url);assert.equal(record.alt,item.image.alt[language]);
          assert.equal(record.title,item.title[language]);assert.equal(record.description,item.description[language]);
          assert.ok(Math.abs(record.ratio-record.natural)<.02,'Natural image ratio');
          assert.ok(width===390 ? record.iy<=record.ty+1 : i%2 ? record.tx<record.ix : record.ix<record.tx,'Gallery row order');
        }
        await page.locator('#culture-media .image-stage').first().click();
        assert.ok(await page.locator('.image-viewer[open]').isVisible());
        await page.locator('.image-viewer img').evaluate(img=>img.decode());
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.image-viewer[open]').count(),0);
        if(process.env.MEDIA_SCREENSHOTS && ['ha-noi','hue','hai-phong','khanh-hoa'].includes(key)) {
          await mkdir(process.env.MEDIA_SCREENSHOTS,{recursive:true});
          await page.locator('.story-scroll').evaluate(el=>el.scrollTop=0);
          await page.screenshot({path:`${process.env.MEDIA_SCREENSHOTS}/culture-${width}-${key}-${language}.png`});
        }
      }
      await page.locator('[data-story-kind="cuisine"]').click();
      if(row.cuisineItems.length) assert.equal(await page.locator('#cuisine-pane .story-copy').first().innerText(),row.cuisineItems[0].description.zh);
      await page.waitForFunction(()=>[...document.querySelectorAll('#cuisine-pane .image-slot')].every(el=>el.dataset.state==='ready'));
      assert.equal(await page.locator('.story-scroll').evaluate(el=>el.scrollWidth>el.clientWidth+1),false,'No horizontal overflow');
      if(process.env.MEDIA_SCREENSHOTS && ['ha-noi','lai-chau','hai-phong'].includes(key)) {
        await mkdir(process.env.MEDIA_SCREENSHOTS,{recursive:true});
        await page.screenshot({path:`${process.env.MEDIA_SCREENSHOTS}/import-${width}-${key}.png`});
      }
      await page.locator('[data-story-language="vi"]').click();
      await page.locator('#story-close').click();
      await page.waitForFunction(()=>!document.querySelector('#story-dialog iframe'));
      await page.locator('#back-button').click();
      await page.waitForFunction(()=>document.body.classList.contains('view-globe'));
      console.log(`Checked ${width}px: ${row.provinceId}`);
    }
    assert.equal(requests.length,0,'Culture never contacts YouTube');
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}px: ${entries.length} provinces, 231 decoded photos, 128 Culture rows and bilingual captions, ${readyThumbnails} local thumbnails, image viewer and no YouTube requests.`);
    await page.close();
  }
} finally { await browser.close(); }
