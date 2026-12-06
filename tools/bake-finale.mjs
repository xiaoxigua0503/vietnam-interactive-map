// Authoring only: requires Playwright + Chromium and Python Pillow. No production build step.
// Start node serve.mjs first, then run node tools/bake-finale.mjs.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import { writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const output=fileURLToPath(new URL('../public/finale/',import.meta.url));
const scratch=await mkdtemp(join(tmpdir(),'cham-viet-bake-'));
const browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})});
try {
  const page=await browser.newPage();
  await page.route('**/main.js',route=>route.fulfill({contentType:'application/javascript',body:''}));
  await page.goto(process.env.BASE_URL||'http://localhost:4173',{waitUntil:'domcontentloaded'});
  const result=await page.evaluate(async()=>{
    const {buildFaceArtwork,buildNebula}=await import('./tools/finale-artwork.js');
    const artwork=await buildFaceArtwork(),nebula=await buildNebula();
    const targets=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(new Blob([new Uint32Array(artwork.candidates)]));});
    return {ornament:artwork.mask.toDataURL('image/png'),nebula:nebula.toDataURL('image/png'),targets};
  });
  await mkdir(output,{recursive:true});
  for(const name of ['ornament','nebula'])await writeFile(join(scratch,`${name}.png`),Buffer.from(result[name].split(',')[1],'base64'));
  await writeFile(join(output,'targets.bin'),Buffer.from(result.targets.split(',')[1],'base64'));
  execFileSync('python3',['-c',`from PIL import Image
from pathlib import Path
import sys
for name in ['ornament','nebula']:
    original=Image.open(Path(sys.argv[1])/(name+'.png'))
    original=(original.getchannel('R') if name=='ornament' else original).convert('RGB')
    target=Path(sys.argv[2])/(name+'.webp')
    original.save(target,format='WEBP',lossless=True,method=0,quality=0)
    assert Image.open(target).convert('RGB').tobytes()==original.tobytes()
    print(name, target.stat().st_size, 'bytes; pixel identity checked')
`,scratch,output],{stdio:'inherit'});
} finally { await browser.close();await rm(scratch,{recursive:true,force:true}); }
