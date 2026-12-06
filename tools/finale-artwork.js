import { runPixelTask } from './nebula-pixels.js';
const ARTWORK_URL = new URL('../trongdong/assets/ngoclu-face.svg', import.meta.url).href;
const TAU=Math.PI*2;
function canvas(size) {
  return Object.assign(document.createElement('canvas'), { width: size, height: size });
}
let artworkPromise;
function loadArtwork() {
  if (!artworkPromise) {
    artworkPromise = new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Unable to load the Đông Sơn face vector artwork.'));
      image.src = ARTWORK_URL;
    }).catch(error => { artworkPromise = null; throw error; });
  }
  return artworkPromise;
}

async function makeArtwork(image, size) {
  const mask = canvas(size), m = mask.getContext('2d', { willReadFrequently: true });
  m.fillStyle = '#fff'; m.fillRect(0, 0, size, size);
  m.drawImage(image, size * .015, size * .015, size * .97, size * .97);
  m.globalCompositeOperation='difference';m.fillStyle='#fff';m.fillRect(0,0,size,size);m.globalCompositeOperation='source-over';
  m.save(); m.translate(size / 2, size / 2); m.scale(size / 2, size / 2);
  m.fillStyle = '#000'; m.beginPath(); m.arc(0, 0, .279, 0, TAU); m.fill();
  // Correct the source drawing's twelve-ray sun to the documented fourteen rays.
  m.fillStyle = '#fff'; m.strokeStyle = '#fff'; m.lineWidth = .0022;
  m.beginPath();
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * TAU - Math.PI / 2, r = i % 2 ? .113 : .265;
    if (!i) m.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else m.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  m.closePath(); m.fill();
  m.strokeStyle = '#222'; m.lineWidth = .0018;
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * TAU - Math.PI / 2;
    m.beginPath(); m.moveTo(Math.cos(a) * .022, Math.sin(a) * .022);
    m.lineTo(Math.cos(a) * .258, Math.sin(a) * .258); m.stroke();
    // Peacock-feather / chevron triangles between the sun's rays.
    m.save(); m.rotate(a + Math.PI / 14);
    m.strokeStyle = '#ccc'; m.lineWidth = .0017;
    for (let j = 0; j < 4; j++) {
      const r = .163 + j * .022, w = .009 + j * .006;
      m.beginPath(); m.moveTo(r + .02, -w); m.lineTo(r, 0); m.lineTo(r + .02, w); m.stroke();
    }
    m.restore();
  }
  const circle = r => { m.beginPath(); m.arc(0, 0, r, 0, TAU); m.stroke(); };
  m.strokeStyle = '#eee'; m.lineWidth = .0023;
  for (const r of [.282,.293,.319,.329,.355,.366,.388,.399,.576,.587,.698,.709,.837,.848,.872,.881,.908,.919,.944,.957,.976]) circle(r);
  // Documented tangent circles with central dots, sawteeth and short comb strokes.
  for (const [radius, count] of [[.306,100],[.342,112],[.86,180],[.934,204]]) {
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU, r = radius;
      m.beginPath(); m.arc(Math.cos(a) * r, Math.sin(a) * r, .006, 0, TAU); m.stroke();
      m.fillStyle = '#ddd'; m.beginPath(); m.arc(Math.cos(a) * r, Math.sin(a) * r, .0018, 0, TAU); m.fill();
    }
  }
  for (const [radius, count] of [[.378,128],[.895,192],[.966,224]]) {
    m.beginPath();
    for (let i = 0; i <= count * 2; i++) {
      const a = i / (count * 2) * TAU, r = radius + (i % 2 ? .007 : -.007);
      if (!i) m.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else m.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    m.stroke();
  }
  m.restore();
  // Sampling the final mask guarantees luminous points land on the actual ornament.
  const sample = canvas(1024), s = sample.getContext('2d', { willReadFrequently: true });
  s.drawImage(mask, 0, 0, 1024, 1024);
  const data = s.getImageData(0, 0, 1024, 1024).data;
  const candidates = [];
  for (let y = 12; y < 1012; y++) for (let x = 12; x < 1012; x++) {
    const nx = (x - 512) / 512, ny = (512 - y) / 512;
    if (nx * nx + ny * ny < .96 && data[(y * 1024 + x) * 4] > 100) candidates.push(x + y * 1024);
  }
  return { mask, size, candidates };
}


export async function buildFaceArtwork() { return makeArtwork(await loadArtwork(),4096); }
export async function buildNebula() { const {colors}=await runPixelTask({kind:'nebula',size:512});const sky=canvas(512);sky.getContext('2d').putImageData(new ImageData(colors,512,512),0,0);return sky; }
