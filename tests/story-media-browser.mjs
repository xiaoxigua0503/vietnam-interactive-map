// Start the static server first. Optional: PLAYWRIGHT_MODULE, CHROME_BIN, MEDIA_SCREENSHOTS.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless:true, ...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN}:{}), args:['--enable-unsafe-swiftshader'] });
if (process.env.MEDIA_SCREENSHOTS) await mkdir(process.env.MEDIA_SCREENSHOTS, {recursive:true});
try {
  for (const width of [1440,390]) {
    const page = await browser.newPage({viewport:{width,height:width===390?844:1000},reducedMotion:'reduce'});
    const errors=[], youtube=[];
    page.on('pageerror', error=>errors.push(error.message));
    // Exercise our lifecycle without relying on third-party availability or playback.
    await page.route('https://www.youtube.com/iframe_api', async route => route.fulfill({contentType:'application/javascript',body:`window.YT={Player:class{constructor(frame,options){this.frame=frame;this.options=options;window.mediaTestPlayer=this;setTimeout(()=>options.events.onReady(),0)}destroy(){this.frame.remove();if(window.mediaTestPlayer===this)window.mediaTestPlayer=null}}};window.onYouTubeIframeAPIReady();`}));
    await page.route('https://www.youtube-nocookie.com/**', async route=>{
      youtube.push(route.request().url());
      await route.fulfill({status:200,contentType:'text/html',body:'<p>Test player</p>'});
    });
    await page.goto(process.env.BASE_URL || 'http://localhost:4173', {waitUntil:'domcontentloaded'});
    await page.locator('#loader.done').waitFor({state:'attached'});
    await page.evaluate(async()=>{
      const {PROVINCE_STORIES:stories}=await import('./province-stories.js');
      const portrait='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="650"><rect width="400" height="650" fill="#537d70"/><text x="20" y="50" fill="white">Portrait fixture</text></svg>');
      const landscape='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="400"><rect width="900" height="400" fill="#8d7248"/><text x="20" y="50" fill="white">Landscape fixture</text></svg>');
      const counts=[0,1,2,3,5];
      window.mediaCases=Object.keys(stories).slice(0,5).map((name,index)=>({name,count:counts[index]}));
      for(const {name,count} of window.mediaCases){
        const entry=stories[name];
        entry.cuisine.items=Array.from({length:count},(_,i)=>({
          image:{url:count===5 && i===2?'./public/images/missing-test-image.png':i%2?landscape:portrait,alt:{vi:`Ảnh ${i}`,zh:`图片 ${i}`},attribution:i===0?'Test credit':'',source:i===0?'https://example.org/photo':'',license:i===0?'Test license':''},
          title:i===1?undefined:{vi:`Món ${i}`,zh:`菜品 ${i}`},
          description:i===1?undefined:{vi:`Mô tả ${i}.\n\n`+'Nội dung dài. '.repeat(i===3?160:35)+'\nDòng mới. <b>Văn bản</b>',zh:`说明 ${i}。\n\n`+'较长的说明。'.repeat(i===3?180:40)+'\n换行。 <b>文字</b>'}
        }));
        // Empty URLs must not offset parity; the two configured images in the 2-case remain adjacent rows.
        entry.cuisine.items.splice(0,0,{image:{url:' '},title:{vi:'Must not render'}});
        entry.cuisine.items.splice(2,0,{image:{url:''}});
        entry.cuisine.image=entry.cuisine.items.find(pair=>pair.image.url.trim())?.image;
        entry.culture.video={url:'https://youtu.be/M7lc1UVf-VE',title:{vi:'Tiêu đề văn hóa',zh:'文化标题'},description:{vi:'Đoạn một.\n\nĐoạn hai. <b>An toàn</b>',zh:'第一段。\n\n第二段。 <b>安全</b>'}};
      }
    });
    const cases=await page.evaluate(()=>window.mediaCases);
    for(const {name,count} of cases){
      await page.locator('.language-switch [data-language="vi"]').click();
      const index=await page.evaluate(async name=>(await import('./province-shapes.js')).PROVINCE_SHAPES.findIndex(p=>p.name===name),name);
      await page.locator(`[data-province-index="${index}"]`).dispatchEvent('click');
      await page.waitForFunction(name=>document.getElementById('card-name').textContent===name,name);
      await page.locator('#back-button').waitFor({state:'visible'});
      if(count) assert.equal(await page.locator('#discover-cuisine img').getAttribute('src'),await page.evaluate(async name=>(await import('./province-stories.js')).PROVINCE_STORIES[name].cuisine.image.url,name));
      await page.locator('#discover-cuisine').click();
      for(const language of ['vi','zh']){
        await page.locator(`[data-story-language="${language}"]`).click();
        const pane=page.locator('#cuisine-pane');
        assert.equal(await pane.locator('.cuisine-row').count(),count);
        assert.equal(await pane.locator('.video-slot,iframe').count(),0);
        assert.equal(await pane.locator('.cuisine-empty').count(),count?0:1);
        assert.equal(await pane.locator('.media-slot-label,.media-field,.media-preview-notice').count(),0);
        await page.waitForFunction(()=>[...document.querySelectorAll('#cuisine-items .image-slot')].every(el=>['ready','failed'].includes(el.dataset.state)));
        const rows=await pane.locator('.cuisine-row').evaluateAll(rows=>rows.map(row=>{
          const image=row.querySelector('.cuisine-image'),copy=row.querySelector('.cuisine-copy');
          const a=image.getBoundingClientRect(),b=copy.getBoundingClientRect(),r=row.getBoundingClientRect();
          const img=image.querySelector('img');
          return {imageFirst:row.firstElementChild===image, ix:a.x,iy:a.y,ir:a.right,ib:a.bottom,tx:b.x,ty:b.y,right:r.right,top:r.top,bottom:r.bottom,ratio:img.naturalWidth?img.clientWidth/img.clientHeight:null,natural:img.naturalWidth/img.naturalHeight};
        }));
        for(const [i,row] of rows.entries()){
          assert.ok(row.imageFirst,'Image always first in DOM');
          if(width>600) assert.ok(i%2?row.tx<row.ix:row.ix<row.tx,`Desktop parity ${i}`);
          else assert.ok(row.ib<=row.ty+.5,`Mobile image first ${i}`);
          if(i) assert.ok(row.top>rows[i-1].bottom,'Rows must not interleave');
          if(row.ratio) assert.ok(Math.abs(row.ratio-row.natural)<.02,'Uncropped natural ratio');
        }
        assert.equal(await pane.locator('.story-description b').count(),0,'Plain text, no HTML');
        if(count>1){assert.equal(await pane.locator('.cuisine-copy').nth(1).locator('h3,p').count(),0,'No optional placeholders');}
        if(count){
          assert.equal(await pane.locator('.cuisine-image img').first().getAttribute('alt'),language==='vi'?'Ảnh 0':'图片 0');
          assert.equal(await pane.locator('.story-description').first().locator('p').count(),2);
          assert.ok((await pane.locator('.media-caption').first().innerText()).includes('Test credit · Test license'));
          const trigger=pane.locator('.image-stage:enabled').first();
          await trigger.click();
          assert.ok(await page.locator('.image-viewer[open]').isVisible());
          assert.equal(await page.locator('.image-viewer img').getAttribute('src'),await trigger.locator('img').getAttribute('src'));
          await page.keyboard.press('Tab');
          assert.ok(await page.evaluate(()=>document.querySelector('.image-viewer').contains(document.activeElement)),'Viewer traps focus');
          await page.keyboard.press('Escape');
          assert.equal(await page.locator('.image-viewer[open]').count(),0);
          assert.ok(await page.locator('#story-dialog').evaluate(el=>el.open),'Escape closes only viewer');
          assert.ok(await trigger.evaluate(el=>el===document.activeElement),'Focus returns to image');
          assert.equal(await page.evaluate(()=>document.body.style.overflow),'hidden','Parent scroll lock preserved');
          if(count===5){
            assert.equal(await pane.locator('.image-slot[data-state="failed"]').count(),1);
            assert.ok(await pane.locator('.cuisine-row').nth(2).locator('.cuisine-copy').innerText());
            assert.equal(await pane.locator('.cuisine-row').nth(3).locator('[data-state="ready"]').count(),1,'Following row survives failed image');
          }
        }
        const overflow=await page.locator('.story-scroll').evaluate(el=>el.scrollWidth>el.clientWidth+1);
        assert.equal(overflow,false,'No horizontal modal overflow');
        if(count===3 && process.env.MEDIA_SCREENSHOTS){
          await page.locator('.story-scroll').evaluate(el=>el.scrollTop=0);
          await page.screenshot({path:`${process.env.MEDIA_SCREENSHOTS}/${width}-${language}-cuisine.png`});
        }
      }
      await page.locator('[data-story-kind="culture"]').click();
      assert.equal(await page.locator('#culture-pane .image-slot').count(),0);
      assert.equal(await page.locator('#culture-pane .video-slot').count(),1);
      assert.equal(await page.locator('#culture-description p').count(),2);
      assert.equal(await page.locator('#culture-heading').innerText(),'文化标题');
      assert.equal(await page.locator('#culture-pane b').count(),0);
      assert.equal(await page.locator('.media-slot-label,.media-field').count(),0);
      await page.locator('#story-close').click();
      await page.locator('#back-button').click();
      await page.waitForFunction(()=>document.body.classList.contains('view-globe'));
      console.log(`PASS ${width}px: ${count} pairs, both languages, layout, order, image ratios, optional text, viewer and scrolling.`);
    }
    assert.equal(youtube.length,0,'No unactivated player requests');
    // Culture fallback, invalid URL, activation, fallback, language/tab/close cleanup.
    const name=cases[1].name;
    const index=await page.evaluate(async name=>(await import('./province-shapes.js')).PROVINCE_SHAPES.findIndex(p=>p.name===name),name);
    await page.locator(`[data-province-index="${index}"]`).dispatchEvent('click');
    await page.locator('#back-button').waitFor({state:'visible'});
    await page.evaluate(async name=>{
      const item=(await import('./province-stories.js')).PROVINCE_STORIES[name].culture;
      item.video.description={vi:'',zh:''}; item.intro={vi:'Fallback intro',zh:'后备介绍'};item.significance={vi:'Fallback significance',zh:'后备意义'};
      item.video.url='https://youtube.com.evil.example/watch?v=M7lc1UVf-VE';
    },name);
    await page.locator('#explore-culture').click();
    assert.equal(await page.locator('#culture-description p').count(),2);
    assert.equal(await page.locator('#culture-media .media-video-activate:disabled').count(),1);
    await page.evaluate(async name=>{(await import('./province-stories.js')).PROVINCE_STORIES[name].culture.video.url='https://youtu.be/M7lc1UVf-VE?autoplay=1';},name);
    for(const action of ['failure','api-error','language','tab','close']){
      await page.locator('[data-story-kind="cuisine"]').click();
      await page.locator('[data-story-kind="culture"]').click();
      await page.locator('#culture-media .media-video-activate').click();
      await page.locator('#culture-media iframe').waitFor({state:'attached'});
      const embed = new URL(await page.locator('iframe').getAttribute('src'));
      assert.equal(embed.origin, 'https://www.youtube-nocookie.com');
      assert.equal(embed.pathname, '/embed/M7lc1UVf-VE');
      assert.equal(embed.searchParams.get('autoplay'), '0');
      assert.equal(embed.searchParams.get('enablejsapi'), '1');
      assert.equal(embed.searchParams.get('origin'), new URL(page.url()).origin);
      if(action==='failure') await page.locator('#culture-media .media-tools button').click();
      if(action==='api-error') {
        await page.waitForFunction(()=>Boolean(window.mediaTestPlayer));
        await page.evaluate(()=>window.mediaTestPlayer.options.events.onError({data:101}));
        assert.equal(await page.locator('#culture-media .video-slot').getAttribute('data-error-code'),'101');
        assert.equal(await page.locator('#culture-media .media-source').getAttribute('href'),'https://youtu.be/M7lc1UVf-VE?autoplay=1');
      }
      if(action==='language') await page.locator('[data-story-language="vi"]').click();
      if(action==='tab') await page.locator('[data-story-kind="cuisine"]').click();
      if(action==='close') await page.locator('#story-close').click();
      // Native dialog close events are queued; wait for the existing close cleanup.
      await page.waitForFunction(()=>!document.querySelector('#story-dialog iframe'));
      assert.equal(await page.locator('iframe').count(),0,`${action} removes iframe`);
    }
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}px: culture fallback, invalid URL, safe activated embed, failure fallback, language/tab/close player cleanup; no page errors.`);
    await page.close();
  }
} finally {await browser.close();}
