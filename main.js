import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { PROVINCE_SHAPES } from './province-shapes.js';
import { LANDMARKS, animateLandmark } from './landmarks.js';
import { CULTURAL_CONTENT } from './culture-data.js';
import { PROVINCE_STORIES } from './province-stories.js';
import { createFilm } from './film1975.js';
import { PROVINCE_QUIZ } from './data/province-quiz.js';
import { createFinale, prepareFinale, FINALE_MUSIC_URL } from './finale.js';
import { openModal, setupModal } from './modal-ui.js';
import { renderImageSlot, renderEntryMedia } from './story-media.js';
import { createExplorationSky, createGlobeAtmosphere } from './exploration-sky.js';

const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = motionPreference.matches;
const surfaceAnimations = new WeakMap();
function revealSurface(element) {
  surfaceAnimations.get(element)?.cancel();
  if (reducedMotion) return;
  surfaceAnimations.set(element, element.animate([
    { opacity: .55, transform: 'translateY(7px)' }, { opacity: 1, transform: 'translateY(0)' },
  ], { duration: 320, easing: 'cubic-bezier(.2,.7,.25,1)' }));
}
const urlParams = new URLSearchParams(location.search);
const demoMode = urlParams.has('demo');
const filmMode = urlParams.get('film') === '1975';

// ── Chiếu tọa độ: kinh/vĩ độ → mặt phẳng (x đông, z nam) ─────
const LON0 = 106.2, LAT0 = 16.2, SCALE = 9;
const KLON = Math.cos((LAT0 * Math.PI) / 180);
const px = (lon) => (lon - LON0) * KLON * SCALE;
const pz = (lat) => -(lat - LAT0) * SCALE;

// ── Khung cảnh ───────────────────────────────────────────────
const app = document.getElementById('app');
const compactWorld = innerWidth < 700 || navigator.hardwareConcurrency <= 4 || (navigator.deviceMemory && navigator.deviceMemory <= 4);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, compactWorld ? 1.25 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a1420');
scene.fog = new THREE.FogExp2('#0a1420', 0.0015);
const explorationSky = createExplorationSky(compactWorld);
scene.add(explorationSky.stars);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 1, 900);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = !reducedMotion;
controls.dampingFactor = 0.06;
controls.minDistance = 14;
controls.maxDistance = 320;
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = 1.25;
controls.target.set(4, 0, 8);

const HOME_POS = new THREE.Vector3(30, 108, 106);
const HOME_TARGET = new THREE.Vector3(4, 0, 8);
const GLOBE_RADIUS = 18;
const GLOBE_POS = new THREE.Vector3(0, 0, GLOBE_RADIUS * 2.8);
const GLOBE_TARGET = new THREE.Vector3(0, 0, 0);

const initialView = demoMode || filmMode ? 'map' : 'globe';
let view = initialView;
let viewTransition = null;
document.body.classList.add(initialView === 'globe' ? 'view-globe' : 'view-map');
camera.position.copy(initialView === 'map'
  ? reducedMotion ? HOME_POS : new THREE.Vector3(0, 300, 30)
  : GLOBE_POS);
controls.target.copy(initialView === 'map' ? HOME_TARGET : GLOBE_TARGET);

const globeView = new THREE.Group();
scene.add(globeView);
const globeProvinceMeshes = [];

function earthTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create the globe texture canvas.');
  const ocean = ctx.createLinearGradient(0, 0, 0, canvas.height);
  ocean.addColorStop(0, '#247ca4'); ocean.addColorStop(.48, '#0876a8'); ocean.addColorStop(1, '#123d70');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const continents = [
    [[-168, 70], [-145, 62], [-130, 53], [-124, 42], [-117, 32], [-105, 25], [-97, 17], [-83, 9], [-77, 25], [-81, 32], [-72, 45], [-60, 53], [-80, 60], [-100, 72], [-125, 73]],
    [[-81, 12], [-70, 8], [-60, -3], [-50, -9], [-43, -22], [-50, -34], [-56, -52], [-68, -55], [-76, -34], [-79, -10]],
    [[-11, 72], [18, 72], [32, 63], [48, 57], [41, 46], [29, 37], [42, 13], [50, 0], [41, -16], [31, -34], [17, -35], [8, -20], [-1, 5], [-16, 15], [-18, 35], [-8, 50], [-24, 63]],
    [[-10, 36], [0, 43], [7, 51], [28, 60], [45, 70], [65, 69], [78, 59], [95, 55], [108, 48], [125, 53], [141, 48], [154, 58], [170, 61], [178, 49], [160, 43], [145, 38], [130, 31], [121, 21], [108, 14], [96, 7], [81, 8], [72, 20], [58, 24], [48, 38], [35, 40], [28, 34], [16, 37], [8, 36]],
    [[112, -11], [130, -11], [145, -16], [153, -27], [145, -39], [130, -35], [115, -27]],
    [[-180, -70], [-130, -72], [-70, -68], [-10, -75], [45, -70], [105, -74], [160, -68], [180, -70], [180, -90], [-180, -90]],
  ];
  const land = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  land.addColorStop(0, '#8ba96e'); land.addColorStop(.45, '#4d8a57'); land.addColorStop(1, '#b5a66e');
  ctx.fillStyle = land;
  ctx.strokeStyle = 'rgba(206, 220, 164, 0.12)';
  ctx.lineWidth = 1.5;
  for (const polygon of continents) {
    ctx.beginPath();
    polygon.forEach(([lon, lat], index) => {
      const x = ((lon + 180) / 360) * canvas.width;
      const y = ((90 - lat) / 180) * canvas.height;
      index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Soft, broad cloud wisps add atmosphere without obscuring the land shapes.
  let seed = 240519;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 230; i++) {
    const x = random() * canvas.width, y = random() * canvas.height;
    const rx = 10 + random() * 35, ry = 2 + random() * 8;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, random() * .25, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(230,245,255,${.025 + random() * .07})`; ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function globePoint(lon, lat, radius) {
  const phi = THREE.MathUtils.degToRad(lat);
  const theta = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(
    radius * Math.cos(phi) * Math.sin(theta),
    radius * Math.sin(phi),
    radius * Math.cos(phi) * Math.cos(theta),
  );
}

const earth = new THREE.Mesh(
  new THREE.SphereGeometry(GLOBE_RADIUS, 64, 48),
  new THREE.MeshStandardMaterial({ map: earthTexture(), roughness: 0.94, metalness: 0.0 }),
);
globeView.add(earth);

const atmosphere = createGlobeAtmosphere(GLOBE_RADIUS);
globeView.add(atmosphere);

const globeGridMaterial = new THREE.LineBasicMaterial({ color: '#9dcbd2', transparent: true, opacity: 0.13 });
for (let lat = -60; lat <= 60; lat += 30) {
  const points = [];
  for (let lon = 0; lon <= 360; lon += 4) points.push(globePoint(lon, lat, GLOBE_RADIUS * 1.003));
  globeView.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), globeGridMaterial));
}
for (let lon = 0; lon < 180; lon += 30) {
  const points = [];
  for (let lat = -90; lat <= 90; lat += 3) points.push(globePoint(lon, lat, GLOBE_RADIUS * 1.003));
  globeView.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), globeGridMaterial));
}

const globeBaseMaterial = new THREE.MeshBasicMaterial({
  color: '#ffffff',
  colorWrite: false,
  depthWrite: false,
  transparent: true,
  opacity: 0,
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
});
const globeBorderMaterial = new THREE.LineBasicMaterial({ color: '#e5d7a0', transparent: true, opacity: 0 });

for (const [provinceIdx, province] of PROVINCE_SHAPES.entries()) {
  const material = globeBaseMaterial.clone();
  material.color.setHSL(0.12 + (provinceIdx % 5) * 0.008, 0.68, 0.59 + (provinceIdx % 3) * 0.025);
  const group = new THREE.Group();
  group.userData.provinceIdx = provinceIdx;
  for (const ring of province.polys) {
    const points = ring.map(([lon, lat]) => new THREE.Vector2(lon, lat));
    if (points.length > 3 && points[0].equals(points[points.length - 1])) points.pop();
    if (points.length < 3) continue;
    const triangles = THREE.ShapeUtils.triangulateShape(points, []);
    const vertices = [];
    for (const triangle of triangles) {
      for (const pointIndex of triangle) {
        const point = points[pointIndex];
        vertices.push(...globePoint(point.x, point.y, GLOBE_RADIUS * 1.008).toArray());
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    const region = new THREE.Mesh(geometry, material);
    region.userData.provinceIdx = provinceIdx;
    group.add(region);

    const borderPoints = ring.map(([lon, lat]) => globePoint(lon, lat, GLOBE_RADIUS * 1.012));
    const border = new THREE.Line(new THREE.BufferGeometry().setFromPoints(borderPoints), globeBorderMaterial);
    border.userData.provinceIdx = provinceIdx;
    group.add(border);
  }
  globeView.add(group);
  globeProvinceMeshes.push(group);
}

const vietnamLon = THREE.MathUtils.degToRad(106);
globeView.rotation.y = -vietnamLon;
globeView.visible = initialView === 'globe';

// ── Ánh sáng ─────────────────────────────────────────────────
const hemi = new THREE.HemisphereLight('#9fc8e8', '#1c3044', 1.0);
scene.add(hemi);

const key = new THREE.DirectionalLight('#ffd9a0', 2.4);
key.position.set(90, 130, 60);
key.castShadow = true;
key.shadow.mapSize.setScalar(compactWorld ? 1024 : 2048);
key.shadow.camera.left = -110;
key.shadow.camera.right = 110;
key.shadow.camera.top = 110;
key.shadow.camera.bottom = -110;
key.shadow.camera.far = 420;
key.shadow.bias = -0.0004;
scene.add(key);

const rim = new THREE.DirectionalLight('#4fb3ff', 0.7);
rim.position.set(-80, 60, -90);
scene.add(rim);

// ── Biển đêm ─────────────────────────────────────────────────
const mapView = new THREE.Group();
mapView.visible = initialView === 'map';
scene.add(mapView);

const seaGeo = new THREE.PlaneGeometry(900, 900, 80, 80);
const seaMat = new THREE.MeshStandardMaterial({
  color: '#123048',
  roughness: 0.6,
  metalness: 0.2,
});
const sea = new THREE.Mesh(seaGeo, seaMat);
sea.rotation.x = -Math.PI / 2;
sea.position.y = -0.55;
sea.receiveShadow = true;
mapView.add(sea);
const seaBase = Float32Array.from(seaGeo.attributes.position.array);

// ── Dựng 34 tỉnh ─────────────────────────────────────────────
const provinceGroups = [];   // { group, meshes, data, centroid, topMat, edge, baseY }
const hitMeshes = [];

function ringCentroid(ring) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    a += f;
    cx += (ring[j][0] + ring[i][0]) * f;
    cy += (ring[j][1] + ring[i][1]) * f;
  }
  a *= 0.5;
  return [cx / (6 * a), cy / (6 * a)];
}

const DEPTH = 2.1;
const mapRoot = new THREE.Group();
mapView.add(mapRoot);

// Lớp raycast tĩnh: bản sao hình học đứng yên tại y=0 — tỉnh nổi lên
// không làm con trỏ "nhảy" sang tỉnh bên cạnh.
const hitRoot = new THREE.Group();
hitRoot.visible = false;
mapView.add(hitRoot);
const proxyMat = new THREE.MeshBasicMaterial();

PROVINCE_SHAPES.forEach((p, idx) => {
  const group = new THREE.Group();
  const isCity = p.type !== 'Tỉnh';

  // Màu đất: dải ngọc lục — mỗi tỉnh lệch nhẹ, thành phố ấm hơn
  const h = 152 - (idx % 7) * 4 + (isCity ? -18 : 0);
  const s = isCity ? 30 : 26 + (idx % 3) * 4;
  const l = 38 + ((idx * 7) % 5) * 1.8;
  const topMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(`hsl(${h}, ${s}%, ${l}%)`),
    roughness: 0.9,
    emissive: new THREE.Color('#d8a13a'),
    emissiveIntensity: 0,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(`hsl(${h}, ${Math.round(s * 0.8)}%, ${Math.round(l * 0.5)}%)`),
    roughness: 0.95,
  });

  const meshes = [];
  let biggest = null, biggestArea = -1;
  for (const ring of p.polys) {
    const shape = new THREE.Shape();
    ring.forEach(([lon, lat], i) => {
      const x = px(lon), y = -pz(lat); // Shape XY; sau rotateX(-90°) y → -z
      i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y);
    });
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: DEPTH, bevelEnabled: true, bevelThickness: 0.32, bevelSize: 0.26, bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, [topMat, sideMat]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    meshes.push(mesh);

    const proxy = new THREE.Mesh(geo, proxyMat);
    proxy.userData.provinceIdx = idx;
    hitRoot.add(proxy);
    hitMeshes.push(proxy);

    let area = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      area += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
    }
    area = Math.abs(area);
    if (area > biggestArea) { biggestArea = area; biggest = ring; }
  }

  const [clon, clat] = ringCentroid(biggest);
  const centroid = new THREE.Vector3(px(clon), DEPTH + 0.32, pz(clat));

  mapRoot.add(group);
  const bounds = biggest.reduce((box, [lon, lat]) => ({
    minX: Math.min(box.minX, px(lon)), maxX: Math.max(box.maxX, px(lon)),
    minZ: Math.min(box.minZ, pz(lat)), maxZ: Math.max(box.maxZ, pz(lat)),
  }), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });
  const mapExtent = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  provinceGroups.push({ group, meshes, data: p, centroid, bounds, mapExtent, topMat, baseY: 0, landmark: null });
});

// ── Nhãn hai quần đảo ────────────────────────────────────────
function textSprite(text, size = 15) {
  const pad = 8, dpr = 2;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = `600 ${size * dpr}px 'Be Vietnam Pro', sans-serif`;
  const w = Math.ceil(g.measureText(text).width) + pad * dpr * 2;
  const hgt = size * dpr + pad * dpr * 2;
  c.width = w; c.height = hgt;
  g.font = `600 ${size * dpr}px 'Be Vietnam Pro', sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,0.7)';
  g.shadowBlur = 8;
  g.fillStyle = '#c8d8e2';
  g.fillText(text, w / 2, hgt / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false }));
  sp.scale.set(w / (dpr * 6.5), hgt / (dpr * 6.5), 1);
  return sp;
}

const hs = textSprite('Quần đảo Hoàng Sa');
hs.position.set(px(112), 8.5, pz(16.4));
mapView.add(hs);
const ts = textSprite('Quần đảo Trường Sa');
ts.position.set(px(115.3), 8.5, pz(9.6));
mapView.add(ts);

// ── Hạt sáng lơ lửng ─────────────────────────────────────────
let dust = null;
if (!reducedMotion) {
  const N = 260;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 220;
    pos[i * 3 + 1] = 2 + Math.random() * 55;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 260;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dust = new THREE.Points(geo, new THREE.PointsMaterial({
    color: '#ffd98a', size: 0.55, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  mapView.add(dust);
}

// ── Thẻ thông tin ────────────────────────────────────────────
const card = document.getElementById('card');
const cardType = document.getElementById('card-type');
const cardName = document.getElementById('card-name');
const cardDesc = document.getElementById('card-desc');
const cardHighlightTitle = document.getElementById('card-highlight-title');
const cardHighlightDesc = document.getElementById('card-highlight-desc');
const cardMap = document.getElementById('card-map');
const languageButtons = [...document.querySelectorAll('[data-language]')];
const pageText = {
  zh: {
    language: '选择语言',
    wheelLabel: '省市选择轮盘',
    musicVolume: '背景音乐音量',
    sfxVolume: '音效音量',
    eyebrow: '越南文化地图',
    tagline: '触摸越南，探索山河',
    province: '省',
    city: '中央直辖市',
    culture: '文化亮点',
    map: '在 Google 地图中查看',
    hint: '悬停探索 · 拖动旋转 · 滚轮缩放 · 点击省份查看',
    wheelTitle: '选择一处目的地',
    wheelKicker: '你的越南之旅',
    wheelHelp: '选择省份 · 用 ← → 切换 · 或让转盘带你出发。',
    journeyProgress: '已由转盘发现的省市', continueJourney: '继续探索',
    journeyComplete: '已探索全部 34 个省市！', resetJourney: '重置转盘', confirmReset: '重置转盘并清除已探索的 34 省市进度？',
    finaleLabel: '铜鼓终章', finaleLaunch: '打开东山铜鼓终章',
    storyTab: '文化', cuisineTab: '美食', storyNavigation: '省市内容', explorationActions: '探索',
    quizLabel: '小测验', quizTitle: '你有多了解越南？', quizKicker: 'CHẠM VIỆT · 地理小测验', quizClose: '关闭测验',
    quizUnlocked: '省市问题已解锁', quizEmptyTitle: '下一站，等你发现', quizEmptyCopy: '转动转盘，解锁目的地的问题，再回来试一试。', quizStart: '转动转盘，解锁问题',
    quizCorrect: '答对了！', quizCorrection: '正确答案', quizPrevious: '← 上一题', quizNext: '下一题 →',
    spin: '随机选择', spinShort: '出发',
    back: '返回地球',
    music: '音乐',
    sfx: '音效',
    spinning: '正在为你选择…',
    selected: '为你选中',
    exploreCulture: '探索文化', cuisine: '发现美食', closeStory: '关闭', cultureStory: '文化故事', foodStory: '美食故事',
    importance: '文化传承与地方意义', sourceReview: '编辑内容待来源核验', partialReview: '已找到参考来源；故事和媒体仍待核验',
    culturePending: '此文化主题来自初始编辑清单。来源核验及故事撰写尚在进行中。',
    significancePending: '完成来源核验后，我们会在这里介绍它与地方文化传承的联系。',
    mediaLoading: '正在加载媒体…', imageFailed: '图片暂时无法加载。您仍可查看下方内容和来源。', videoFailed: '视频暂时无法播放，请打开来源查看。', mediaSource: '查看媒体来源', videoUnavailable: '视频无法播放？',
    temporaryPreview: '临时预览 · 非已核验的文化或美食摄影',
    emptyVideo: '视频位置已预留 · 尚未设置 YouTube 链接', invalidVideo: 'YouTube 链接无效 · 请检查媒体配置', activateVideo: '打开视频播放器', videoTitle: 'YouTube 视频',
    videoPending: '此条目目前还没有通过编号、时长、相关性和嵌入检查的视频，正在等待核验。',
    photoPending: '此菜品尚未附上已核实来源与许可的照片，正在等待审核；不会用不相关图库图替代。',
    cuisinePending: '菜品故事正在核实中，确认来源后再补充内容。', ingredientsPending: '食材清单待核验', preparationPending: '制作方式待核验', localPending: '地方关联待核验',
    sourcePending: '尚无已核验来源', imageAlt: '菜品实拍图',
  },
  vi: {
    language: 'Chọn ngôn ngữ',
    wheelLabel: 'Vòng quay tỉnh thành',
    musicVolume: 'Âm lượng nhạc nền',
    sfxVolume: 'Âm lượng hiệu ứng',
    eyebrow: 'BẢN ĐỒ VĂN HÓA · VIỆT NAM',
    tagline: 'Chạm vào một dải non sông',
    province: 'Tỉnh',
    city: 'Thành phố trực thuộc Trung ương',
    culture: 'NÉT VĂN HÓA NỔI BẬT',
    map: 'Mở địa điểm trên Google Maps',
    hint: 'Rê chuột để khám phá · kéo để xoay · lăn để thu phóng · chạm vào tỉnh để xem',
    wheelTitle: 'Chọn một điểm chạm',
    wheelKicker: 'HÀNH TRÌNH CỦA BẠN',
    wheelHelp: 'Chọn tên tỉnh · dùng phím ← → · hoặc để vòng quay dẫn lối.',
    journeyProgress: 'Tỉnh thành đã khám phá qua vòng quay', continueJourney: 'Quay tiếp',
    journeyComplete: 'Đã khám phá đủ 34 tỉnh thành!', resetJourney: 'Reset vòng quay', confirmReset: 'Đặt lại vòng quay và xóa tiến trình 34 tỉnh thành đã khám phá?',
    finaleLabel: 'Trống đồng', finaleLaunch: 'Mở trống đồng Đông Sơn',
    storyTab: 'Văn hóa', cuisineTab: 'Ẩm thực', storyNavigation: 'Nội dung tỉnh', explorationActions: 'Khám phá',
    quizLabel: 'Thử tài', quizTitle: 'Bạn hiểu Việt Nam đến đâu?', quizKicker: 'CHẠM VIỆT · THỬ TÀI ĐỊA LÝ', quizClose: 'Đóng thử tài',
    quizUnlocked: 'tỉnh đã mở khóa câu hỏi', quizEmptyTitle: 'Một điểm chạm, một điều mới', quizEmptyCopy: 'Để vòng quay dẫn bạn đến một tỉnh thành, rồi trở lại đây thử tài nhé.', quizStart: 'Quay để mở câu hỏi',
    quizCorrect: 'Chính xác!', quizCorrection: 'Đáp án đúng', quizPrevious: '← Trước', quizNext: 'Tiếp →',
    spin: 'Quay chọn ngẫu nhiên', spinShort: 'Quay',
    back: 'Về quả địa cầu',
    music: 'Nhạc',
    sfx: 'Hiệu ứng',
    spinning: 'Đang quay chọn…',
    selected: 'Điểm dừng dành cho bạn',
    exploreCulture: 'Khám phá văn hóa', cuisine: 'Khám phá ẩm thực', closeStory: 'Đóng', cultureStory: 'Chuyện văn hóa', foodStory: 'Chuyện món ngon',
    importance: 'Di sản và ý nghĩa với địa phương', sourceReview: 'Nội dung chờ xác minh nguồn', partialReview: 'Đã tìm thấy nguồn tham khảo; nội dung và tư liệu vẫn cần kiểm chứng',
    culturePending: 'Chủ đề này thuộc danh sách biên tập ban đầu. Phần xác minh nguồn và biên soạn câu chuyện đang được thực hiện.',
    significancePending: 'Mối liên hệ với di sản địa phương sẽ được bổ sung sau khi hoàn tất xác minh nguồn.',
    mediaLoading: 'Đang tải nội dung…', imageFailed: 'Không tải được ảnh. Bạn vẫn có thể xem nội dung và nguồn bên dưới.', videoFailed: 'Không thể phát video lúc này. Vui lòng mở nguồn để xem.', mediaSource: 'Xem nguồn nội dung', videoUnavailable: 'Không xem được video?',
    temporaryPreview: 'Xem trước tạm thời · Chưa phải ảnh văn hóa / ẩm thực đã xác minh',
    emptyVideo: 'Vị trí video · Chưa có liên kết YouTube', invalidVideo: 'Liên kết YouTube không hợp lệ · Kiểm tra cấu hình', activateVideo: 'Mở trình phát video', videoTitle: 'Video YouTube',
    videoPending: 'Mục này chưa có video được kiểm tra ID, thời lượng, mức độ liên quan và khả năng nhúng; đang chờ xác minh.',
    photoPending: 'Món ăn chưa có ảnh kèm nguồn và giấy phép đã xác minh; mục này đang chờ rà soát, không dùng ảnh stock không liên quan.',
    cuisinePending: 'Câu chuyện món ăn đang được kiểm chứng và sẽ được bổ sung sau khi xác nhận nguồn.', ingredientsPending: 'Danh sách nguyên liệu đang chờ kiểm chứng', preparationPending: 'Cách chế biến đang chờ kiểm chứng', localPending: 'Mối liên hệ địa phương đang chờ kiểm chứng',
    sourcePending: 'Chưa có nguồn đã xác minh', imageAlt: 'Ảnh món ăn',
  },
};
let language = 'vi';
let currentProvince = null;
let rouletteResultIndex = -1;
let rouletteSequenceActive = false;
const VISITED_PROVINCES_KEY = 'cham-viet-visited-province-ids';
const provinceIdFor = (province) => PROVINCE_STORIES[province.name]?.provinceId ?? province.name;
const provinceIds = new Set(PROVINCE_SHAPES.map(provinceIdFor));
const visitedProvinceIds = (() => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(VISITED_PROVINCES_KEY) || '[]');
    return new Set(Array.isArray(saved) ? saved.filter((id) => provinceIds.has(id)) : []);
  } catch {
    return new Set();
  }
})();
const roulette = document.getElementById('roulette');
const spinButton = document.getElementById('spin-button');
const rouletteComplete = document.getElementById('roulette-complete');
const rouletteReset = document.getElementById('roulette-reset');
let wheelFocusIndex = 0;
const wheelPalette = ['#315f59', '#284e55', '#5d5737', '#385b4b', '#4e4834', '#2d5262'];
function showWheelPreview(index) {
  if (rouletteSequenceActive || shortcutSpinPending) return;
  document.getElementById('wheel-result').textContent = CULTURAL_CONTENT[PROVINCE_SHAPES[index].name].name[language];
}
function restoreWheelPreview() {
  if (rouletteSequenceActive || shortcutSpinPending) return;
  const province = rouletteResultIndex >= 0 ? PROVINCE_SHAPES[rouletteResultIndex] : currentProvince;
  document.getElementById('wheel-result').textContent = province ? `${pageText[language].selected}: ${CULTURAL_CONTENT[province.name].name[language]}` : '';
}
const wheelButtons = PROVINCE_SHAPES.map((province, index) => {
  const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  group.classList.add('wheel-segment');
  group.dataset.provinceIndex = String(index);
  group.setAttribute('role', 'button');
  group.setAttribute('tabindex', index === 0 ? '0' : '-1');
  const start = -Math.PI / 2 + index * Math.PI * 2 / PROVINCE_SHAPES.length;
  const end = -Math.PI / 2 + (index + 1) * Math.PI * 2 / PROVINCE_SHAPES.length;
  const point = (radius, angle) => [250 + radius * Math.cos(angle), 250 + radius * Math.sin(angle)];
  const a = point(244, start), b = point(244, end);
  const path = document.createElementNS(group.namespaceURI, 'path');
  path.setAttribute('d', `M 250 250 L ${a[0]} ${a[1]} A 244 244 0 0 1 ${b[0]} ${b[1]} Z`);
  path.setAttribute('fill', wheelPalette[index % wheelPalette.length]);
  path.setAttribute('class', 'wheel-wedge'); group.appendChild(path);
  const mid = (start + end) / 2, [x,y] = point(176, mid);
  const label = document.createElementNS(group.namespaceURI, 'text');
  label.setAttribute('x', x); label.setAttribute('y', y); label.setAttribute('text-anchor', 'middle');
  label.setAttribute('transform', `rotate(${mid * 180 / Math.PI + 90} ${x} ${y})`);
  label.setAttribute('class', 'wheel-segment-label'); group.appendChild(label);
  group.addEventListener('click', () => { if (view === 'globe' && !viewTransition && !rouletteSequenceActive && !shortcutSpinPending) selectProvince(index); });
  group.addEventListener('pointerenter', () => showWheelPreview(index));
  group.addEventListener('pointerleave', restoreWheelPreview);
  group.addEventListener('focus', () => {
    wheelFocusIndex = index;
    wheelButtons.forEach((button, i) => button.setAttribute('tabindex', i === index ? '0' : '-1'));
    showWheelPreview(index);
  });
  group.addEventListener('blur', restoreWheelPreview);
  group.addEventListener('keydown', event => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    if (view !== 'globe' || viewTransition || rouletteSequenceActive || shortcutSpinPending) return;
    if (event.key === 'Enter' || event.key === ' ') {
      selectProvince(index); cardScroll.focus({ preventScroll: true }); return;
    }
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? wheelButtons.length - 1
      : (wheelFocusIndex + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1) + wheelButtons.length) % wheelButtons.length;
    wheelButtons[next].focus({ preventScroll: true });
  });
  roulette.appendChild(group);
  return group;
});

function updateWheelLabels() {
  wheelButtons.forEach((button, index) => {
    const province = PROVINCE_SHAPES[index];
    button.querySelector('text').textContent = CULTURAL_CONTENT[province.name].name[language];
    button.setAttribute('aria-label', CULTURAL_CONTENT[province.name].name[language]);
    button.setAttribute('aria-pressed', String(index === selected || index === rouletteResultIndex));
    button.setAttribute('aria-disabled', String(rouletteSequenceActive || view !== 'globe'));
    button.classList.toggle('is-selected', index === selected || index === rouletteResultIndex);
    button.classList.toggle('is-visited', visitedProvinceIds.has(provinceIdFor(province)));
  });
  const allVisited = visitedProvinceIds.size >= PROVINCE_SHAPES.length;
  rouletteComplete.hidden = !allVisited;
  rouletteComplete.textContent = pageText[language].journeyComplete;
  rouletteReset.hidden = !allVisited;
  rouletteReset.textContent = pageText[language].resetJourney;
  rouletteReset.disabled = rouletteSequenceActive;
  spinButton.disabled = rouletteSequenceActive || allVisited;
  const count = visitedProvinceIds.size;
  document.getElementById('wheel-count').textContent = `${String(count).padStart(2, '0')} / 34`;
  document.getElementById('wheel-count').setAttribute('aria-label', `${pageText[language].journeyProgress}: ${count} / 34`);
  const progress = document.getElementById('journey-progress');
  progress.setAttribute('aria-label', pageText[language].journeyProgress);
  progress.setAttribute('aria-valuenow', String(count));
  progress.style.setProperty('--journey-progress', count / PROVINCE_SHAPES.length);
  document.getElementById('roulette-launch').disabled = rouletteSequenceActive;
}

function saveVisitedProvinces() {
  try { sessionStorage.setItem(VISITED_PROVINCES_KEY, JSON.stringify([...visitedProvinceIds])); }
  catch (error) { console.warn('Unable to persist roulette progress for this session:', error); }
}

rouletteReset.addEventListener('click', () => {
  if (!window.confirm(pageText[language].confirmReset)) return;
  visitedProvinceIds.clear();
  saveVisitedProvinces();
  roulette.style.transition = 'none';
  roulette.style.transform = 'rotate(0deg)';
  document.getElementById('wheel-result').textContent = '';
  hideRouletteResult();
  updateWheelLabels();
});

for (const province of PROVINCE_SHAPES) {
  if (!CULTURAL_CONTENT[province.name]) {
    throw new Error(`Missing cultural content for province: ${province.name}`);
  }
  if (!PROVINCE_STORIES[province.name] || PROVINCE_STORIES[province.name].provinceId !== province.name) {
    throw new Error(`Missing or mismatched story content for province: ${province.name}`);
  }
}
if (Object.keys(PROVINCE_STORIES).length !== PROVINCE_SHAPES.length) {
  throw new Error(`Province story count must match province count (${PROVINCE_SHAPES.length}).`);
}

let audioContext = null;
let musicBus = null;
let effectsBus = null;
let musicEnabled = false;
let effectsEnabled = true;
let musicStartedByUser = false;
const musicPauseReasons = new Set();
// The MP3 is served from the project's public folder; URL handles its Vietnamese filename safely.
const BACKGROUND_MUSIC_URL = new URL('./public/THÊU HOA DỆT GẤM.mp3', import.meta.url).href;
const backgroundMusic = new Audio();
backgroundMusic.loop = true;
backgroundMusic.preload = 'auto';
backgroundMusic.src = BACKGROUND_MUSIC_URL;
// Add an optional looped track at this path, or change it to your chosen asset.
const QUIZ_MUSIC_URL = '/public/quizmusic.mp3';
const quizMusic = new Audio();
quizMusic.loop = true;
quizMusic.preload = 'none';
if (QUIZ_MUSIC_URL) quizMusic.src = QUIZ_MUSIC_URL;
const finaleMusic = new Audio();
finaleMusic.loop = false;
finaleMusic.preload = 'none';
if (FINALE_MUSIC_URL) finaleMusic.src = FINALE_MUSIC_URL;

function updateAudioBuses() {
  const musicVolume = Number(document.getElementById('music-volume').value) / 100;
  backgroundMusic.volume = musicVolume;
  quizMusic.volume = Math.min(0.28, musicVolume);
  finaleMusic.volume = Math.min(0.55, musicVolume);
  if (!audioContext || !musicBus || !effectsBus) return;
  const now = audioContext.currentTime;
  const effectsVolume = Number(document.getElementById('sfx-volume').value) / 100;
  musicBus.gain.setTargetAtTime(0, now, 0.08);
  effectsBus.gain.setTargetAtTime(effectsEnabled ? effectsVolume * 0.32 : 0, now, 0.04);
}

async function resumeAudio() {
  try {
    if (!audioContext) {
      if (!window.AudioContext) throw new Error('Web Audio is not supported by this browser.');
      audioContext = new window.AudioContext();
      musicBus = audioContext.createGain();
      effectsBus = audioContext.createGain();
      musicBus.connect(audioContext.destination);
      effectsBus.connect(audioContext.destination);
      updateAudioBuses();
    }
    if (audioContext.state === 'suspended') await audioContext.resume();
    return true;
  } catch (error) {
    document.getElementById('audio-status').textContent =
      language === 'vi' ? 'Không thể khởi tạo âm thanh trên trình duyệt này.' : '无法在此浏览器中启用音频。';
    console.error('Unable to start Chạm Việt audio:', error);
    return false;
  }
}

function setMusicEnabled(enabled) {
  musicEnabled = enabled;
  const button = document.getElementById('music-toggle');
  button.setAttribute('aria-pressed', String(musicEnabled));
  button.classList.toggle('is-muted', !musicEnabled);
  if (musicEnabled) {
    void resumeAudio().then(async (ready) => {
      if (!ready) {
        musicEnabled = false;
        button.setAttribute('aria-pressed', 'false');
        button.classList.add('is-muted');
        updateAudioBuses();
        return;
      }
      if (!musicEnabled) return;
      musicStartedByUser = true;
      reconcileBackgroundMusic();
    });
  } else {
    reconcileBackgroundMusic();
    updateAudioBuses();
  }
}

function reconcileBackgroundMusic() {
  if (!musicEnabled || !musicStartedByUser || musicPauseReasons.size > 0) {
    backgroundMusic.pause();
    return;
  }
  if (!backgroundMusic.paused) return;
  // play() resumes the existing media position; no currentTime assignment is made.
  void backgroundMusic.play().then(() => {
    document.getElementById('audio-status').textContent = '';
  }).catch((error) => {
    if (!musicEnabled || musicPauseReasons.size > 0 || error.name === 'AbortError') return;
    document.getElementById('audio-status').textContent = language === 'vi'
      ? 'Không phát được tệp nhạc nền trong thư mục public.'
      : '无法播放 public 文件夹中的背景音乐。';
    console.error('Unable to play Chạm Việt background music:', error);
  });
}

function setMusicPauseReason(reason, paused) {
  if (paused) musicPauseReasons.add(reason);
  else musicPauseReasons.delete(reason);
  reconcileBackgroundMusic();
}

function startMusicAfterFirstInteraction() {
  if (musicStartedByUser) return;
  window.removeEventListener('pointerdown', startMusicAfterFirstInteraction, true);
  window.removeEventListener('keydown', startMusicAfterFirstInteraction, true);
  musicStartedByUser = true;
  musicEnabled = true;
  const button = document.getElementById('music-toggle');
  button.setAttribute('aria-pressed', 'true');
  button.classList.remove('is-muted');
  reconcileBackgroundMusic();
}

// Start only from a real user gesture to satisfy browser autoplay policies.
window.addEventListener('pointerdown', startMusicAfterFirstInteraction, { once: true, capture: true });
window.addEventListener('keydown', startMusicAfterFirstInteraction, { once: true, capture: true });

const effectNotes = {
  tick: [76],
  select: [72, 76],
  zoom: [60, 67, 72],
  content: [76, 79, 84],
  spin: [64, 67],
  quizCorrect: [72, 76, 79, 84],
  quizWrong: [60, 58],
};

async function playSfx(effect) {
  if (!effectsEnabled || !await resumeAudio()) return;
  const now = audioContext.currentTime;
  for (const [index, note] of effectNotes[effect].entries()) {
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();
    const start = now + index * 0.075;
    const frequency = 440 * 2 ** ((note - 69) / 12);
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(effect === 'zoom' ? frequency * 0.7 : frequency, start);
    if (effect === 'zoom') oscillator.frequency.exponentialRampToValueAtTime(frequency, start + 0.22);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(effect === 'tick' ? 0.1 : 0.16, start + 0.018);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + (effect === 'tick' ? 0.12 : 0.48));
    oscillator.connect(envelope).connect(effectsBus);
    oscillator.start(start);
    oscillator.stop(start + 0.52);
  }
}

document.getElementById('music-toggle').addEventListener('click', () => setMusicEnabled(!musicEnabled));
document.getElementById('sfx-toggle').addEventListener('click', async () => {
  effectsEnabled = !effectsEnabled;
  const button = document.getElementById('sfx-toggle');
  button.setAttribute('aria-pressed', String(effectsEnabled));
  button.classList.toggle('is-muted', !effectsEnabled);
  if (effectsEnabled) await resumeAudio();
  updateAudioBuses();
});
document.getElementById('music-volume').addEventListener('input', updateAudioBuses);
document.getElementById('sfx-volume').addEventListener('input', updateAudioBuses);

// Quiz unlocks only on the completed roulette result; the Set uses canonical province IDs.
const unlockedProvinceIds = new Set(visitedProvinceIds);
const quizDialog = document.getElementById('quiz-dialog');
setupModal(quizDialog);
const quizContent = document.getElementById('quiz-content');
const quizProgress = document.getElementById('quiz-progress');
const quizAnswers = new Map();
let quizIndex = 0;
const escapeQuizText = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const quizText = value => typeof value === 'string' ? value : value?.[language] || value?.vi || '';
function renderQuiz() {
  const text = pageText[language];
  document.getElementById('quiz-heading').textContent = text.quizTitle;
  document.getElementById('quiz-kicker').textContent = text.quizKicker;
  document.getElementById('quiz-close').setAttribute('aria-label', text.quizClose);
  const unlocked = PROVINCE_QUIZ.filter((item) => unlockedProvinceIds.has(item.provinceId));
  quizProgress.textContent = `${unlocked.length} / ${PROVINCE_QUIZ.length} ${text.quizUnlocked}`;
  quizDialog.dataset.state = unlocked.length ? 'questions' : 'empty';
  if (!unlocked.length) {
    quizContent.innerHTML = `<div class="quiz-empty"><span class="quiz-empty-mark" aria-hidden="true">✧</span><h3>${text.quizEmptyTitle}</h3><p>${text.quizEmptyCopy}</p><button class="quiz-start" type="button">${text.quizStart}<span aria-hidden="true">↗</span></button></div>`;
    quizContent.querySelector('.quiz-start').addEventListener('click', openRouletteShortcut);
    return;
  }
  quizIndex = Math.min(quizIndex, unlocked.length - 1);
  const item = unlocked[quizIndex];
  const name = CULTURAL_CONTENT[item.provinceId]?.name[language] ?? item.provinceId;
  const submitted = quizAnswers.has(item.provinceId);
  const correctAnswer = quizAnswers.get(item.provinceId) === item.correctAnswer;
  const newQuestion = quizContent.dataset.provinceId !== item.provinceId;
  quizContent.dataset.provinceId = item.provinceId;
  quizContent.classList.toggle('is-new-question', newQuestion);
  quizContent.innerHTML = `<article class="quiz-question"><p class="quiz-province">${escapeQuizText(name)}</p><h3>${escapeQuizText(quizText(item.question))}</h3><div class="quiz-options">${Object.entries(item.options).map(([letter, value]) => {
    const correct = submitted && letter === item.correctAnswer;
    const wrong = submitted && quizAnswers.get(item.provinceId) === letter && !correct;
    return `<button type="button" class="quiz-option${correct ? ' is-correct' : ''}${wrong ? ' is-wrong' : ''}" data-answer="${escapeQuizText(letter)}" ${submitted ? 'disabled' : ''}><b>${escapeQuizText(letter)}</b><span>${escapeQuizText(quizText(value))}</span>${correct || wrong ? `<i aria-hidden="true">${correct ? '✓' : '×'}</i>` : ''}</button>`;
  }).join('')}</div>${submitted ? `<p class="quiz-feedback" tabindex="-1" data-correct="${correctAnswer}"><span class="quiz-feedback-mark" aria-hidden="true">${correctAnswer ? '✓' : '↗'}</span>${correctAnswer ? text.quizCorrect : `${text.quizCorrection}: ${escapeQuizText(item.correctAnswer)} · ${escapeQuizText(quizText(item.options[item.correctAnswer]))}`}</p>` : ''}<nav class="quiz-nav">${quizIndex ? `<button type="button" data-quiz-nav="prev">${text.quizPrevious}</button>` : '<span></span>'}${quizIndex < unlocked.length - 1 ? `<button type="button" data-quiz-nav="next">${text.quizNext}</button>` : ''}</nav></article>`;
  quizContent.querySelectorAll('[data-answer]').forEach((button) => button.addEventListener('click', () => {
    const answer = button.dataset.answer;
    quizAnswers.set(item.provinceId, answer);
    void playSfx(answer === item.correctAnswer ? 'quizCorrect' : 'quizWrong');
    renderQuiz();
    // Keep the keyboard reading position after the answered buttons are disabled.
    quizContent.querySelector('.quiz-feedback').focus();
  }));
  quizContent.querySelectorAll('[data-quiz-nav]').forEach((button) => button.addEventListener('click', () => {
    quizIndex += button.dataset.quizNav === 'next' ? 1 : -1; renderQuiz();
    quizContent.querySelector('.quiz-question h3').setAttribute('tabindex', '-1');
    quizContent.querySelector('.quiz-question h3').focus();
  }));
}
document.getElementById('quiz-launch').addEventListener('click', () => { renderQuiz(); openModal(quizDialog); setMusicPauseReason('quiz', true); if (QUIZ_MUSIC_URL) void quizMusic.play().catch(() => {}); });
document.getElementById('quiz-close').addEventListener('click', () => quizDialog.close());

quizDialog.addEventListener('close', () => { if(quizDialog.open)return; quizMusic.pause(); setMusicPauseReason('quiz', false); });

let finale = null;
document.getElementById('finale-launch').addEventListener('click', () => {
  if (finale) return;
  closeRouletteShortcut();
  if (quizDialog.open) quizDialog.close();
  if (storyDialog.open) storyDialog.close();
  cancelAnimationFrame(worldRaf); worldRaf = 0;
  quizMusic.pause();
  const wasMusicPlaying = musicEnabled && musicStartedByUser && !musicPauseReasons.size;
  // Pause the existing track immediately and retain its playback position.
  setMusicPauseReason('finale', true);
  document.body.classList.add('finale-active');
  try {
    finale = createFinale({
      reducedMotion,
      returnFocus: document.getElementById('finale-launch'),
      onStartAudio: () => {
        // The same media element is paused/reset before every activation and Replay,
        // so playback cannot overlap or resume from the prior run's position.
        setMusicPauseReason('finale', true);
        finaleMusic.pause();
        finaleMusic.currentTime = 0;
        if (FINALE_MUSIC_URL) void finaleMusic.play().catch((error) => {
          if (error.name !== 'AbortError') console.error('Unable to play Finale soundtrack:', error);
        });
      },
      onStopAudio: () => {
        finaleMusic.pause();
        finaleMusic.currentTime = 0;
        setMusicPauseReason('finale', false);
        if (wasMusicPlaying) reconcileBackgroundMusic();
      },
      onExit: () => { finale = null; document.body.classList.remove('finale-active'); clock.getDelta(); if(!worldRaf)worldRaf=requestAnimationFrame(animate); },
    });
  } catch (error) {
    finale = null;
    document.body.classList.remove('finale-active');
    const status = document.getElementById('audio-status');
    status.textContent = 'The Finale could not start because its graphics renderer is unavailable. The map is ready to use.';
    if(!worldRaf)worldRaf=requestAnimationFrame(animate);
    console.error('Unable to start Đông Sơn bronze drum Finale:', error);
  }
});

let cleanCardMedia = () => {};
let cardLanguage = null;
function showCard(p) {
  const changed = currentProvince?.name !== p.name;
  if (!changed && cardLanguage === language && card.classList.contains('show')) return;
  currentProvince = p;
  cardLanguage = language;
  card.dataset.provinceId = p.name;
  const content = CULTURAL_CONTENT[p.name];
  const copy = pageText[language];
  cardType.textContent = p.type === 'Tỉnh' ? copy.province : copy.city;
  cardName.textContent = content.name[language];
  cardDesc.textContent = content.description[language];
  document.getElementById('culture-label').textContent = copy.culture;
  cardHighlightTitle.textContent = content.highlight.title[language];
  cardHighlightDesc.textContent = content.highlight.description[language];
  cardMap.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(content.mapQuery)}`;
  document.getElementById('map-label').textContent = copy.map;
  cleanCardMedia();
  const cardMedia = [];
  for (const [kind, id, label] of [['culture', 'explore-culture', copy.exploreCulture], ['cuisine', 'discover-cuisine', copy.cuisine]]) {
    const button = document.getElementById(id), item = PROVINCE_STORIES[p.name][kind];
    button.replaceChildren();
    cardMedia.push(renderImageSlot(item.image, { host: button, field: `${item.mediaConfigPath}.${item.mediaPrefix}Image`, text: copy, language, compact: true }));
    const title = document.createElement('span'); title.className = 'story-action-title'; title.textContent = label; button.append(title);
  }
  cleanCardMedia = () => cardMedia.forEach(clean => clean());
  document.getElementById('explore-culture').setAttribute('aria-label', `${copy.exploreCulture}: ${content.name[language]}`);
  document.getElementById('discover-cuisine').setAttribute('aria-label', `${copy.cuisine}: ${content.name[language]}`);
  card.classList.add('show');
  if (changed) { cardScroll.scrollTop = 0; revealSurface(cardScroll); }
  document.getElementById('wheel-result').textContent = `${copy.selected}: ${content.name[language]}`;
}

const cardScroll = document.createElement('div'); cardScroll.className = 'panel-scroll'; cardScroll.tabIndex=0; cardScroll.setAttribute('role','region');cardScroll.setAttribute('aria-labelledby','card-name');
cardScroll.append(...document.getElementById('card').childNodes); document.getElementById('card').appendChild(cardScroll);

const storyDialog = document.getElementById('story-dialog');
setupModal(storyDialog);
let cleanStoryMedia = () => {};
const culturePane = document.getElementById('culture-pane');
const cuisinePane = document.getElementById('cuisine-pane');

function fillStorySources(listId, references) {
  const list = document.getElementById(listId);
  list.replaceChildren();
  for (const reference of references) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = reference.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.textContent = reference.title; item.appendChild(link); list.appendChild(item);
  }
  if (!references.length) {
    const item = document.createElement('li'); item.textContent = pageText[language].sourcePending; list.appendChild(item);
  }
}

function openProvinceStory(kind) {
  if (!currentProvince) return;
  const record = PROVINCE_STORIES[storyDialog.open ? storyDialog.dataset.provinceId : currentProvince.name];
  if (!record) return;
  const switching = storyDialog.open && storyDialog.dataset.kind !== kind;
  const text = pageText[language];
  const isCulture = kind === 'culture';
  const item = isCulture ? record.culture : record.cuisine;
  cleanStoryMedia();
  storyDialog.dataset.provinceId = record.provinceId;
  storyDialog.dataset.kind = kind;
  culturePane.hidden = !isCulture;
  cuisinePane.hidden = isCulture;
  document.getElementById('story-eyebrow').textContent = isCulture ? text.cultureStory : text.foodStory;
  document.getElementById('story-title').textContent = `${record.names[language]} · ${isCulture ? text.cultureStory : text.foodStory}`;
  document.getElementById('story-status').textContent = item.status === 'needs-review'
    ? text.sourceReview : text.partialReview;
  document.getElementById('story-close').setAttribute('aria-label', text.closeStory);
  for (const button of document.querySelectorAll('[data-story-kind]')) {
    button.setAttribute('aria-pressed', String(button.dataset.storyKind === kind));
    button.querySelector('span').textContent = button.dataset.storyKind === 'culture' ? text.storyTab : text.cuisineTab;
  }
  document.querySelector('.story-switch').setAttribute('aria-label', text.storyNavigation);

  if (isCulture) {
    document.getElementById('culture-heading').textContent = item.title[language];
    document.getElementById('culture-intro').textContent = item.intro?.[language] || text.culturePending;
    document.getElementById('culture-importance-heading').textContent = text.importance;
    document.getElementById('culture-significance').textContent = item.significance?.[language] || text.significancePending;
    cleanStoryMedia = renderEntryMedia(item, { cover: document.getElementById('culture-cover'), video: document.getElementById('culture-media'), text, language,
      sections: { intro: document.getElementById('culture-intro'), significance: document.getElementById('culture-significance') } });
    fillStorySources('culture-sources', item.references);
  } else {
    cleanStoryMedia = renderEntryMedia(item, { cover: document.getElementById('food-hero'), video: document.getElementById('cuisine-media'), text, language,
      sections: { story: document.getElementById('cuisine-story'), ingredients: document.getElementById('food-ingredients'), preparation: document.getElementById('cuisine-preparation'), localConnection: document.getElementById('cuisine-local') } });
    document.getElementById('cuisine-heading').textContent = `${item.name[language]} (${item.name.en})`;
    document.getElementById('cuisine-story').textContent = item.story?.[language] || text.cuisinePending;
    document.getElementById('ingredients-heading').textContent = text.ingredientsPending;
    const ingredients = document.getElementById('food-ingredients');
    ingredients.replaceChildren();
    for (const ingredient of item.ingredients ?? []) {
      const li = document.createElement('li'); li.textContent = ingredient[language] ?? ingredient.vi; ingredients.appendChild(li);
    }
    if (!ingredients.childElementCount) {
      const li = document.createElement('li'); li.textContent = text.ingredientsPending; ingredients.appendChild(li);
    }
    document.getElementById('preparation-heading').textContent = text.preparationPending;
    document.getElementById('cuisine-preparation').textContent = item.preparation?.[language] || text.cuisinePending;
    document.getElementById('local-connection-heading').textContent = text.localPending;
    document.getElementById('cuisine-local').textContent = item.localConnection?.[language] || text.cuisinePending;
    fillStorySources('cuisine-sources', item.references);
  }
  if (!storyDialog.open) {
    setMusicPauseReason('story-modal', true);
    openModal(storyDialog);
  }
  if (switching) { storyDialog.querySelector('.story-scroll').scrollTop = 0; revealSurface(isCulture ? culturePane : cuisinePane); }
}

const exploreCultureButton = document.getElementById('explore-culture');
const discoverCuisineButton = document.getElementById('discover-cuisine');
exploreCultureButton.addEventListener('click', () => openProvinceStory('culture'));
discoverCuisineButton.addEventListener('click', () => openProvinceStory('cuisine'));
for (const button of document.querySelectorAll('[data-story-kind]')) {
  button.addEventListener('click', () => openProvinceStory(button.dataset.storyKind));
}
document.getElementById('story-close').addEventListener('click', () => storyDialog.close());

storyDialog.addEventListener('close', () => { if(storyDialog.open)return; cleanStoryMedia(); setMusicPauseReason('story-modal', false); });
for (const button of document.querySelectorAll('[data-story-language]')) {
  button.addEventListener('click', () => setLanguage(button.dataset.storyLanguage));
}

function setLanguage(nextLanguage) {
  language = nextLanguage;
  document.documentElement.lang = language === 'vi' ? 'vi' : 'zh-CN';
  document.querySelector('.language-switch').setAttribute('aria-label', pageText[language].language);
  document.getElementById('wheel-panel').setAttribute('aria-label', pageText[language].wheelLabel);
  document.getElementById('music-volume').setAttribute('aria-label', pageText[language].musicVolume);
  document.getElementById('sfx-volume').setAttribute('aria-label', pageText[language].sfxVolume);
  document.getElementById('eyebrow').textContent = pageText[language].eyebrow;
  document.getElementById('tagline').textContent = pageText[language].tagline;
  document.getElementById('hint').textContent = pageText[language].hint;
  document.getElementById('wheel-kicker').textContent = pageText[language].wheelKicker;
  document.getElementById('wheel-title').textContent = pageText[language].wheelTitle;
  document.getElementById('wheel-help').textContent = pageText[language].wheelHelp;
  document.getElementById('spin-label').textContent = pageText[language].spinShort;
  document.getElementById('back-label').textContent = pageText[language].back;
  document.getElementById('music-label').textContent = pageText[language].music;
  document.getElementById('sfx-label').textContent = pageText[language].sfx;
  document.querySelector('.exploration-actions').setAttribute('aria-label', pageText[language].explorationActions);
  document.getElementById('roulette-launch-label').textContent = pageText[language].continueJourney;
  document.getElementById('quiz-launch-label').textContent = pageText[language].quizLabel;
  document.getElementById('finale-launch-label').textContent = pageText[language].finaleLabel;
  document.getElementById('finale-launch').setAttribute('aria-label', pageText[language].finaleLaunch);
  document.getElementById('roulette').setAttribute('aria-label', pageText[language].wheelLabel);
  document.getElementById('spin-button').setAttribute('aria-label', pageText[language].spin);
  updateWheelLabels();
  if (rouletteResultIndex >= 0) {
    const content = CULTURAL_CONTENT[PROVINCE_SHAPES[rouletteResultIndex].name];
    document.getElementById('roulette-result-name').textContent = content.name[language];
    const description = content.description[language];
    document.getElementById('roulette-result-description').textContent = description.length > 88
      ? `${description.slice(0, 85).trimEnd()}…` : description;
  }
  for (const button of languageButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language));
  }
  if (currentProvince) showCard(currentProvince);
  for (const button of document.querySelectorAll('[data-story-language]')) {
    button.setAttribute('aria-pressed', String(button.dataset.storyLanguage === language));
  }
  if (storyDialog.open) openProvinceStory(storyDialog.dataset.kind);
  if (quizDialog.open) renderQuiz();
}

for (const button of languageButtons) {
  button.addEventListener('click', () => setLanguage(button.dataset.language));
}

// ── Hover & chọn tỉnh ────────────────────────────────────────
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2(-10, -10);
const cameraRange = (province) => {
  const halfFov = THREE.MathUtils.degToRad(camera.fov * 0.5);
  return THREE.MathUtils.clamp(province.mapExtent / (2 * Math.tan(halfFov) * 0.78), 18, 112);
};
function provinceCameraPose(province) {
  const target = province.centroid.clone().add(new THREE.Vector3(0, 3.4, 0));
  const direction = new THREE.Vector3(0.12, 0.82, 0.56).normalize();
  return { target, position: target.clone().addScaledVector(direction, cameraRange(province)) };
}
// Màn hình cảm ứng: không có hover — chỉ dùng chạm để chọn
const coarsePointer = matchMedia('(pointer: coarse)').matches;
let hovered = -1;  // tỉnh dưới con trỏ (chỉ desktop)
let selected = -1; // tỉnh được ghim khi nhấp/chạm — giữ tới khi chọn nơi khác
let pointerOverUi = false;
updateWheelLabels();

function ensureLandmark(entry) {
  if (entry.landmark) return entry.landmark;
  const lm = LANDMARKS[entry.data.name];
  if (!lm) return null;
  const model = lm.build();
  model.position.copy(entry.centroid);
  model.scale.setScalar(0.001);
  model.visible = false;
  mapView.add(model);
  entry.landmark = model;
  entry.landmarkAnim = { t: 1, show: false };
  return model;
}

function activate(pg) {
  pg.targetY = 1.4;
  pg.targetEmissive = 0.38;
  ensureLandmark(pg);
  if (pg.landmark) {
    pg.landmark.visible = true;
    pg.landmarkAnim = { t: 0, show: true };
  }
}

function deactivate(pg) {
  pg.targetY = 0;
  pg.targetEmissive = 0;
  if (pg.landmark) pg.landmarkAnim = { t: 0, show: false };
}

// Trạng thái hiển thị = hợp của {tỉnh đang hover, tỉnh được ghim}.
function setState(nextHovered, nextSelected) {
  if (nextHovered === hovered && nextSelected === selected) return;
  const was = new Set([hovered, selected].filter((i) => i >= 0));
  hovered = nextHovered;
  selected = nextSelected;
  const now = new Set([hovered, selected].filter((i) => i >= 0));
  for (const i of was) if (!now.has(i)) deactivate(provinceGroups[i]);
  for (const i of now) if (!was.has(i)) activate(provinceGroups[i]);

  const cardIdx = hovered >= 0 ? hovered : selected;
  if (cardIdx >= 0) showCard(provinceGroups[cardIdx].data);
  else {
    currentProvince = null;
    card.classList.remove('show');
  }
  updateWheelLabels();
  document.body.style.cursor = hovered >= 0 ? 'pointer' : '';
}

const setHovered = (idx) => setState(idx, selected);

// Raycast tại một điểm màn hình bất kỳ (dùng cho chạm/nhấp)
function pickAt(clientX, clientY) {
  const v = new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(v, camera);
  const hits = raycaster.intersectObjects(hitMeshes, false);
  return hits.length ? hits[0].object.userData.provinceIdx : -1;
}

addEventListener('pointermove', (e) => {
  if (e.target instanceof Element && e.target.closest('.ui-layer')) {
    pointerOverUi = true;
    return;
  }
  pointerOverUi = false;
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / innerHeight) * 2 + 1;
});

// ── Bay camera tới tỉnh khi nhấp ─────────────────────────────
let flight = null; // { t, fromPos, toPos, fromTgt, toTgt }

function flyTo(pos, tgt, dur = 1.4, onComplete = null) {
  flight = {
    t: 0, dur,
    fromPos: camera.position.clone(), toPos: pos,
    fromTgt: controls.target.clone(), toTgt: tgt,
    onComplete,
  };
}

function enterMap(provinceIdx) {
  if (view !== 'globe' || viewTransition) return;
  void playSfx('zoom');
  view = 'entering';
  document.body.classList.remove('view-globe');
  document.body.classList.add('view-map');
  backButton.hidden = true;
  controls.enabled = false;
  flight = null;
  setState(-1, provinceIdx);
  mapView.visible = true;
  mapView.scale.setScalar(0.001);
  globeView.visible = true;
  globeView.scale.setScalar(1);
  const province = provinceGroups[provinceIdx];
  const destination = provinceCameraPose(province);
  viewTransition = {
    kind: 'enter',
    elapsed: 0,
    duration: 2.1,
    toPos: destination.position,
    toTarget: destination.target,
    fromPos: camera.position.clone(),
    fromTarget: controls.target.clone(),
    provinceIdx,
  };
}

function returnToGlobe() {
  if (view !== 'map' || viewTransition) return;
  void playSfx('zoom');
  hideRouletteResult();
  rouletteSequenceActive = false;
  roulette.style.transition = 'none';
  roulette.style.transform = 'rotate(0deg)';
  view = 'leaving';
  document.body.classList.remove('view-map');
  document.body.classList.add('view-leaving');
  backButton.hidden = true;
  controls.enabled = false;
  flight = null;
  setState(-1, -1);
  globeView.visible = true;
  globeView.scale.setScalar(0.001);
  globeView.rotation.y = -vietnamLon;
  viewTransition = {
    kind: 'leave',
    phase: 0,
    elapsed: 0,
    duration: 1.6,
    fromPos: camera.position.clone(),
    fromTarget: controls.target.clone(),
  };
}

function selectProvince(provinceIdx, { preserveDistance = false, clearHover = false } = {}) {
  if (!Number.isInteger(provinceIdx) || provinceIdx < 0 || provinceIdx >= provinceGroups.length) return;
  void playSfx('select');
  if (view === 'globe') {
    enterMap(provinceIdx);
    return;
  }
  if (view !== 'map' || viewTransition) return;
  void playSfx('zoom');
  setState(coarsePointer || clearHover ? -1 : hovered, provinceIdx);
  const province = provinceGroups[provinceIdx];
  const destination = provinceCameraPose(province);
  if (preserveDistance) {
    const preferredDistance = cameraRange(province);
    const currentDistance = camera.position.distanceTo(controls.target);
    const distance = THREE.MathUtils.clamp(currentDistance, preferredDistance * 0.82, preferredDistance * 1.22);
    const direction = destination.position.clone().sub(destination.target).normalize();
    destination.position.copy(destination.target).addScaledVector(direction, distance);
  }
  flyTo(
    destination.position,
    destination.target,
    2.15,
    () => { void playSfx('content'); },
  );
}

const backButton = document.getElementById('back-button');
backButton.hidden = view !== 'map' || demoMode || filmMode;
backButton.addEventListener('click', returnToGlobe);

function drawProvinceThumbnail(province) {
  const canvas = document.getElementById('roulette-result-thumb');
  const ctx = canvas.getContext('2d');
  if (!ctx || !province.polys.length) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#17313a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const ring = province.polys.reduce((largest, candidate) => {
    const area = candidate.reduce((sum, point, i) => {
      const next = candidate[(i + 1) % candidate.length];
      return sum + point[0] * next[1] - next[0] * point[1];
    }, 0);
    return Math.abs(area) > largest.area ? { ring: candidate, area: Math.abs(area) } : largest;
  }, { ring: province.polys[0], area: -1 }).ring;
  const lons = ring.map((point) => point[0]), lats = ring.map((point) => point[1]);
  const minLon = Math.min(...lons), maxLon = Math.max(...lons);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const scale = Math.min(94 / Math.max(maxLon - minLon, .001), 62 / Math.max(maxLat - minLat, .001));
  ctx.beginPath();
  ring.forEach(([lon, lat], index) => {
    const x = 64 + (lon - (minLon + maxLon) / 2) * scale;
    const y = 48 - (lat - (minLat + maxLat) / 2) * scale;
    index ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.closePath(); ctx.fillStyle = '#8ecb9d'; ctx.fill();
  ctx.strokeStyle = '#e8d28b'; ctx.lineWidth = 2; ctx.stroke();
}

function showRouletteResult(index) {
  rouletteResultIndex = index;
  const province = PROVINCE_SHAPES[index];
  const content = CULTURAL_CONTENT[province.name];
  const result = document.getElementById('roulette-result');
  drawProvinceThumbnail(province);
  document.getElementById('roulette-result-name').textContent = content.name[language];
  const description = content.description[language];
  document.getElementById('roulette-result-description').textContent = description.length > 88
    ? `${description.slice(0, 85).trimEnd()}…` : description;
  result.setAttribute('aria-hidden', 'false');
  result.classList.remove('is-emphasized');
  result.classList.add('is-visible');
  window.requestAnimationFrame(() => result.classList.add('is-emphasized'));
}

function hideRouletteResult() {
  const result = document.getElementById('roulette-result');
  result.classList.remove('is-visible', 'is-emphasized');
  result.setAttribute('aria-hidden', 'true');
  rouletteResultIndex = -1;
  updateWheelLabels();
}

async function spinRoulette(restoreControls = null) {
  const button = spinButton;
  if (rouletteSequenceActive || shortcutSpinPending) return;
  const controlsToRestore = restoreControls ?? controls.enabled;
  if ((view !== 'globe' && view !== 'map') || viewTransition) {
    if (restoreControls !== null) controls.enabled = controlsToRestore;
    return;
  }
  const eligibleIndices = PROVINCE_SHAPES.flatMap((province, index) => (
    visitedProvinceIds.has(provinceIdFor(province)) ? [] : [index]
  ));
  if (!eligibleIndices.length) {
    controls.enabled = controlsToRestore;
    updateWheelLabels();
    return;
  }
  if (button.disabled) {
    controls.enabled = controlsToRestore;
    return;
  }
  const spinStartedInMap = view === 'map';
  const controlsWereEnabled = controlsToRestore;
  rouletteSequenceActive = true;
  // A repeat spin must reveal the working center, rather than leave the previous
  // destination covering it until the next result arrives.
  hideRouletteResult();
  let cancelled = false;
  cancelRoulette = () => { cancelled = true; cancelRoulette = null; rouletteSequenceActive = false; controls.enabled = controlsWereEnabled; setMusicPauseReason('roulette', false); updateWheelLabels(); };
  controls.enabled = false;
  flight = null;
  setMusicPauseReason('roulette', true);
  updateWheelLabels();
  await resumeAudio();
  if (cancelled) return;
  void playSfx('spin');
  const resultIndex = eligibleIndices[Math.floor(Math.random() * eligibleIndices.length)];
  const result = document.getElementById('wheel-result');
  result.textContent = pageText[language].spinning;
  const step = 360 / wheelButtons.length;
  const target = 360 * (5 + Math.floor(Math.random() * 3)) + (360 - (resultIndex + 0.5) * step);
  roulette.style.transition = reducedMotion ? 'none' : 'transform 6.2s cubic-bezier(.12,.72,.08,1)';
  roulette.style.transform = `rotate(${target}deg)`;
  await new Promise((resolve) => window.setTimeout(resolve, reducedMotion ? 50 : 6300));
  if (cancelled) return;
  roulette.style.transition = 'none';
  roulette.style.transform = `rotate(${target % 360}deg)`;
  wheelButtons.forEach((item, index) => item.classList.toggle('is-selected', index === resultIndex));
  result.textContent = `${pageText[language].selected}: ${CULTURAL_CONTENT[PROVINCE_SHAPES[resultIndex].name].name[language]}`;
  showRouletteResult(resultIndex);
  const provinceId = provinceIdFor(PROVINCE_SHAPES[resultIndex]);
  visitedProvinceIds.add(provinceId);
  unlockedProvinceIds.add(provinceId);
  saveVisitedProvinces();
  updateWheelLabels();
  setMusicPauseReason('roulette', false);
  await new Promise((resolve) => window.setTimeout(resolve, reducedMotion ? 150 : 2450));
  if (cancelled) return;
  cancelRoulette = null;
  document.getElementById('roulette-result').classList.remove('is-emphasized');
  rouletteSequenceActive = false;
  controls.enabled = controlsWereEnabled;
  updateWheelLabels();
  closeRouletteShortcut();
  selectProvince(resultIndex, {
    preserveDistance: spinStartedInMap,
    clearHover: true,
  });
}
spinButton.addEventListener('click', () => { if (!shortcutSpinPending) void spinRoulette(); });

function pickGlobeAt(clientX, clientY) {
  const point = new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(point, camera);
  const hits = raycaster.intersectObjects(globeProvinceMeshes, true);
  return hits.length ? hits[0].object.userData.provinceIdx ?? -1 : -1;
}

addEventListener('pointerdown', (e) => {
  if (e.target instanceof Element && e.target.closest('.ui-layer')) return;
  if (e.button !== 0) return;
  const downAt = [e.clientX, e.clientY];
  const onUp = (ue) => {
    removeEventListener('pointerup', onUp);
    if (rouletteSequenceActive || shortcutSpinPending || Math.hypot(ue.clientX - downAt[0], ue.clientY - downAt[1]) > 6) return; // là drag xoay
    if (demo) return;
    const idx = view === 'globe' ? pickGlobeAt(ue.clientX, ue.clientY) : pickAt(ue.clientX, ue.clientY);
    if (idx >= 0) selectProvince(idx);
    else if (view === 'map') {
      setState(coarsePointer ? -1 : hovered, -1);
      flyTo(HOME_POS.clone(), HOME_TARGET.clone());
    }
  };
  addEventListener('pointerup', onUp);
});

const rouletteDialog = document.getElementById('roulette-dialog'); setupModal(rouletteDialog);
const wheelPanel = document.getElementById('wheel-panel');
const wheelHome = document.createComment('wheel home'); wheelPanel.before(wheelHome);
let cancelRoulette = null, cancelShortcutPreparation = null;
function closeRouletteShortcut() { cancelShortcutPreparation?.(); cancelShortcutPreparation=null; cancelRoulette?.(); shortcutSpinPending = false; document.body.classList.remove('roulette-shortcut-open'); document.getElementById('roulette-launch').setAttribute('aria-expanded', 'false'); if (rouletteDialog.open) rouletteDialog.close(); }
rouletteDialog.addEventListener('close', () => { if(rouletteDialog.open)return; cancelShortcutPreparation?.(); cancelShortcutPreparation=null; cancelRoulette?.(); shortcutSpinPending = false; document.body.classList.remove('roulette-shortcut-open'); document.getElementById('roulette-launch').setAttribute('aria-expanded', 'false'); wheelHome.after(wheelPanel); });
document.getElementById('wheel-close').addEventListener('click', closeRouletteShortcut);
document.getElementById('roulette-launch').addEventListener('click', openRouletteShortcut);
let shortcutSpinPending = false;
function openRouletteShortcut() {
  if (document.body.classList.contains('finale-active') || demoMode || filmMode || rouletteSequenceActive || shortcutSpinPending) return;

  // Close any native modal first so the roulette cannot appear behind its backdrop.
  if (quizDialog.open) quizDialog.close();
  if (storyDialog.open) storyDialog.close();
  document.body.classList.add('roulette-shortcut-open');
  document.getElementById('roulette-launch').setAttribute('aria-expanded', 'true');
  rouletteDialog.appendChild(wheelPanel); openModal(rouletteDialog);
  shortcutSpinPending = true;
  let restoreControls = null;
  if ((view === 'globe' || view === 'map') && !viewTransition) {
    restoreControls = controls.enabled;
    controls.enabled = false;
    flight = null;
  }

  cancelShortcutPreparation = () => { shortcutSpinPending=false; if(restoreControls!==null)controls.enabled=restoreControls; };
  const prepareSpin = () => {
    if (!shortcutSpinPending) return;
    if (document.body.classList.contains('finale-active')) {
      shortcutSpinPending = false;
      if (restoreControls !== null) controls.enabled = restoreControls;
      closeRouletteShortcut();
      return;
    }
    if ((view === 'globe' || view === 'map') && !viewTransition) {
      if (restoreControls === null) {
        restoreControls = controls.enabled;
        controls.enabled = false;
        flight = null;
      }
      requestAnimationFrame(() => {
        if (!shortcutSpinPending) return;
        shortcutSpinPending = false;
        if (!document.body.classList.contains('roulette-shortcut-open') || document.body.classList.contains('finale-active')) {
          controls.enabled = restoreControls;
          return;
        }
        cancelShortcutPreparation=null;
        void spinRoulette(restoreControls);
      });
      return;
    }
    if (view === 'entering' || view === 'leaving' || view === 'map') requestAnimationFrame(prepareSpin);
    else {
      shortcutSpinPending = false;
      if (restoreControls !== null) controls.enabled = restoreControls;
      closeRouletteShortcut();
    }
  };
  requestAnimationFrame(prepareSpin);
}

addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const target = e.target;
  const isEditable = target instanceof HTMLElement
    && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  const key = e.key.toLowerCase();
  if (!isEditable && e.key.toLowerCase() === 's') {
    e.preventDefault();
    openRouletteShortcut();
    return;
  }
  if (!isEditable && (key === 'c' || key === 'f')) {
    if (document.body.classList.contains('finale-active') || demo || film || viewTransition
      || rouletteSequenceActive || shortcutSpinPending || quizDialog.open) return;

    // When switching an already-open story, keep its province. Otherwise use
    // the pinned province and leave the camera untouched.
    let provinceIndex = selected;
    if (storyDialog.open) {
      const provinceId = storyDialog.dataset.provinceId;
      provinceIndex = PROVINCE_SHAPES.findIndex((province) => provinceIdFor(province) === provinceId);
    }
    if (provinceIndex < 0) return;

    const province = PROVINCE_SHAPES[provinceIndex];
    if (!province) return;
    if (selected !== provinceIndex || currentProvince !== provinceGroups[provinceIndex].data) {
      setState(-1, provinceIndex);
    }
    (key === 'c' ? exploreCultureButton : discoverCuisineButton).click();
    return;
  }
  if (e.key !== 'Escape' || demo || film || viewTransition || rouletteSequenceActive) return;
  if (storyDialog.open) {
    storyDialog.close();
    return;
  }
  if (quizDialog.open) {
    quizDialog.close();
    return;
  }
  if (document.body.classList.contains('roulette-shortcut-open')) {
    closeRouletteShortcut();
    return;
  }
  if (view === 'map') returnToGlobe();
});

// ── Chế độ demo: tour tự động Bắc → Nam (?demo=1) ────────────
// Mỗi điểm dừng: bay tới địa danh, dừng ngắm với camera trôi nhẹ quanh mục tiêu.
// MỘT góc nhìn cố định cho mọi điểm dừng — không xoay
const DEMO_OFF = [11.5, 18, 20.5];
const DEMO_STOPS = [
  { name: 'Hà Nội',          off: DEMO_OFF, dwell: 2.6 },
  { name: 'Quảng Ninh',      off: DEMO_OFF, dwell: 2.6 },
  { name: 'Đà Nẵng',         off: DEMO_OFF, dwell: 2.8 },
  { name: 'Huế',             off: DEMO_OFF, dwell: 2.4 },
  // Biển Đông: hai quần đảo thiêng liêng của Tổ quốc
  { sea: true, pos: [61, 19, 19],  tgt: [50, 1, -2],  dwell: 2.6 },
  { sea: true, pos: [83, 19, 76],  tgt: [72, 1, 55],  dwell: 2.6 },
  { name: 'TP. Hồ Chí Minh', off: DEMO_OFF, dwell: 2.6 },
  { name: 'Đồng Tháp',       off: DEMO_OFF, dwell: 2.4 },
  { name: 'Cà Mau',          off: DEMO_OFF, dwell: 2.6 },
];
let demo = null;
if (demoMode) {
  demo = { i: -1, phase: 'intro', timer: 1.2 };
  controls.enabled = false;
  document.getElementById('hint').style.display = 'none';
}

function demoStep(dt) {
  if (!demo) return;
  demo.timer -= dt;
  if (demo.phase === 'intro') {
    if (introT >= 1 && demo.timer <= 0) nextDemoStop();
    return;
  }
  if (demo.phase === 'fly') {
    if (!flight) { demo.phase = 'dwell'; demo.timer = demo.i < DEMO_STOPS.length ? DEMO_STOPS[demo.i].dwell : 6; }
    return;
  }
  if (demo.phase === 'dwell') {
    // đứng yên hoàn toàn — không orbit, không trôi
    if (demo.timer <= 0) {
      if (demo.i >= DEMO_STOPS.length) { // hết outro — trả lại điều khiển
        demo = null;
        controls.enabled = true;
        document.getElementById('hint').style.display = '';
        return;
      }
      nextDemoStop();
    }
  }
}

function nextDemoStop() {
  demo.i++;
  demo.phase = 'fly';
  if (demo.i < DEMO_STOPS.length) {
    const stop = DEMO_STOPS[demo.i];
    if (stop.sea) {
      setHovered(-1);
      flyTo(new THREE.Vector3(...stop.pos), new THREE.Vector3(...stop.tgt), 2.1);
      return;
    }
    const idx = PROVINCE_SHAPES.findIndex((p) => p.name === stop.name);
    setHovered(idx);
    const c = provinceGroups[idx].centroid;
    flyTo(
      new THREE.Vector3(c.x + stop.off[0], stop.off[1], c.z + stop.off[2]),
      new THREE.Vector3(c.x, 2.6, c.z),
      1.9
    );
  } else {
    // outro: thả tay, kéo về toàn cảnh đất nước
    setHovered(-1);
    flyTo(new THREE.Vector3(-24, 150, 130), new THREE.Vector3(4, 0, 4), 3.2);
  }
}

// ── Vòng lặp ─────────────────────────────────────────────────
const clock = new THREE.Clock();
let introT = initialView === 'globe' || reducedMotion ? 1 : 0;

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const backOut = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);

let worldRaf = 0, worldNeedsResize = false;
let economyWorld = false, qualitySampleTime = 0, qualitySamples = 0;
function worldIsActive() {
  return !document.hidden && !document.body.classList.contains('finale-active') && !storyDialog.open && !quizDialog.open;
}
function reconcileWorld() {
  cancelAnimationFrame(worldRaf); worldRaf = 0;
  qualitySampleTime = 0; qualitySamples = 0;
  clock.getDelta();
  if (worldIsActive()) worldRaf = requestAnimationFrame(animate);
}
for (const dialog of [storyDialog, quizDialog]) dialog.addEventListener('toggle', reconcileWorld);
document.addEventListener('visibilitychange', reconcileWorld);
motionPreference.addEventListener('change', event => {
  reducedMotion = event.matches;
  controls.enableDamping = !reducedMotion;
  if (reducedMotion) for (const element of [cardScroll, culturePane, cuisinePane]) surfaceAnimations.get(element)?.cancel();
  reconcileWorld();
});
function animate() {
  worldRaf = 0;
  if (!worldIsActive()) return;
  worldRaf = requestAnimationFrame(animate);
  if(worldNeedsResize){renderer.setSize(innerWidth,innerHeight);worldNeedsResize=false;}
  const elapsed = clock.getDelta();
  const dt = Math.min(elapsed, 0.05);
  const t = clock.elapsedTime;
  // A single bounded downgrade avoids sustained work on constrained GPUs.
  // Reading panels and hidden tabs reset the sample so their pauses don't count.
  if (!economyWorld && elapsed < 1) {
    qualitySampleTime += elapsed;
    if (++qualitySamples === 8) {
      if (qualitySampleTime / qualitySamples > .07) {
        economyWorld = true;
        document.body.classList.add('world-economy');
        if (renderer.getPixelRatio() > 1) renderer.setPixelRatio(1);
        if (key.shadow.mapSize.x > 1024) {
          key.shadow.mapSize.setScalar(1024);
          key.shadow.map?.dispose(); key.shadow.map = null;
          renderer.shadowMap.needsUpdate = true;
        }
      }
      qualitySampleTime = 0; qualitySamples = 0;
    }
  }

  // Màn mở đầu: camera hạ xuống từ trên cao
  if (introT < 1) {
    introT = Math.min(introT + dt / 2.6, 1);
    const k = easeInOut(introT);
    camera.position.lerpVectors(new THREE.Vector3(0, 300, 30), HOME_POS, k);
  }

  if (viewTransition) {
    const transition = viewTransition;
    // Navigation uses elapsed time, so a slow frame cannot stretch a two-second
    // trip into a long wait. The existing route, easing and camera range stay intact.
    transition.elapsed += elapsed;
    const progress = Math.min(transition.elapsed / transition.duration, 1);

    if (transition.kind === 'enter') {
      // One direct flight from the globe to this region's computed final pose.
      // Ease-out covers the long approach quickly and reserves deceleration for landing.
      const travel = 1 - Math.pow(1 - progress, 3);
      camera.position.lerpVectors(transition.fromPos, transition.toPos, travel);
      controls.target.lerpVectors(transition.fromTarget, transition.toTarget, travel);
      mapView.scale.setScalar(0.001 + 0.999 * travel);
      globeView.scale.setScalar(1 - 0.999 * travel);
      document.body.classList.add('view-travelling');
      document.body.style.setProperty('--travel-cloud-opacity', String(Math.sin(progress * Math.PI) * 0.3));
      if (progress >= 1) {
        camera.position.copy(transition.toPos); controls.target.copy(transition.toTarget);
        view = 'map'; viewTransition = null;
        document.body.classList.remove('view-travelling');
        document.body.style.removeProperty('--travel-cloud-opacity');
        globeView.visible = false; globeView.scale.setScalar(1); mapView.scale.setScalar(1);
        controls.enabled = true; backButton.hidden = false;
        void playSfx('content');
      }
    } else {
      camera.position.lerpVectors(transition.fromPos, GLOBE_POS, progress);
      controls.target.lerpVectors(transition.fromTarget, GLOBE_TARGET, progress);
      mapView.scale.setScalar(1 - 0.999 * progress);
      globeView.scale.setScalar(0.001 + 0.999 * progress);
      if (transition.elapsed >= transition.duration) {
        camera.position.copy(GLOBE_POS);
        controls.target.copy(GLOBE_TARGET);
        view = 'globe';
        viewTransition = null;
        mapView.visible = false;
        mapView.scale.setScalar(1);
        globeView.scale.setScalar(1);
        document.body.classList.remove('view-map');
        document.body.classList.remove('view-leaving');
        document.body.classList.add('view-globe');
        document.body.classList.remove('view-travelling');
        document.body.style.removeProperty('--travel-cloud-opacity');
        hideRouletteResult();
        wheelButtons.forEach((item) => item.classList.remove('is-selected'));
        controls.enabled = true;
      }
    }
  }

  // Chuyến bay tới tỉnh
  if (flight && !viewTransition) {
    flight.t += elapsed / flight.dur;
    const k = easeInOut(Math.min(flight.t, 1));
    camera.position.lerpVectors(flight.fromPos, flight.toPos, k);
    controls.target.lerpVectors(flight.fromTgt, flight.toTgt, k);
    if (flight.t >= 1) {
      const onComplete = flight.onComplete;
      flight = null;
      if (onComplete) onComplete();
    }
  }

  // Sóng biển
  if (!reducedMotion && mapView.visible) {
    const posAttr = seaGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = seaBase[i * 3], y = seaBase[i * 3 + 1];
      posAttr.array[i * 3 + 2] = Math.sin(x * 0.045 + t * 0.7) * Math.cos(y * 0.05 + t * 0.5) * 0.45;
    }
    posAttr.needsUpdate = true;
  }

  if (film) film.step(dt);
  demoStep(dt);
  if (!reducedMotion && (view === 'globe' || view === 'entering')) globeView.rotation.y += dt * 0.028;
  explorationSky.stars.visible = globeView.visible;
  if (explorationSky.stars.visible) explorationSky.update(t, reducedMotion);

  // Hover raycast — chỉ trên thiết bị có con trỏ thật; cảm ứng dùng chạm
  if (view === 'map' && !coarsePointer && !pointerOverUi && !demo && !film && introT >= 0.98 && !flight && !viewTransition) {
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    let idx = hits.length ? hits[0].object.userData.provinceIdx : -1;
    // Hysteresis: ở biên hai tỉnh (bevel chồng nhau) giữ nguyên tỉnh đang
    // hover nếu nó vẫn trúng ray gần như cùng khoảng cách — tránh nhấp nháy.
    if (
      hovered >= 0 &&
      hits.some((h) => h.object.userData.provinceIdx === hovered && h.distance - hits[0].distance < 1.2)
    ) {
      idx = hovered;
    }
    setState(idx, selected);
  }

  // Nâng tỉnh + phát sáng
  for (const pg of provinceGroups) {
    const ty = pg.targetY ?? 0;
    pg.group.position.y += (ty - pg.group.position.y) * (reducedMotion ? 1 : Math.min(dt * 9, 1));
    const te = pg.targetEmissive ?? 0;
    pg.topMat.emissiveIntensity += (te - pg.topMat.emissiveIntensity) * Math.min(dt * 8, 1);

    // Sinh khí cho địa danh đang hiển thị: cờ phất, thuyền bập bềnh, đèn quét…
    if (!reducedMotion && mapView.visible && pg.landmark?.visible) animateLandmark(pg.landmark, t);

    // Địa danh mọc lên / thu lại
    if (pg.landmark && pg.landmarkAnim) {
      const a = pg.landmarkAnim;
      a.t = Math.min(a.t + elapsed / 0.6, 1);
      if (a.show) {
        const s = reducedMotion ? 1 : backOut(a.t);
        pg.landmark.scale.setScalar(Math.max(s, 0.001));
        pg.landmark.position.y = pg.centroid.y + pg.group.position.y;
        pg.landmark.rotation.y = reducedMotion ? 0 : Math.sin(t * 0.4) * 0.08;
      } else {
        const s = reducedMotion ? 0 : 1 - easeOutCubic(a.t);
        pg.landmark.scale.setScalar(Math.max(s, 0.001));
        if (a.t >= 1) pg.landmark.visible = false;
      }
    }
  }

  // Hạt sáng trôi
  if (dust) dust.visible = !reducedMotion;
  if (dust && mapView.visible && !reducedMotion) {
    dust.rotation.y = t * 0.008;
    dust.position.y = Math.sin(t * 0.3) * 0.8;
  }

  if (!rouletteSequenceActive && !shortcutSpinPending) controls.update();
  if (!finale) renderer.render(scene, camera);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if(!worldIsActive())worldNeedsResize=true;
  else renderer.setSize(innerWidth, innerHeight);
});

// Phim 55 ngày đêm
let film = null;
if (filmMode) {
  introT = 1;
  film = createFilm({
    scene, camera, controls, provinceGroups, PROVINCE_SHAPES, px, pz, DEPTH,
    renderer, sea: seaMat,
    lights: { key, hemi, rim },
  });
  film.start();
}
setLanguage(language);
document.getElementById('loader').classList.add('done');
window.__dbg = () => ({ introT, hovered, selected, view, reducedMotion, economyWorld, globeAngle: globeView.rotation.y, cameraDistance: camera.position.distanceTo(controls.target), demoActive: !!demo, frame: renderer.info.render.frame });
window.__buildAll = () =>
  provinceGroups
    .map((pg) => {
      try { ensureLandmark(pg); return null; }
      catch (e) { return pg.data.name + ': ' + e.message; }
    })
    .filter(Boolean);
animate();

// Fetch/decode baked artwork after the initial scene is interactive. No extra
// WebGL renderer is allocated until Finale is opened.
const warmFinale = () => { void prepareFinale().catch(error=>console.warn('Finale preparation will retry on launch:',error)); };
if (globalThis.scheduler?.postTask) scheduler.postTask(warmFinale,{priority:'background'});
else setTimeout(warmFinale,0);
document.getElementById('finale-launch').addEventListener('pointerenter',warmFinale,{once:true});
document.getElementById('finale-launch').addEventListener('focus',warmFinale,{once:true});
