// Real imported media through the app. LIVE_VIDEO=1 also plays every supplied
// YouTube video and records player state/time; normal runs stay offline to YouTube.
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
    assert.equal(await page.locator('#roulette-launch, #story-status, #culture-sources').count(),0,'Removed presentation/source UI and continuation button');
    let readyThumbnails=0;
    const images = Object.values(inventory).flatMap(row => [...row.cuisineItems,...row.cultureImages].map(pair => pair.image.url));
    const broken = await page.evaluate(async urls => {
      const result = await Promise.all(urls.map(url => new Promise(resolve => { const image = new Image(); image.onload=()=>resolve(image.naturalWidth ? null : url); image.onerror=()=>resolve(url); image.src=url; })));
      return result.filter(Boolean);
    },images);
    assert.deepEqual(broken,[],'All 227 downloaded images must decode in the browser');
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
      if(row.cultureVideo.url) {
        assert.equal(await page.locator('#culture-media .video-slot').count(),1);
        assert.equal(await page.locator('#culture-media .cuisine-row').count(),0,'Video provinces do not show the photo gallery');
        assert.equal(await page.locator('#culture-media iframe').count(),0,'No iframe before activation');
        const choices=[row.cultureVideo,...(row.cultureVideo.alternatives || [])];
        for(let i=0;i<choices.length;i++) {
          if(i) await page.locator('.culture-video-select').selectOption(String(i));
          assert.equal(await page.locator('#culture-heading').innerText(),choices[i].title.vi);
          assert.equal(await page.locator('#culture-description').innerText(),choices[i].description.vi);
          if(process.env.LIVE_VIDEO && width===1440) {
            await page.locator('.media-video-activate').click();
            const frame=page.frameLocator('#culture-media iframe');
            try {
              await page.waitForFunction(()=>['ready','failed'].includes(document.querySelector('#culture-media .video-slot')?.dataset.state),null,{timeout:35000});
              if(await page.locator('#culture-media iframe').count()) {
                // Keep the automated audit silent and allow the API fallback
                // to play when a seeking player has no visible poster button.
                await frame.locator('video').evaluate(video=>video.muted=true);
                const play=frame.locator('.ytp-large-play-button');
                if(await play.isVisible()) await play.click({timeout:10000});
                else await frame.locator('#movie_player').evaluate(p=>p.playVideo());
                await page.waitForFunction(()=>document.querySelector('#culture-media .video-slot')?.dataset.state==='playing',null,{timeout:30000});
                await frame.locator('video').evaluate(video=>new Promise((resolve,reject)=>{const initial=video.currentTime;const timer=setTimeout(()=>{clearInterval(tick);reject(Error('Playback time did not advance'))},20000);const tick=setInterval(()=>{if(video.currentTime>initial+.25){clearTimeout(timer);clearInterval(tick);resolve()}},100)}));
                const state=await frame.locator('video').evaluate(video=>({time:video.currentTime,paused:video.paused,readyState:video.readyState}));
                playback.push({province:row.provinceId,url:choices[i].url,played:!state.paused&&state.time>0,...state});
              } else playback.push({province:row.provinceId,url:choices[i].url,played:false,error:await page.locator('#culture-media').innerText()});
            } catch(error) {
              let state;
              if(await page.locator('#culture-media iframe').count()) state=await frame.locator('body').evaluate(body=>{
                const video=body.querySelector('video'),player=body.querySelector('#movie_player');
                return {time:video?.currentTime,duration:video?.duration,paused:video?.paused,readyState:video?.readyState,playerState:player?.getPlayerState?.(),playability:player?.getPlayerResponse?.()?.playabilityStatus};
              }).catch(()=>null);
              playback.push({province:row.provinceId,url:choices[i].url,played:false,error:error.message.slice(0,300),state});
            }
          }
        }
      } else {
        assert.equal(await page.locator('#culture-media .video-slot, #culture-media iframe').count(),0);
        assert.equal(await page.locator('#culture-media .cuisine-row').count(),row.cultureImages.length);
        await page.waitForFunction(()=>[...document.querySelectorAll('#culture-media .image-slot')].every(el=>el.dataset.state==='ready'));
        await page.locator('#culture-media .image-stage').first().click();
        assert.ok(await page.locator('.image-viewer[open]').isVisible());
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.image-viewer[open]').count(),0);
      }
      await page.locator('[data-story-language="zh"]').click();
      assert.equal(await page.locator('#culture-heading').innerText(),row.cultureVideo.title.zh);
      assert.equal(await page.locator('#culture-description').innerText(),row.cultureVideo.description.zh);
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
    if(!process.env.LIVE_VIDEO || width===390) assert.equal(requests.length,0,'YouTube stays untouched before activation');
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}px: ${entries.length} provinces, 227 decoded photos, food rows / culture photo fallbacks, ${readyThumbnails} rendered local thumbnails, two tabs, all video choices, bilingual MC copy, modal cleanup and layout.`);
    await page.close();
  }
} finally {
  if(process.env.LIVE_VIDEO) await writeFile(process.env.VIDEO_RESULTS || '/tmp/vietnam-app-playback.json',JSON.stringify(playback,null,2));
  await browser.close();
}
if(process.env.LIVE_VIDEO) {
  console.log(`LIVE playback: ${playback.filter(r=>r.played).length}/${playback.length}.`);
  assert.equal(playback.length,entries.reduce((count,[,row])=>count+(row.cultureVideo.url?1+(row.cultureVideo.alternatives?.length||0):0),0));
  assert.equal(playback.filter(r=>!r.played).length,0,JSON.stringify(playback.filter(r=>!r.played)));
}
