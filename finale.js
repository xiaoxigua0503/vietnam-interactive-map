import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { createCosmicDrumFace, createCosmicBackdrop, warmFinaleArtwork } from './finale-drum.js';
import { afterPaint, yieldToBrowser } from './finale-preparation.js';
import { lockPageScroll } from './modal-ui.js';

export const FINALE_MUSIC_URL = new URL('./public/finale.mp3', import.meta.url).href;

const lowPowerDevice = () => innerWidth < 700 || (navigator.deviceMemory && navigator.deviceMemory <= 4) || navigator.hardwareConcurrency <= 4;
// One bounded runtime cache: inactive visits have no render loop and retain no host.
let runtimePromise, cachedRuntime;
export function prepareFinale() { return warmFinaleArtwork(lowPowerDevice()); }
async function getRuntime() {
  if (cachedRuntime?.renderer.getContext().isContextLost()) {cachedRuntime.dispose();cachedRuntime=null;runtimePromise=null;}
  if (runtimePromise) return runtimePromise;
  runtimePromise = (async () => {
    const lowPower=lowPowerDevice(), scene=new THREE.Scene();scene.background=new THREE.Color('#02040e');
    const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
    let room, pmrem, environment, drum, cosmos, disposed=false;
    const dispose=()=>{if(disposed)return;disposed=true;drum?.dispose();cosmos?.dispose();environment?.dispose();room?.dispose();pmrem?.dispose();renderer.dispose();};
    try {
      renderer.setPixelRatio(Math.min(devicePixelRatio,lowPower?1.25:1.5));renderer.toneMapping=THREE.ACESFilmicToneMapping;
      await yieldToBrowser();
      pmrem=new THREE.PMREMGenerator(renderer);room=new RoomEnvironment();environment=pmrem.fromScene(room,.04);
      scene.environment=environment.texture;scene.environmentIntensity=.55;
      await yieldToBrowser();
      cosmos=await createCosmicBackdrop(lowPower);drum=createCosmicDrumFace(renderer,{lowPower});scene.add(cosmos.group,drum.group);drum.group.visible=false;
      const camera=new THREE.OrthographicCamera(-8,8,6.4,-6.4,.1,100);camera.position.set(0,0,30);
      const key=new THREE.SpotLight('#ffe1aa',160,60,.85,.75,2);key.position.set(-5,6,9);
      const fill=new THREE.DirectionalLight('#a1b8bc',.22);fill.position.set(5,-2,5);
      const rim=new THREE.DirectionalLight('#dfa767',1.2);rim.position.set(1,4,-4);scene.add(key,key.target,fill,rim);
      // Compile the eventual face before its first visible frame, where supported.
      const ready=Promise.all([drum.ready,cosmos.ready]).then(async()=>{if(disposed)throw new Error('Finale resources were released');drum.group.visible=true;try {await renderer.compileAsync(scene,camera);} finally {drum.group.visible=false;}});
      ready.catch(()=>{if(cachedRuntime?.renderer===renderer){dispose();cachedRuntime=null;runtimePromise=null;}});
      cachedRuntime={renderer,scene,drum,cosmos,camera,key,ready,dispose};return cachedRuntime;
    } catch(error) {dispose();throw error;}
  })().catch(error=>{runtimePromise=null;cachedRuntime=null;throw error;});
  return runtimePromise;
}
window.addEventListener('pagehide',event=>{if(event.persisted)return;cachedRuntime?.dispose();cachedRuntime=null;runtimePromise=null;});

export function createFinale({ reducedMotion, onExit, onStartAudio, onStopAudio, returnFocus }) {
  const previousFocus = returnFocus ?? document.activeElement;
  const releaseScroll = lockPageScroll({});
  const host = document.createElement('div');
  host.className = 'finale-stage finale-loading';
  host.dataset.scene = 'loading';
  host.setAttribute('aria-busy','true');
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-modal', 'true');
  host.setAttribute('aria-label', 'Trống đồng Đông Sơn · Đông Sơn bronze drum');
  host.innerHTML = '<button class="finale-exit" type="button" aria-label="Exit finale">×</button><button class="finale-replay" type="button">↻ Replay</button><div class="finale-title"><strong>CHẠM VIỆT</strong><span>触摸越南</span></div>';
  document.body.appendChild(host);
  const loading=document.createElement('p');loading.className='finale-loading-status';loading.setAttribute('role','status');
  loading.textContent=document.documentElement.lang.startsWith('zh')?'正在准备星尘与铜鼓纹饰…':'Đang chuẩn bị tinh vân và hoa văn trống đồng…';host.appendChild(loading);
  const close = host.querySelector('.finale-exit');
  const replay = host.querySelector('.finale-replay');
  const title = host.querySelector('.finale-title');
  const credit = document.createElement('div'); credit.className = 'finale-credit';
  credit.innerHTML = '<a href="https://commons.wikimedia.org/wiki/File:Trong_Dong_Ngoc_Lu.svg" target="_blank" rel="noopener">Ngọc Lũ artwork · Ebaychatter0</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a> · adapted';
  host.appendChild(credit);
  replay.disabled = true;
  // Keep keyboard navigation inside the overlay; restore existing inert state on exit.
  const background = [...document.body.children].filter(el => el !== host && el instanceof HTMLElement).map(el => [el, el.inert]);
  background.forEach(([el]) => { el.inert = true; });
  close.focus();

  let renderer, drum, cosmos, scene, camera, key;
  let artworkReady = false, awakeningActive = false;
  let raf = 0, start = performance.now(), alive = true, exitStart = null;
  let lastFrame = 0, frameCost = 0, sampleCount = 0, qualityReduced = false;
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  let still = reducedMotion || motionPreference.matches;
  const smooth = (v) => { const t = THREE.MathUtils.clamp(v, 0, 1); return t * t * (3 - 2 * t); };
  function resize(renderNow = true) {
    if (!renderer || !alive) return;
    const size=renderer.getSize(new THREE.Vector2());
    if(size.x!==innerWidth || size.y!==innerHeight)renderer.setSize(innerWidth, innerHeight);
    const aspect = innerWidth / innerHeight;
    const height = Math.max(12.8, 8.5 / aspect);
    camera.left = -height * aspect / 2; camera.right = height * aspect / 2;
    camera.top = height / 2; camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    drum.group.position.y = height * .075;
    cosmos.resize(height * aspect, height);
    if(renderNow)try { render(); } catch (error) { showRenderFailure(error); }
  }
  function render() {
    if (!renderer || !alive) return;
    const elapsed = artworkReady ? (performance.now() - start) / 1000 : 0;
    const exit = exitStart === null ? 1 : 1 - smooth((performance.now() - exitStart) / 500);
    renderer.toneMappingExposure = .9 * exit;
    host.style.setProperty('--finale-exit-opacity', exit);
    drum.group.rotation.set(.025, -.025, 0);
    if (artworkReady) awakeningActive = drum.update(elapsed, still);
    cosmos.update(still ? 0 : (performance.now() - start) / 1000);
    key.position.x = still ? -4 : -4 + Math.sin(Math.max(0, elapsed - 17) * .16) * 3;
    title.classList.toggle('is-visible', artworkReady && (still || elapsed >= 19));
    host.classList.toggle('finale-complete', artworkReady && (still || elapsed >= 21));
    host.dataset.scene = exitStart !== null ? 'exit' : !artworkReady ? 'loading' : still ? 'finale'
      : elapsed < 2 ? 'starfield' : elapsed < 6 ? 'sun' : elapsed < 11 ? 'inner-bands'
      : elapsed < 17 ? 'outer-bands' : elapsed < 21 ? 'settling' : 'finale';
    drum.group.visible = artworkReady;
    renderer.render(scene, camera);
  }
  function showRenderFailure(error) {
    cancelAnimationFrame(raf); raf = 0;
    host.classList.add('finale-render-fallback');host.classList.remove('finale-loading');host.dataset.scene='error';host.setAttribute('aria-busy','false');loading.remove();replay.disabled=true;
    title.classList.add('is-visible');
    if (!host.querySelector('.finale-render-error')) {
      const message = document.createElement('p');
      message.className = 'finale-render-error';
      message.textContent = 'The cinematic renderer stopped. Exit the Finale to return to exploration.';
      host.appendChild(message);
    }
    console.error('Finale animation/render failed:', error);
  }
  function frame() {
    raf = 0;
    if (!alive) return;
    const now = performance.now();
    if (lastFrame && artworkReady && now - start > 2500 && !still && !qualityReduced) {
      frameCost += now - lastFrame; sampleCount++;
      if (sampleCount === 12) {
        if (frameCost / sampleCount > 45) {
          drum.reduceDensity(); renderer.setPixelRatio(Math.min(renderer.getPixelRatio(), 1)); resize(false);
        }
        qualityReduced = true;
      }
    }
    lastFrame = now;
    try { render(); } catch (error) { showRenderFailure(error); return; }
    if (exitStart !== null && performance.now() - exitStart >= 500) { destroy(); return; }
    if (!still || awakeningActive || exitStart !== null) raf = requestAnimationFrame(frame);
  }
  function replaySequence() {
    if (exitStart !== null || !artworkReady) return;
    drum.resetPlayback();
    start = performance.now(); lastFrame = 0;
    frameCost = 0; sampleCount = 0;
    host.classList.remove('finale-render-fallback');
    host.querySelector('.finale-render-error')?.remove();
    onStartAudio?.();
    cancelAnimationFrame(raf); frame();
  }
  function exit() {
    if (exitStart !== null) return;
    if (still || host.classList.contains('finale-render-fallback')) { destroy(); return; }
    exitStart = performance.now();
    host.classList.add('finale-exiting');
    close.disabled = true; replay.disabled = true;
    if (!raf) frame();
  }
  function onKey(event) {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); exit(); }
    if (event.key === 'Tab') {
      event.preventDefault();
      const controls = [...host.querySelectorAll('button:not(:disabled), a[href]')];
      const current = controls.indexOf(document.activeElement);
      controls[(current + (event.shiftKey ? -1 : 1) + controls.length) % controls.length].focus();
    }
  }
  function onMotionChange(event) {
    // Re-enabling motion keeps the completed composition; Replay restarts formation.
    if (still && !event.matches && artworkReady) start = performance.now() - 24000;
    still = event.matches;
    if(host.classList.contains('finale-render-fallback'))return;
    cancelAnimationFrame(raf); frame();
  }
  function onContextLost(event) { event.preventDefault(); showRenderFailure(new Error('WebGL context lost')); cachedRuntime?.dispose(); cachedRuntime=null;runtimePromise=null; }
  function destroy() {
    if (!alive) return;
    alive = false;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    motionPreference.removeEventListener('change', onMotionChange);
    renderer?.domElement.removeEventListener('webglcontextlost', onContextLost);
    host.removeEventListener('keydown', onKey);
    close.removeEventListener('click', exit); replay.removeEventListener('click', replaySequence);
    renderer?.domElement.remove(); host.remove();
    releaseScroll();
    background.forEach(([el, inert]) => { el.inert = inert; });
    onStopAudio?.(); onExit?.(); previousFocus?.focus();
  }
  close.addEventListener('click', exit); replay.addEventListener('click', replaySequence);
  host.addEventListener('keydown', onKey);

  window.addEventListener('resize', resize);
  motionPreference.addEventListener('change', onMotionChange);
  // Let the lightweight themed shell paint before any WebGL or upload work.
  afterPaint().then(async () => {
    if (!alive) return;
    const runtime=await getRuntime();
    if (!alive) return;
    ({renderer,drum,cosmos,scene,camera,key}=runtime);
    host.prepend(renderer.domElement);
    renderer.domElement.setAttribute('role','img');renderer.domElement.setAttribute('aria-label','Stars assembling an embossed Đông Sơn bronze drum face');
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    resize(false);frame();
    await runtime.ready;
    if (!alive) return;
    artworkReady=true;replay.disabled=false;host.classList.remove('finale-loading');host.setAttribute('aria-busy','false');loading.remove();
    replaySequence();
  }).catch(error=>{if(alive)showRenderFailure(error);});
  return { destroy };
}
