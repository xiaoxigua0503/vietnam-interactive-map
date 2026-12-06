import * as THREE from 'three';
import { yieldToBrowser } from './finale-preparation.js';
import { ASSEMBLY_GLSL, assemblyCompleteAt, createAwakening } from './finale-assembly.js';

// Ornament source: existing Ngọc Lũ vector drawing, not a low-resolution rubbing.
// See finale-artwork.md for references, attribution and the adaptation notes.
const RADIUS = 3.8;
const TAU = Math.PI * 2;

function seededRandom() {
  let seed = 1975;
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}
function canvas(size) {
  return Object.assign(document.createElement('canvas'), { width: size, height: size });
}
function makeAssemblyParticles(candidates, count, uniforms) {
  const random = seededRandom(), targets = new Float32Array(count * 3), seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const pixel = candidates[Math.floor(random() * candidates.length)];
    targets[i * 3] = ((pixel % 1024 + .5) / 512 - 1) * RADIUS;
    targets[i * 3 + 1] = (1 - (Math.floor(pixel / 1024) + .5) / 512) * RADIUS;
    targets[i * 3 + 2] = .025;
    seeds.set([random(), random(), random(), random()], i * 4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(targets, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${ASSEMBLY_GLSL}
      uniform float uTime; uniform float uPixelRatio; uniform float uStill;
      attribute vec4 aSeed; varying float vAlpha; varying vec3 vTint;
      void main() {
        float r = length(position.xy) / ${RADIUS.toFixed(1)};
        float p = assembly(r, uTime);
        float settle = smoothstep(.0, .72, p);
        float angle = floor(aSeed.x * 3.0) * 2.094395 + aSeed.y * 4.5 + (aSeed.z - .5) * .45 + uTime * .035 + (1.0 - settle) * 2.2;
        float orbit = .9 + aSeed.y * 7.0;
        vec3 source = vec3(cos(angle) * orbit, sin(angle) * orbit * .78, (aSeed.z - .5) * 3.0);
        vec3 pos = mix(source, position, settle);
        pos.xy += vec2(-position.y, position.x) * sin((1.0 - settle) * 3.14159) * .34;
        float arrival = smoothstep(.3, .68, p);
        vAlpha = (.18 + arrival * .68) * (1.0 - smoothstep(.65, 1.0, p)) * (1.0 - uStill);
        vTint = mix(vec3(.39,.65,1.0), vec3(1.0,.72,.32), .4 + arrival * .6);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = (1.6 + aSeed.w * 1.4 + arrival * .55) * uPixelRatio;
      }`,
    fragmentShader: `varying float vAlpha; varying vec3 vTint;
      void main() { float d = length(gl_PointCoord - .5) * 2.0;
        if (d > 1.0 || vAlpha < .002) discard;
        float core = exp(-d*d*5.0);
        gl_FragColor = vec4(vTint, core * vAlpha);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false; points.name = 'ornament-assembly'; points.renderOrder = 2;
  return points;
}

// A sparse rim trace, separate from the settled ornament particles.
function makeRimStardust(count, uniforms) {
  const random = seededRandom(), positions = new Float32Array(count * 3), seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const angle = TAU * (i + random() * .6) / count;
    const radius = RADIUS * (.99 + random() * .025);
    positions.set([Math.cos(angle) * radius, Math.sin(angle) * radius, .04], i * 3);
    seeds[i] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uPulse; uniform float uGentle; uniform float uPixelRatio;
      attribute float aSeed; varying float vAlpha;
      void main() {
        float t = clamp((uPulse-.77)/.23,0.0,1.0);
        vAlpha = sin(t*3.14159265)*.32*(1.0-uGentle);
        vec3 pos = position;
        pos.xy *= 1.0 + t * (.018 + aSeed*.035);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos,1.0);
        gl_PointSize = (1.0+aSeed*1.5)*uPixelRatio;
      }`,
    fragmentShader: `varying float vAlpha;void main(){
      float d=length(gl_PointCoord-.5)*2.0;
      if(d>1.0 || vAlpha<.002)discard;
      gl_FragColor=vec4(1.0,.72,.35,exp(-d*d*5.0)*vAlpha);
    }`,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'awakening-rim-stardust'; points.renderOrder = 3;
  return points;
}

let artworkPreparation, nebulaPreparation;
function loadImage(name) {
  const image=new Image();image.decoding='async';image.fetchPriority='low';
  image.src=new URL(`./public/finale/${name}.webp`,import.meta.url).href;
  return image.decode().then(()=>image);
}
export function prepareFaceArtwork(lowPower) {
  if(!artworkPreparation)artworkPreparation=Promise.all([
    loadImage('ornament'),fetch(new URL('./public/finale/targets.bin',import.meta.url)).then(response=>{if(!response.ok)throw new Error('Unable to load ornament destinations');return response.arrayBuffer();}),
  ]).then(([mask,buffer])=>{
    const size=lowPower?3072:4096;
    if(lowPower){const resized=canvas(size);resized.getContext('2d').drawImage(mask,0,0,size,size);mask=resized;}
    return {mask,size,candidates:new Uint32Array(buffer)};
  }).catch(error=>{artworkPreparation=null;throw error;});
  return artworkPreparation;
}
export function prepareNebula() {
  if(!nebulaPreparation)nebulaPreparation=loadImage('nebula').catch(error=>{nebulaPreparation=null;throw error;});
  return nebulaPreparation;
}
export function warmFinaleArtwork(lowPower) { return Promise.all([prepareFaceArtwork(lowPower),prepareNebula()]); }

export function createCosmicDrumFace(renderer, { lowPower = false } = {}) {
  const group = new THREE.Group(); group.name = 'dong-son-face';
  const uniforms = { uTime: { value: 0 }, uStill: { value: 0 }, uPixelRatio: { value: renderer.getPixelRatio() } };
  let disposed = false, particles, completionTime = Infinity;
  const awakening = createAwakening();
  Object.assign(uniforms, { uPulse: { value: -1 }, uGentle: { value: 0 } });
  const ownedTextures = [];
  const ready = prepareFaceArtwork(lowPower).then(async artwork => {
    if (disposed) return;
    const { mask, size, candidates } = artwork;
    if (size > renderer.capabilities.maxTextureSize) throw new Error('The graphics device cannot display the prepared face texture.');
    const detail = new THREE.Texture(mask);detail.needsUpdate=true;detail.colorSpace=THREE.NoColorSpace;
    detail.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const textures=[detail];ownedTextures.push(detail);
    // Full-resolution ornament stays lossless. Bronze grain/patina are evaluated
    // per fragment, avoiding 16 million CPU pixel iterations and large noise files.
    const material = new THREE.MeshStandardMaterial({ map:detail,bumpMap:detail,bumpScale:.11*65/255,
      metalness:.8,roughness:.78,envMapIntensity:.65,transparent:true,depthWrite:false });
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms, { uOrnament: { value: detail } });
      shader.fragmentShader = `uniform float uTime; uniform float uPulse; uniform float uGentle; uniform sampler2D uOrnament;\n${ASSEMBLY_GLSL}\n` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float radius = length(vMapUv - .5) * 2.0;
        float form = assembly(radius, uTime);
        float motif = texture2D(uOrnament, vMapUv).r;
        vec2 pixel=floor(vec2(vMapUv.x,1.0-vMapUv.y)*4096.0);
        float grain=(fract(sin(dot(pixel,vec2(12.9898,78.233)))*43758.5453)-.5)*8.0;
        grain *= min(1.0,1.0/max(1.0,max(length(dFdx(pixel)),length(dFdy(pixel)))));
        float patina=max(0.0,sin(pixel.x*.009+sin(pixel.y*.012))*cos(pixel.y*.007)-.25);
        vec3 bronzeColor=(vec3(48.0,43.0,32.0)+motif*vec3(124.0,83.0,35.0)+grain+patina*vec3(-17.0,3.0,6.0))/255.0;
        diffuseColor.rgb=pow((max(bronzeColor,vec3(0.0))+.055)/1.055,vec3(2.4));
        float bronze = smoothstep(.68, .98, form) * motif;
        float ground = smoothstep(.86, 1.0, form);
        diffuseColor.a *= max(bronze, ground);
        if (diffuseColor.a < .002) discard;
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor *= clamp((183.0-motif*65.0+grain)/255.0,.04,1.0);
      `).replace('#include <opaque_fragment>', `
        outgoingLight += vec3(.38,.19,.055) * motif * smoothstep(.62,.75,form) * (1.0-smoothstep(.7,1.0,form));
        if (uPulse >= 0.0) {
          float waveRadius = uPulse * 1.14;
          float distanceToWave = radius - waveRadius;
          // Narrow front, softer trailing illumination: light only, no opacity/displacement.
          float width = distanceToWave > 0.0 ? .018 : .072;
          float band = exp(-pow(distanceToWave / width, 2.0));
          float envelope = smoothstep(0.0,.045,uPulse) * (1.0-smoothstep(.85,1.0,uPulse));
          float highlight = mix(band * envelope, sin(uPulse * 3.14159265) * .3, uGentle);
          outgoingLight += vec3(.72,.39,.12) * highlight * (.055 + motif * .945);
        }
        #include <opaque_fragment>
      `);
    };
    const face = new THREE.Mesh(new THREE.CircleGeometry(RADIUS, 192), material);
    face.name = 'decorated-surface-only';
    group.add(face);
    particles = makeAssemblyParticles(candidates, lowPower ? 7500 : 19000, uniforms);
    group.add(particles);
    // The same schedule used in both shaders must finish at every rendered target.
    let outermost = 0;
    for (const object of [face, particles]) {
      const positions = object.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) outermost = Math.max(outermost, Math.hypot(positions.getX(i), positions.getY(i)) / RADIUS);
    }
    completionTime = assemblyCompleteAt(outermost);
    group.add(makeRimStardust(lowPower ? 64 : 128, uniforms));
    for(const texture of textures) { await yieldToBrowser(); if(disposed)return; renderer.initTexture(texture); }
  });
  return {
    group, ready,
    resetPlayback() { awakening.reset(); uniforms.uPulse.value = -1; uniforms.uGentle.value = 0; },
    update(time, still, now = performance.now() / 1000) {
      uniforms.uPixelRatio.value = renderer.getPixelRatio();
      uniforms.uTime.value = still ? completionTime : time;
      uniforms.uStill.value = still ? 1 : 0;
      const pulse = awakening.update(Number.isFinite(completionTime) && (still || time >= completionTime), still, now);
      uniforms.uPulse.value = pulse.phase; uniforms.uGentle.value = pulse.gentle ? 1 : 0;
      return pulse.active;
    },
    reduceDensity() { if (particles) particles.geometry.setDrawRange(0, lowPower ? 4200 : 9500); },
    dispose() {
      disposed = true;
      group.traverse(obj => { obj.geometry?.dispose(); obj.material?.dispose(); });
      ownedTextures.forEach(t => t.dispose());
    },
  };
}

// Space is independent of the ornament: it never contains any geographical data.
export function createCosmicBackdrop(lowPower) {
  const group = new THREE.Group(); group.name = 'deep-space';
  const time = { value: 0 };
  let disposed=false;
  const sky=canvas(1);sky.getContext('2d').fillStyle='#02040e';sky.getContext('2d').fillRect(0,0,1,1);
  let nebulaTexture=new THREE.CanvasTexture(sky);nebulaTexture.colorSpace=THREE.SRGBColorSpace;
  const ready=prepareNebula().then(image=>{if(!disposed){nebulaTexture.dispose();nebulaTexture=new THREE.Texture(image);nebulaTexture.colorSpace=THREE.SRGBColorSpace;nebulaTexture.needsUpdate=true;haze.map=nebulaTexture;haze.needsUpdate=true;}});ready.catch(()=>{});
  const haze=new THREE.MeshBasicMaterial({map:nebulaTexture,depthWrite:false,toneMapped:false});
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), haze); plane.position.z = -10; group.add(plane);
  const random = seededRandom(), count = lowPower ? 480 : 1100;
  const positions = new Float32Array(count * 3), seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions.set([(random()-.5)*42,(random()-.5)*38,-8+random()*2],i*3); seeds[i]=random();
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('aSeed',new THREE.BufferAttribute(seeds,1));
  const material = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    uniforms:{uTime:time,uRatio:{value:Math.min(devicePixelRatio,1.5)}},
    vertexShader:`uniform float uTime;uniform float uRatio;attribute float aSeed;varying float vAlpha;
      void main(){vAlpha=.18+aSeed*.5+sin(uTime*.22+aSeed*20.0)*.07;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1);gl_PointSize=(.7+aSeed*1.9)*uRatio;}`,
    fragmentShader:`varying float vAlpha;void main(){float d=length(gl_PointCoord-.5)*2.0;if(d>1.0)discard;gl_FragColor=vec4(.65,.77,1.0,exp(-d*d*5.0)*vAlpha);}`,
  });
  const stars = new THREE.Points(geometry,material);group.add(stars);
  return { group, ready, resize(width,height) { plane.scale.set(width/2,height/2,1); stars.scale.set(width/34,height/30,1); }, update(t) { time.value=t; }, dispose() {disposed=true;nebulaTexture.dispose();group.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose();});} };
}
