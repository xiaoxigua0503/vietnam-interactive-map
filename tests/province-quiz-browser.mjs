import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import {PROVINCE_QUIZ} from '../data/province-quiz.js';
import {PROVINCE_SHAPES} from '../province-shapes.js';
const browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{}),args:['--enable-unsafe-swiftshader']});
const base=process.env.BASE_URL || 'http://localhost:4173';
try{
 for(const width of [1440,390]) for(const language of ['vi','zh']){
  const page=await browser.newPage({viewport:{width,height:width===390?844:1000},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(names=>sessionStorage.setItem('cham-viet-visited-province-ids',JSON.stringify(names)),PROVINCE_SHAPES.map(p=>p.name));
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('#loader.done').waitFor({state:'attached'});
  await page.locator(`.language-switch [data-language="${language}"]`).click();
  assert.equal(await page.locator('#roulette-launch,#story-status').count(),0);
  await page.locator('#quiz-launch').click();
  assert.ok((await page.locator('#quiz-progress').innerText()).includes('34 / 34'));
  assert.ok((await page.locator('#quiz-progress').innerText()).includes('39'));
  for(let i=0;i<PROVINCE_QUIZ.length;i++){
   const q=PROVINCE_QUIZ[i];
   assert.equal(await page.locator('#quiz-content').getAttribute('data-question-id'),q.id);
   assert.equal(await page.locator('.quiz-question h3').innerText(),q.question[language]);
   assert.equal(await page.locator('.quiz-option:disabled').count(),0,'Each question keeps an independent answer, including adjacent questions from the same province');
   for(const [letter,option] of Object.entries(q.options))assert.equal(await page.locator(`[data-answer="${letter}"] span`).innerText(),option[language]);
   const right=i%2===0,letter=right?q.correctAnswer:Object.keys(q.options).find(letter=>letter!==q.correctAnswer);
   await page.locator(`[data-answer="${letter}"]`).click();
   assert.equal(await page.locator('.quiz-feedback').getAttribute('data-correct'),String(right));
   assert.equal(await page.locator('.quiz-option.is-correct').getAttribute('data-answer'),q.correctAnswer);
   assert.equal(await page.locator('.quiz-option:disabled').count(),4);
   const bounds=await page.locator('#quiz-dialog').evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth}));assert.ok(bounds.scroll<=bounds.client+1);
   if(i<PROVINCE_QUIZ.length-1)await page.locator('[data-quiz-nav="next"]').click();
  }
  await page.locator('[data-quiz-nav="prev"]').click();
  assert.equal(await page.locator('.quiz-option:disabled').count(),4,'Returning to a question preserves its own answer');
  assert.deepEqual(errors,[]);await page.close();console.log(`PASS ${width}px ${language}: 39 ABCD questions, bilingual options, correct/wrong feedback, independent answers and navigation.`);
 }
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('#loader.done').waitFor({state:'attached'});
 await page.keyboard.press('s');await page.locator('#roulette-dialog[open]').waitFor();await page.locator('#roulette-dialog').waitFor({state:'hidden',timeout:20000});
 await page.waitForFunction(()=>window.__dbg().view==='map');
 assert.equal(await page.locator('.wheel-segment.is-visited').count(),1);
 await page.keyboard.press('s');await page.locator('#roulette-dialog[open]').waitFor();await page.locator('#roulette-dialog').waitFor({state:'hidden',timeout:20000});
 assert.equal(await page.locator('.wheel-segment.is-visited').count(),2);
 assert.equal(await page.locator('#roulette-launch').count(),0);
 assert.deepEqual(errors,[]);await page.close();console.log('PASS: S still spins from globe and map without a visible continuation button.');
}finally{await browser.close()}
