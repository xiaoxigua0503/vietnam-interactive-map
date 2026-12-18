import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { PROVINCE_SHAPES } from './province-shapes.js';
import { LANDMARKS, animateLandmark, disposeLandmark } from './landmarks.js';
import { CULTURAL_CONTENT } from './culture-data.js';
import { PROVINCE_STORIES } from './province-stories.js';
import { PROVINCE_QUIZ } from './data/province-quiz.js';
import { createFinale, prepareFinale, FINALE_MUSIC_URL } from './finale.js';
import { openModal, setupModal } from './modal-ui.js';
import { renderImageSlot, renderCulture, renderCuisineItems } from './story-media.js';
import { createGalaxyWorld } from './galaxy-world.js';
import { createDioramaStage, frameLandmark } from './diorama-stage.js';
import { createJourneyStream } from './journey-transition.js';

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
// Legacy geographic datasets remain the canonical province IDs, never render geometry.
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
scene.background = new THREE.Color('#050d16');
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, .2, 900);
scene.add(camera);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = !reducedMotion; controls.dampingFactor = .06;
controls.minDistance = 8; controls.maxDistance = 160;
controls.minPolarAngle = .45; controls.maxPolarAngle = 1.15;
controls.enablePan = false; controls.enabled = false;
let view = 'globe', viewTransition = null;
document.body.classList.add('view-globe', 'galaxy-experience');
const galaxy = createGalaxyWorld(compactWorld);
const globeView = galaxy.group; // Internal navigation state retained for modal/roulette compatibility.
scene.add(globeView);camera.add(galaxy.backdrop);
const stream = createJourneyStream(camera,compactWorld);
function galaxyPose() {
  const mobile=innerWidth<=700;
  const region=mobile?{left:22,right:innerWidth-22,top:135,bottom:innerHeight-255}:{left:Math.min(365,innerWidth*.28),right:innerWidth-65,top:120,bottom:innerHeight-125};
  const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  const distance=Math.max(50/(tan*camera.aspect*((region.right-region.left)/innerWidth)),31/(tan*((region.bottom-region.top)/innerHeight)))+12;
  return {position:new THREE.Vector3(0,0,distance),target:new THREE.Vector3(),region,distance};
}
function setProjectionRegion(region,blend=1) {
  camera.setViewOffset(innerWidth,innerHeight,(innerWidth/2-(region.left+region.right)/2)*blend,(innerHeight/2-(region.top+region.bottom)/2)*blend,innerWidth,innerHeight);
}
let homePose=galaxyPose();camera.position.copy(homePose.position);controls.target.copy(homePose.target);setProjectionRegion(homePose.region);camera.lookAt(controls.target);
// ── Ánh sáng ─────────────────────────────────────────────────
const hemi = new THREE.HemisphereLight('#9abdb5', '#182324', 1.6);
scene.add(hemi);

const key = new THREE.DirectionalLight('#ffd9a0', 2.4);
key.position.set(25, 38, 25);
key.castShadow = true;
key.shadow.mapSize.setScalar(compactWorld ? 1024 : 2048);
key.shadow.camera.left = -24;
key.shadow.camera.right = 24;
key.shadow.camera.top = 24;
key.shadow.camera.bottom = -24;
key.shadow.camera.far = 420;
key.shadow.bias = -0.0004;
scene.add(key);

const rim = new THREE.DirectionalLight('#6aafa6', 1.5);
rim.position.set(-80, 60, -90);
scene.add(rim);

// One reusable stage; only a small LRU of original landmarks is retained.
const mapView = new THREE.Group(); mapView.visible=false; mapView.name='Active cultural diorama';scene.add(mapView);
const stage=createDioramaStage(compactWorld);mapView.add(stage.group);
const provinceGroups=PROVINCE_SHAPES.map(data=>({data,centroid:new THREE.Vector3(),landmark:null,landmarkAnim:null}));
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
    eyebrow: '越南文化星河',
    tagline: '触碰一方风土，点亮一颗星辰。',
    province: '省',
    city: '中央直辖市',
    culture: '文化亮点',
    map: '在 Google 地图中查看',
    hint: '轻触星辰，开启旅程 · S 转盘 · C 文化 · F 美食',
    wheelTitle: '选择一处目的地',
    wheelKicker: '你的越南之旅',
    wheelHelp: '选择省份 · 用 ← → 切换 · 或让转盘带你出发。',
    journeyProgress: '已点亮',
    journeyComplete: '已探索全部 34 个省市！', resetJourney: '重置转盘', confirmReset: '重置转盘并清除已探索的 34 省市进度？',
    finaleLabel: '铜鼓终章', finaleLaunch: '打开东山铜鼓终章',
    cuisineEmpty: '活动资料中暂无美食图片。', viewImage: '查看完整图片', closeImage: '关闭图片', imageTitle: '美食图片',
    imageEmpty: '活动资料中暂无图片。', chooseVideo: '选择介绍视频', cultureImagesEmpty: '活动资料中暂无文化图片。', cultureImagesTitle: '文化图片',
    storyTab: '文化', cuisineTab: '美食', storyNavigation: '省市内容', explorationActions: '探索',
    quizLabel: '小测验', quizTitle: '你有多了解越南？', quizKicker: 'CHẠM VIỆT · 文化小测验', quizClose: '关闭测验',
    quizUnlocked: '省市已解锁', quizQuestions: '道题', quizEmptyTitle: '下一站，等你发现', quizEmptyCopy: '转动转盘，解锁目的地的问题，再回来试一试。', quizStart: '转动转盘，解锁问题',
    quizCorrect: '答对了！', quizCorrection: '正确答案', quizPrevious: '← 上一题', quizNext: '下一题 →',
    spin: '随机选择', spinShort: '出发',
    back: '返回星河',
    music: '音乐',
    sfx: '音效',
    spinning: '正在为你选择…',
    selected: '为你选中',
    exploreCulture: '探索文化', cuisine: '发现美食', closeStory: '关闭', cultureStory: '文化故事', foodStory: '美食故事',
    importance: '文化传承与地方意义', sourceReview: '编辑内容待来源核验', partialReview: '已找到参考来源；故事和媒体仍待核验',
    culturePending: '此文化主题来自初始编辑清单。来源核验及故事撰写尚在进行中。',
    significancePending: '完成来源核验后，我们会在这里介绍它与地方文化传承的联系。',
    mediaLoading: '正在加载媒体…', imageFailed: '图片暂时无法加载。您仍可查看下方内容和来源。', videoFailed: '视频暂时无法播放，请打开来源查看。', openYouTube: '在 YouTube 中打开', videoUnavailable: '视频无法播放？',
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
    eyebrow: 'TINH HÀ VĂN HÓA · VIỆT NAM',
    tagline: 'Chạm một miền, sáng một vì sao.',
    province: 'Tỉnh',
    city: 'Thành phố trực thuộc Trung ương',
    culture: 'NÉT VĂN HÓA NỔI BẬT',
    map: 'Mở địa điểm trên Google Maps',
    hint: 'Chạm một vì sao để khởi hành · S vòng quay · C văn hóa · F ẩm thực',
    wheelTitle: 'Chọn một điểm chạm',
    wheelKicker: 'HÀNH TRÌNH CỦA BẠN',
    wheelHelp: 'Chọn tên tỉnh · dùng phím ← → · hoặc để vòng quay dẫn lối.',
    journeyProgress: 'Đã chạm',
    journeyComplete: 'Đã khám phá đủ 34 tỉnh thành!', resetJourney: 'Reset vòng quay', confirmReset: 'Đặt lại vòng quay và xóa tiến trình 34 tỉnh thành đã khám phá?',
    finaleLabel: 'Trống đồng', finaleLaunch: 'Mở trống đồng Đông Sơn',
    cuisineEmpty: 'Chưa có ảnh ẩm thực trong tư liệu chương trình.', viewImage: 'Xem ảnh đầy đủ', closeImage: 'Đóng ảnh', imageTitle: 'Hình ảnh ẩm thực',
    imageEmpty: 'Chưa có ảnh trong tư liệu chương trình.', chooseVideo: 'Chọn video giới thiệu', cultureImagesEmpty: 'Chưa có ảnh văn hóa trong tư liệu chương trình.', cultureImagesTitle: 'Hình ảnh văn hóa',
    storyTab: 'Văn hóa', cuisineTab: 'Ẩm thực', storyNavigation: 'Nội dung tỉnh', explorationActions: 'Khám phá',
    quizLabel: 'Thử tài', quizTitle: 'Bạn hiểu Việt Nam đến đâu?', quizKicker: 'CHẠM VIỆT · KÝ ỨC VĂN HÓA', quizClose: 'Đóng thử tài',
    quizUnlocked: 'tỉnh đã mở khóa', quizQuestions: 'câu hỏi', quizEmptyTitle: 'Một điểm chạm, một điều mới', quizEmptyCopy: 'Để vòng quay dẫn bạn đến một tỉnh thành, rồi trở lại đây thử tài nhé.', quizStart: 'Quay để mở câu hỏi',
    quizCorrect: 'Chính xác!', quizCorrection: 'Đáp án đúng', quizPrevious: '← Trước', quizNext: 'Tiếp →',
    spin: 'Quay chọn ngẫu nhiên', spinShort: 'Quay',
    back: 'Về tinh hà',
    music: 'Nhạc',
    sfx: 'Hiệu ứng',
    spinning: 'Đang quay chọn…',
    selected: 'Điểm dừng dành cho bạn',
    exploreCulture: 'Khám phá văn hóa', cuisine: 'Khám phá ẩm thực', closeStory: 'Đóng', cultureStory: 'Chuyện văn hóa', foodStory: 'Chuyện món ngon',
    importance: 'Di sản và ý nghĩa với địa phương', sourceReview: 'Nội dung chờ xác minh nguồn', partialReview: 'Đã tìm thấy nguồn tham khảo; nội dung và tư liệu vẫn cần kiểm chứng',
    culturePending: 'Chủ đề này thuộc danh sách biên tập ban đầu. Phần xác minh nguồn và biên soạn câu chuyện đang được thực hiện.',
    significancePending: 'Mối liên hệ với di sản địa phương sẽ được bổ sung sau khi hoàn tất xác minh nguồn.',
    mediaLoading: 'Đang tải nội dung…', imageFailed: 'Không tải được ảnh. Bạn vẫn có thể xem nội dung và nguồn bên dưới.', videoFailed: 'Không thể phát video lúc này. Vui lòng mở nguồn để xem.', openYouTube: 'Mở trên YouTube', videoUnavailable: 'Không xem được video?',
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
const starLayer = document.getElementById('galaxy-stars');
const preview = document.getElementById('star-preview');
const destinationDialog = document.getElementById('destinations-dialog');
setupModal(destinationDialog);
let focusedStar = -1,
  pointerParallax = new THREE.Vector2();
function focusDestination(index) {
  focusedStar = index;
  galaxy.focus(index);
  if (index < 0) {
    preview.hidden = true;
    return;
  }
  const p = PROVINCE_SHAPES[index],
    story = PROVINCE_STORIES[p.name],
    name = CULTURAL_CONTENT[p.name].name[language];
  preview.querySelector('img').src = story.culture.images[0].image.url;
  preview.querySelector('img').alt = name;
  preview.querySelector('strong').textContent = name;
  preview.querySelector('span').textContent =
    language === 'vi' ? 'Chạm để khởi hành' : '轻触，开启旅程';
  preview.hidden = false;
}
const destinationButtons = PROVINCE_SHAPES.map((p, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'destination-star';
  button.dataset.destinationIndex = index;
  button.setAttribute('tabindex', index === 0 ? '0' : '-1');
  button.addEventListener('pointerenter', () => focusDestination(index));
  button.addEventListener('pointerleave', () => {
    if (document.activeElement !== button) focusDestination(-1);
  });
  button.addEventListener('focus', () => {
    destinationButtons.forEach((b, i) => (b.tabIndex = i === index ? 0 : -1));
    focusDestination(index);
  });
  button.addEventListener('blur', () => focusDestination(-1));
  button.addEventListener('click', () => selectProvince(index));
  button.addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? 33
          : (index + (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : 33)) % 34;
    destinationButtons[next].focus();
  });
  starLayer.append(button);
  return button;
});
const destinationList = PROVINCE_SHAPES.map((p, index) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.listDestination = index;
  b.addEventListener('click', () => {
    destinationDialog.close();
    selectProvince(index);
  });
  document.getElementById('destination-list').append(b);
  return b;
});
document
  .getElementById('destinations-launch')
  .addEventListener('click', () => openModal(destinationDialog));
document
  .getElementById('destinations-close')
  .addEventListener('click', () => destinationDialog.close());
function projectDestinations() {
  const show = view === 'globe' && !viewTransition;
  starLayer.hidden = !show;
  if (!show) {
    preview.hidden = true;
    return;
  }
  globeView.updateMatrixWorld(true);
  camera.updateMatrixWorld();
  destinationButtons.forEach((b, i) => {
    const p = galaxy.positions[i].clone().applyMatrix4(globeView.matrixWorld).project(camera);
    const x = ((p.x + 1) * innerWidth) / 2,
      y = ((1 - p.y) * innerHeight) / 2;
    b.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
    b.hidden = p.z > 1 || p.z < -1;
    if (i === focusedStar) {
      preview.style.left = `${Math.max(14, Math.min(innerWidth - 234, x + 22))}px`;
      preview.style.top = `${Math.max(90, Math.min(innerHeight - 200, y - 90))}px`;
    }
  });
}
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
  document.getElementById('galaxy-progress').textContent = language==='vi'?`Đã chạm ${String(count).padStart(2,'0')} / 34 miền`:`已点亮 ${String(count).padStart(2,'0')} / 34 片风土`;
  document.getElementById('diorama-progress').textContent=document.getElementById('galaxy-progress').textContent;
  galaxy.setVisited([...visitedProvinceIds].map(id=>PROVINCE_SHAPES.findIndex(p=>provinceIdFor(p)===id)));
  destinationButtons.forEach((b,i)=>b.classList.toggle('is-visited',visitedProvinceIds.has(provinceIdFor(PROVINCE_SHAPES[i]))));
  document.getElementById('wheel-count').setAttribute('aria-label', `${pageText[language].journeyProgress}: ${count} / 34`);
  const progress = document.getElementById('journey-progress');
  progress.setAttribute('aria-label', pageText[language].journeyProgress);
  progress.setAttribute('aria-valuenow', String(count));
  progress.style.setProperty('--journey-progress', count / PROVINCE_SHAPES.length);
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
const BACKGROUND_MUSIC_URL = new URL('./public/bgmusic.mp3', import.meta.url).href;
const backgroundMusic = new Audio();
backgroundMusic.loop = true;
backgroundMusic.preload = 'auto';
backgroundMusic.src = BACKGROUND_MUSIC_URL;
// Add an optional looped track at this path, or change it to your chosen asset.
const QUIZ_MUSIC_URL = new URL('./public/quizmusic.mp3', import.meta.url).href;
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

// Stars, roulette and quiz share the persisted canonical journey IDs.
const unlockedProvinceIds = visitedProvinceIds; // One persisted journey source for stars, roulette and quiz.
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
  quizProgress.textContent = `${unlockedProvinceIds.size} / ${PROVINCE_SHAPES.length} ${text.quizUnlocked} · ${unlocked.length} ${text.quizQuestions}`;
  quizDialog.dataset.state = unlocked.length ? 'questions' : 'empty';
  if (!unlocked.length) {
    quizContent.innerHTML = `<div class="quiz-empty"><span class="quiz-empty-mark" aria-hidden="true">✧</span><h3>${text.quizEmptyTitle}</h3><p>${text.quizEmptyCopy}</p><button class="quiz-start" type="button">${text.quizStart}<span aria-hidden="true">↗</span></button></div>`;
    quizContent.querySelector('.quiz-start').addEventListener('click', openRouletteShortcut);
    return;
  }
  quizIndex = Math.min(quizIndex, unlocked.length - 1);
  const item = unlocked[quizIndex];
  const name = CULTURAL_CONTENT[item.provinceId]?.name[language] ?? item.provinceId;
  const questionId = item.id || item.provinceId;
  const submitted = quizAnswers.has(questionId);
  const correctAnswer = quizAnswers.get(questionId) === item.correctAnswer;
  const newQuestion = quizContent.dataset.questionId !== questionId;
  quizContent.dataset.questionId = questionId;
  quizContent.dataset.provinceId = item.provinceId;
  quizContent.classList.toggle('is-new-question', newQuestion);
  quizContent.innerHTML = `<article class="quiz-question"><p class="quiz-province">${escapeQuizText(name)}</p><h3>${escapeQuizText(quizText(item.question))}</h3><div class="quiz-options">${Object.entries(item.options).map(([letter, value]) => {
    const correct = submitted && letter === item.correctAnswer;
    const wrong = submitted && quizAnswers.get(questionId) === letter && !correct;
    return `<button type="button" class="quiz-option${correct ? ' is-correct' : ''}${wrong ? ' is-wrong' : ''}" data-answer="${escapeQuizText(letter)}" ${submitted ? 'disabled' : ''}><b>${escapeQuizText(letter)}</b><span>${escapeQuizText(quizText(value))}</span>${correct || wrong ? `<i aria-hidden="true">${correct ? '✓' : '×'}</i>` : ''}</button>`;
  }).join('')}</div>${submitted ? `<p class="quiz-feedback" tabindex="-1" data-correct="${correctAnswer}"><span class="quiz-feedback-mark" aria-hidden="true">${correctAnswer ? '✓' : '↗'}</span>${correctAnswer ? text.quizCorrect : `${text.quizCorrection}: ${escapeQuizText(item.correctAnswer)} · ${escapeQuizText(quizText(item.options[item.correctAnswer]))}`}</p>` : ''}<nav class="quiz-nav">${quizIndex ? `<button type="button" data-quiz-nav="prev">${text.quizPrevious}</button>` : '<span></span>'}${quizIndex < unlocked.length - 1 ? `<button type="button" data-quiz-nav="next">${text.quizNext}</button>` : ''}</nav></article>`;
  quizContent.querySelectorAll('[data-answer]').forEach((button) => button.addEventListener('click', () => {
    const answer = button.dataset.answer;
    quizAnswers.set(questionId, answer);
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
    cardMedia.push(renderImageSlot(item.image, { host: button, field: `${item.mediaConfigPath}.${kind === 'cuisine' ? 'cuisineItems[0].image' : 'cultureImage'}`, text: copy, language, compact: true }));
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
  document.getElementById('story-close').setAttribute('aria-label', text.closeStory);
  for (const button of document.querySelectorAll('[data-story-kind]')) {
    button.setAttribute('aria-pressed', String(button.dataset.storyKind === kind));
    button.querySelector('span').textContent = button.dataset.storyKind === 'culture' ? text.storyTab : text.cuisineTab;
  }
  document.querySelector('.story-switch').setAttribute('aria-label', text.storyNavigation);

  if (isCulture) {
    cleanStoryMedia = renderCulture(item, {
      heading: document.getElementById('culture-heading'),
      video: document.getElementById('culture-media'),
      description: document.getElementById('culture-description'), text, language,
    });
  } else {
    cleanStoryMedia = renderCuisineItems(item.items, { host: document.getElementById('cuisine-items'), text, language });
  }
  if (!storyDialog.open) {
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

storyDialog.addEventListener('close', () => { if(storyDialog.open)return; cleanStoryMedia(); });
for (const button of document.querySelectorAll('[data-story-language]')) {
  button.addEventListener('click', () => setLanguage(button.dataset.storyLanguage));
}

function setLanguage(nextLanguage) {
  language = nextLanguage;
  document.getElementById('galaxy-title').innerHTML=language==='vi'?'34 miền<span>Một dải ngân hà</span>':'34片风土<span>一道星河</span>';
  document.getElementById('galaxy-copy').textContent=language==='vi'?'Mỗi miền đất, một ký ức. Mỗi điểm chạm, một vì sao trong tinh hà văn hóa Việt Nam.':'一方风土，一段记忆。每一次触碰，都点亮越南文化星河中的一颗星辰。';
  document.getElementById('destinations-label').textContent=language==='vi'?'34 điểm đến':'34个目的地';
  document.getElementById('roulette-label').textContent=language==='vi'?'Để tinh hà dẫn lối':'让星河指引';
  document.getElementById('destination-title').textContent=language==='vi'?'Bạn muốn chạm miền nào?':'你想探索哪一方风土？';
  destinationButtons.forEach((b,i)=>b.setAttribute('aria-label',CULTURAL_CONTENT[PROVINCE_SHAPES[i].name].name[language]));
  destinationList.forEach((b,i)=>{b.textContent=CULTURAL_CONTENT[PROVINCE_SHAPES[i].name].name[language];b.setAttribute('aria-label',b.textContent);});
  if(focusedStar>=0)focusDestination(focusedStar);
  document.getElementById('journey-name').textContent=currentProvince?CULTURAL_CONTENT[currentProvince.name].name[language]:'';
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
// Frame the exhibition plinth and the actual normalized landmark, never terrain.
function provinceSceneBounds(province) {
  const model=ensureLandmark(province),saved=model.scale.clone();model.scale.setScalar(1.11);model.updateWorldMatrix(true,true);
  const box=new THREE.Box3().setFromObject(model).applyMatrix4(mapView.matrixWorld.clone().invert());
  model.scale.copy(saved);model.updateWorldMatrix(true,true);
  return box.union(stage.bounds());
}
function provinceViewport() {
  const margin = 24;
  const rect = card.getBoundingClientRect();
  // Entrance animation translates the card; frame against its settled layout.
  const cardTransform = getComputedStyle(card).transform;
  const cardTranslateY = cardTransform === 'none' ? 0 : new DOMMatrixReadOnly(cardTransform).m42;
  const masthead = document.querySelector('.masthead').getBoundingClientRect();
  const audio = document.querySelector('.audio-controls').getBoundingClientRect();
  const actions = document.querySelector('.exploration-actions').getBoundingClientRect();
  // Back is hidden during entry, but its final footprint still reserves space.
  const backHidden = backButton.hidden;
  backButton.hidden = false;
  const back = backButton.getBoundingClientRect();
  backButton.hidden = backHidden;
  const besideRight = innerWidth - 54;
  const aboveCard = innerWidth <= 700 || besideRight - (rect.right + margin) < 160;
  const top = aboveCard ? Math.max(masthead.bottom, audio.top < innerHeight / 2 ? audio.bottom : 0,
    back.bottom) + 16 : Math.max(100, masthead.bottom + 16);
  const left = aboveCard ? margin : rect.right + margin;
  const right = aboveCard ? innerWidth - margin : besideRight;
  const bottom = aboveCard ? Math.max(top + 32, rect.top - cardTranslateY - 18) : innerHeight - 140;
  return { left, top, right, bottom };
}
function provinceCameraPose(province) {
  const box = provinceSceneBounds(province);
  const target = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const region = provinceViewport();
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tanH = tanV * camera.aspect;
  const availableH = (region.right - region.left) / innerWidth;
  const availableV = (region.bottom - region.top) / innerHeight;
  // A sphere remains framed throughout a complete idle orbit, including islands.
  const radius = size.length() / 2;
  const distance = radius / Math.sin(Math.min(Math.atan(tanH * availableH), Math.atan(tanV * availableV))) * 1.08;
  const direction = new THREE.Vector3(.16, .62, .79).normalize();
  return { target, position: target.clone().addScaledVector(direction, distance), distance, region, box };
}
function applyProvinceProjection(pose, blend = 1) {
  const r = pose.region;
  camera.setViewOffset(innerWidth, innerHeight, (innerWidth / 2 - (r.left + r.right) / 2) * blend,
    (innerHeight / 2 - (r.top + r.bottom) / 2) * blend, innerWidth, innerHeight);
  controls.maxPolarAngle = 1.12;
  controls.enablePan = false;
  controls.minDistance = Math.max(3, pose.distance * .38);
  controls.maxDistance = pose.distance * 2;
}
let lastProvinceInput = 0, provinceInteracting = false;
function pauseProvinceIdle() { lastProvinceInput = performance.now(); }
controls.addEventListener('start', () => {
  provinceInteracting = true; pauseProvinceIdle();
  if (view === 'map' && flight) flight = null;
});
controls.addEventListener('end', () => { provinceInteracting = false; pauseProvinceIdle(); });
function isolateProvince(index) {
  for(const [i,p]of provinceGroups.entries())if(i!==index&&p.landmark)p.landmark.visible=false;
  const pg=provinceGroups[index];ensureLandmark(pg);stage.configure(pg.data.name,pg.landmark.userData.radius);
}
const selectedHitMeshes = () => selected>=0&&provinceGroups[selected].landmark?[provinceGroups[selected].landmark]:[];
// Màn hình cảm ứng: không có hover — chỉ dùng chạm để chọn
let hovered = -1;  // tỉnh dưới con trỏ (chỉ desktop)
let selected = -1; // tỉnh được ghim khi nhấp/chạm — giữ tới khi chọn nơi khác
updateWheelLabels();

let landmarkUse = 0;
function ensureLandmark(entry) {
  entry.used = ++landmarkUse;
  if (entry.landmark) return entry.landmark;
  const lm = LANDMARKS[entry.data.name];
  if (!lm) throw Error(`Missing landmark: ${entry.data.name}`);
  const model = frameLandmark(lm.build());
  model.scale.setScalar(0.001);
  model.visible = false;
  mapView.add(model);
  entry.landmark = model;
  // Cache three displays only; dispose generated geometry but retain shared materials.
  const stale = provinceGroups
    .filter((p) => p !== entry && p.landmark && !p.landmark.visible)
    .sort((a, b) => b.used - a.used)
    .slice(2);
  for (const p of stale) {
    mapView.remove(p.landmark);
    disposeLandmark(p.landmark);
    p.landmark = null;
    p.landmarkAnim = null;
  }
  return model;
}
function activate(pg) {
  ensureLandmark(pg);
  pg.landmark.visible = true;
  pg.landmarkAnim = { t: 0, show: true };
}
function deactivate(pg) {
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


// Raycast tại một điểm màn hình bất kỳ (dùng cho chạm/nhấp)
addEventListener('pointermove', e => pointerParallax.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1));
// ── Bay camera tới tỉnh khi nhấp ─────────────────────────────
let flight = null; // { t, fromPos, toPos, fromTgt, toTgt }

function clearControlMomentum() {
  const position = camera.position.clone(), target = controls.target.clone();
  const damping = controls.enableDamping;
  controls.enableDamping = false;
  controls.update(); // Drain pending inertia before a scripted camera trip.
  camera.position.copy(position); controls.target.copy(target); camera.lookAt(target);
  controls.enableDamping = damping;
}
function flyTo(pos, tgt, dur = 1.4, onComplete = null) {
  const restoreControls = flight?.restoreControls ?? controls.enabled;
  clearControlMomentum();
  if (view === 'map') controls.enabled = false;
  flight = {
    restoreControls,
    t: 0, dur,
    fromPos: camera.position.clone(), toPos: pos,
    fromTgt: controls.target.clone(), toTgt: tgt,
    onComplete,
  };
}

function markDestinationVisited(index) {
  visitedProvinceIds.add(provinceIdFor(PROVINCE_SHAPES[index]));
  saveVisitedProvinces();
  updateWheelLabels();
}
function beginDioramaTrip(provinceIdx) {
  const switching = view === 'map';
  if (viewTransition || (!switching && view !== 'globe')) return;
  clearControlMomentum();
  controls.enabled = false;
  flight = null;
  focusDestination(-1);
  galaxy.pulse(provinceIdx, clock.elapsedTime);
  view = 'entering';
  document.body.classList.remove('view-globe');
  document.body.classList.add('view-map', 'view-travelling');
  backButton.hidden = true;
  isolateProvince(provinceIdx);
  setState(-1, provinceIdx);
  mapView.visible = false;
  mapView.scale.setScalar(0.001);
  globeView.visible = !switching;
  const destination = provinceCameraPose(provinceGroups[provinceIdx]);
  const star = galaxy.positions[provinceIdx].clone().applyMatrix4(globeView.matrixWorld);
  const fromPos = camera.position.clone(),
    fromTarget = controls.target.clone();
  const waypoint = switching
    ? fromPos
        .clone()
        .lerp(destination.position, 0.5)
        .add(new THREE.Vector3(9, 6, 9))
    : star.clone().add(new THREE.Vector3(0, 2, 24));
  const curve = new THREE.CubicBezierCurve3(
    fromPos,
    waypoint,
    destination.position.clone().add(new THREE.Vector3(0, 5, 12)),
    destination.position,
  );
  viewTransition = {
    kind: 'enter',
    elapsed: 0,
    duration: reducedMotion ? 0.65 : 2.4,
    pose: destination,
    curve,
    fromPos,
    fromTarget,
    star,
    provinceIdx,
    projection: camera.view ? { ...camera.view } : null,
  };
  document.getElementById('journey-name').textContent =
    CULTURAL_CONTENT[PROVINCE_SHAPES[provinceIdx].name].name[language];
}
function enterMap(index) {
  beginDioramaTrip(index);
}
function returnToGlobe() {
  if (view !== 'map' || viewTransition) return;
  void playSfx('zoom');
  hideRouletteResult();
  rouletteSequenceActive = false;
  clearControlMomentum();
  const index = selected;
  view = 'leaving';
  document.body.classList.remove('view-map');
  document.body.classList.add('view-leaving', 'view-travelling');
  backButton.hidden = true;
  controls.enabled = false;
  flight = null;
  card.classList.remove('show');
  homePose = galaxyPose();
  globeView.visible = true;
  globeView.rotation.set(0, 0, 0);
  globeView.scale.setScalar(1);
  viewTransition = {
    kind: 'leave',
    elapsed: 0,
    duration: reducedMotion ? 0.55 : 1.8,
    fromPos: camera.position.clone(),
    fromTarget: controls.target.clone(),
    projection: camera.view ? { ...camera.view } : null,
    index,
  };
}
function selectProvince(provinceIdx) {
  if (!Number.isInteger(provinceIdx) || provinceIdx < 0 || provinceIdx >= 34 || viewTransition)
    return;
  void playSfx('select');
  beginDioramaTrip(provinceIdx);
}

const backButton = document.getElementById('back-button');
backButton.hidden = view !== 'map';
backButton.addEventListener('click', returnToGlobe);

let thumbnailRequest=0;
function drawProvinceThumbnail(province){
  const canvas=document.getElementById('roulette-result-thumb'),ctx=canvas.getContext('2d'),request=++thumbnailRequest;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const img=new Image();img.onload=()=>{if(request!==thumbnailRequest)return;const scale=Math.min(canvas.width/img.width,canvas.height/img.height),w=img.width*scale,h=img.height*scale;ctx.drawImage(img,(canvas.width-w)/2,(canvas.height-h)/2,w,h);};
  img.src=PROVINCE_STORIES[province.name].culture.images[0].image.url;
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
  const controlsWereEnabled = controlsToRestore;
  rouletteSequenceActive = true;
  // A repeat spin must reveal the working center, rather than leave the previous
  // destination covering it until the next result arrives.
  hideRouletteResult();
  let cancelled = false;
  cancelRoulette = () => { cancelled = true; cancelRoulette = null; rouletteSequenceActive = false; controls.enabled = controlsWereEnabled; updateWheelLabels(); };
  controls.enabled = false;
  flight = null;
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
  await new Promise((resolve) => window.setTimeout(resolve, reducedMotion ? 150 : 2450));
  if (cancelled) return;
  cancelRoulette = null;
  document.getElementById('roulette-result').classList.remove('is-emphasized');
  rouletteSequenceActive = false;
  controls.enabled = controlsWereEnabled;
  updateWheelLabels();
  closeRouletteShortcut();
  selectProvince(resultIndex);
}
spinButton.addEventListener('click', () => { if (!shortcutSpinPending) void spinRoulette(); });
document.getElementById('roulette-launch').addEventListener('click',openRouletteShortcut);

// Star activation is handled by projected 44px native buttons, not geographic raycasts.
const rouletteDialog = document.getElementById('roulette-dialog'); setupModal(rouletteDialog);
const wheelPanel = document.getElementById('wheel-panel');
const wheelHome = document.createComment('wheel home'); wheelPanel.before(wheelHome);
let cancelRoulette = null, cancelShortcutPreparation = null;
function closeRouletteShortcut() { cancelShortcutPreparation?.(); cancelShortcutPreparation=null; cancelRoulette?.(); shortcutSpinPending = false; document.body.classList.remove('roulette-shortcut-open'); if (rouletteDialog.open) rouletteDialog.close(); }
rouletteDialog.addEventListener('close', () => { if(rouletteDialog.open)return; cancelShortcutPreparation?.(); cancelShortcutPreparation=null; cancelRoulette?.(); shortcutSpinPending = false; document.body.classList.remove('roulette-shortcut-open'); wheelHome.after(wheelPanel); });
document.getElementById('wheel-close').addEventListener('click', closeRouletteShortcut);
let shortcutSpinPending = false;
function openRouletteShortcut() {
  if (document.body.classList.contains('finale-active') || rouletteSequenceActive || shortcutSpinPending) return;

  // Close any native modal first so the roulette cannot appear behind its backdrop.
  if (quizDialog.open) quizDialog.close();
  if (storyDialog.open) storyDialog.close();
  document.body.classList.add('roulette-shortcut-open');
  rouletteDialog.appendChild(wheelPanel); openModal(rouletteDialog);
  shortcutSpinPending = true;
  let restoreControls = null;
  if ((view === 'globe' || view === 'map') && !viewTransition && !flight) {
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
    if ((view === 'globe' || view === 'map') && !viewTransition && !flight) {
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
  if (document.querySelector('.image-viewer[open]')||destinationDialog.open) return;
  if (!isEditable && e.key.toLowerCase() === 's') {
    e.preventDefault();
    openRouletteShortcut();
    return;
  }
  if (!isEditable && (key === 'c' || key === 'f')) {
    if (document.body.classList.contains('finale-active') || viewTransition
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
  if (e.key !== 'Escape' || viewTransition || rouletteSequenceActive) return;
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

// ── Vòng lặp ─────────────────────────────────────────────────
const clock = new THREE.Clock();

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const backOut = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);

let worldRaf = 0, worldNeedsResize = false;
let economyWorld = false, qualitySampleTime = 0, qualitySamples = 0;
function worldIsActive() {
  return !document.hidden && !document.body.classList.contains('finale-active') && !storyDialog.open && !quizDialog.open && !destinationDialog.open;
}
function reconcileWorld() {
  cancelAnimationFrame(worldRaf); worldRaf = 0;
  qualitySampleTime = 0; qualitySamples = 0;
  clock.getDelta();
  if (worldIsActive()) worldRaf = requestAnimationFrame(animate);
}
for (const dialog of [storyDialog, quizDialog, destinationDialog]) dialog.addEventListener('toggle', reconcileWorld);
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
  if (worldNeedsResize) {
    renderer.setSize(innerWidth, innerHeight);
    worldNeedsResize = false;
  }
  const elapsed = clock.getDelta();
  const dt = Math.min(elapsed, 0.05);
  const t = clock.elapsedTime;
  // A single bounded downgrade avoids sustained work on constrained GPUs.
  // Reading panels and hidden tabs reset the sample so their pauses don't count.
  if (!economyWorld && elapsed < 1) {
    qualitySampleTime += elapsed;
    if (++qualitySamples === 8) {
      if (qualitySampleTime / qualitySamples > 0.07) {
        economyWorld = true;
        document.body.classList.add('world-economy');
        if (renderer.getPixelRatio() > 1) renderer.setPixelRatio(1);
        if (key.shadow.mapSize.x > 1024) {
          key.shadow.mapSize.setScalar(1024);
          key.shadow.map?.dispose();
          key.shadow.map = null;
          renderer.shadowMap.needsUpdate = true;
        }
      }
      qualitySampleTime = 0;
      qualitySamples = 0;
    }
  }

  if (viewTransition) {
    const tr = viewTransition;
    tr.elapsed += elapsed;
    const p = Math.min(1, tr.elapsed / tr.duration),
      k = easeInOut(p);
    stream.update(p, reducedMotion);
    const offset = tr.projection || { offsetX: 0, offsetY: 0 };
    if (tr.kind === 'enter') {
      camera.position.copy(tr.curve.getPoint(k));
      // The selected star attracts the gaze, then yields to the cultural exhibit.
      const aim = tr.fromTarget
        .clone()
        .lerp(tr.star, Math.sin(Math.min(p / 0.65, 1) * Math.PI) * 0.65);
      controls.target.copy(aim.lerp(tr.pose.target, k));
      const r = tr.pose.region,
        tx = innerWidth / 2 - (r.left + r.right) / 2,
        ty = innerHeight / 2 - (r.top + r.bottom) / 2;
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        THREE.MathUtils.lerp(offset.offsetX, tx, k),
        THREE.MathUtils.lerp(offset.offsetY, ty, k),
        innerWidth,
        innerHeight,
      );
      const reveal = THREE.MathUtils.smoothstep(p, 0.3, 0.92);
      mapView.visible = reveal > 0;
      mapView.scale.setScalar(Math.max(0.001, reveal));
      globeView.visible = p < 0.76;
      galaxy.update(t, reducedMotion, 1 - THREE.MathUtils.smoothstep(p, 0.18, 0.75));
      if (p >= 1) {
        camera.position.copy(tr.pose.position);
        controls.target.copy(tr.pose.target);
        applyProvinceProjection(tr.pose);
        view = 'map';
        viewTransition = null;
        mapView.scale.setScalar(1);
        globeView.visible = false;
        controls.enabled = true;
        backButton.hidden = false;
        lastProvinceInput = performance.now() - 5500;
        markDestinationVisited(tr.provinceIdx);
        void playSfx('content');
        document.body.classList.remove('view-travelling');
      }
    } else {
      camera.position.lerpVectors(tr.fromPos, homePose.position, k);
      controls.target.lerpVectors(tr.fromTarget, homePose.target, k);
      const r = homePose.region,
        tx = innerWidth / 2 - (r.left + r.right) / 2,
        ty = innerHeight / 2 - (r.top + r.bottom) / 2;
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        THREE.MathUtils.lerp(offset.offsetX, tx, k),
        THREE.MathUtils.lerp(offset.offsetY, ty, k),
        innerWidth,
        innerHeight,
      );
      mapView.scale.setScalar(Math.max(0.001, 1 - THREE.MathUtils.smoothstep(p, 0, 0.7)));
      mapView.visible = p < 0.7;
      galaxy.update(t, reducedMotion, THREE.MathUtils.smoothstep(p, 0.15, 0.8));
      if (p >= 1) {
        view = 'globe';
        viewTransition = null;
        mapView.visible = false;
        mapView.scale.setScalar(1);
        setState(-1, -1);
        controls.enabled = false;
        globeView.visible = true;
        setProjectionRegion(homePose.region);
        galaxy.pulse(tr.index, t);
        document.body.classList.remove('view-leaving', 'view-travelling');
        document.body.classList.add('view-globe');
      }
    }
  } else stream.update(0, reducedMotion);

  // Chuyến bay tới tỉnh
  if (flight && !viewTransition) {
    flight.t += elapsed / flight.dur;
    const k = easeInOut(Math.min(flight.t, 1));
    camera.position.lerpVectors(flight.fromPos, flight.toPos, k);
    controls.target.lerpVectors(flight.fromTgt, flight.toTgt, k);
    if (flight.t >= 1) {
      const onComplete = flight.onComplete;
      controls.enabled = flight.restoreControls;
      flight = null;
      if (onComplete) onComplete();
    }
  }

  if (view === 'globe') {
    if (!reducedMotion) {
      globeView.rotation.y +=
        (pointerParallax.x * 0.045 - globeView.rotation.y) * Math.min(dt * 2, 1);
      globeView.rotation.x +=
        (-pointerParallax.y * 0.025 - globeView.rotation.x) * Math.min(dt * 2, 1);
    }
    galaxy.update(t, reducedMotion);
  }
  if (view === 'map') galaxy.updateBackdrop(t, reducedMotion, 0.38);
  if (mapView.visible) {
    stage.update(t, reducedMotion);
    for (const pg of provinceGroups) {
      if (!pg.landmark?.visible) continue;
      if (!reducedMotion) animateLandmark(pg.landmark, t);
      if (pg.landmarkAnim) {
        const a = pg.landmarkAnim;
        a.t = Math.min(a.t + elapsed / 0.9, 1);
        const size = a.show ? (reducedMotion ? 1 : backOut(a.t)) : 1 - easeOutCubic(a.t);
        pg.landmark.scale.setScalar(Math.max(0.001, size));
        if (!a.show && a.t >= 1) pg.landmark.visible = false;
      }
    }
  }
  if (
    view === 'map' &&
    selected >= 0 &&
    !flight &&
    !viewTransition &&
    !reducedMotion &&
    !provinceInteracting &&
    !rouletteSequenceActive &&
    !shortcutSpinPending &&
    !rouletteDialog.open &&
    controls.enabled &&
    performance.now() - lastProvinceInput > 5000
  ) {
    const ramp = Math.min((performance.now() - lastProvinceInput - 5000) / 1400, 1);
    const offset = camera.position.clone().sub(controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    spherical.theta += elapsed * 0.078 * ramp;
    // Keep the user's elevation and pivot; resume from the current camera angle.
    camera.position.copy(controls.target).add(offset.setFromSpherical(spherical));
  }
  if (!rouletteSequenceActive && !shortcutSpinPending) {
    if (viewTransition || flight) camera.lookAt(controls.target);
    else if (view === 'map') controls.update();
  }
  if (!viewTransition && !flight) camera.lookAt(controls.target);
  if (!finale) renderer.render(scene, camera);
  projectDestinations();
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if(view==='globe'&&!viewTransition){homePose=galaxyPose();camera.position.copy(homePose.position);controls.target.copy(homePose.target);setProjectionRegion(homePose.region);}
  if (view === 'map' && selected >= 0 && !viewTransition) {
    const pose = provinceCameraPose(provinceGroups[selected]);
    applyProvinceProjection(pose);
    flyTo(pose.position, pose.target, .6);
  }
  if(!worldIsActive())worldNeedsResize=true;
  else renderer.setSize(innerWidth, innerHeight);
});

setLanguage(language);
document.getElementById('loader').classList.add('done');
function geographicRenderAudit() {
  let terrainMeshes = 0,
    geographicLabels = 0;
  scene.traverseVisible((o) => {
    if (o.geometry?.type === 'ExtrudeGeometry' || o.userData.geographic) terrainMeshes++;
    if (/quần đảo|hoàng sa|trường sa|earth|continent/i.test(o.name)) geographicLabels++;
  });
  return { terrainMeshes, geographicLabels };
}
window.__dbg = () => ({
  experience: 'galaxy',
  ...geographicRenderAudit(),
  visibleProvinces: [],
  visibleLandmarks: provinceGroups
    .filter((p) => p.landmark?.visible && mapView.visible)
    .map((p) => p.data.name),
  cachedLandmarks: provinceGroups.filter((p) => p.landmark).length,
  labelsVisible: !preview.hidden ? 1 : 0,
  destinations: 34,
  visited: [...visitedProvinceIds],
  unlocked: [...unlockedProvinceIds],
  target: controls.target.toArray(),
  position: camera.position.toArray(),
  idle:
    !reducedMotion &&
    view === 'map' &&
    !viewTransition &&
    !flight &&
    !provinceInteracting &&
    performance.now() - lastProvinceInput > 5000,
  flight: !!flight,
  transition: !!viewTransition,
  transitionProgress: viewTransition ? viewTransition.elapsed / viewTransition.duration : null,
  hovered,
  selected,
  view,
  reducedMotion,
  economyWorld,
  cameraDistance: camera.position.distanceTo(controls.target),
  globeAngle: globeView.rotation.y,
  frame: renderer.info.render.frame,
  memory: { ...renderer.info.memory },
  calls: renderer.info.render.calls,
});
window.__provinceSceneAudit = () => {
  if (selected < 0) return null;
  const pg = provinceGroups[selected],
    bounds = provinceSceneBounds(pg),
    projected = [];
  for (const x of [bounds.min.x, bounds.max.x])
    for (const y of [bounds.min.y, bounds.max.y])
      for (const z of [bounds.min.z, bounds.max.z]) {
        const p = new THREE.Vector3(x, y, z).applyMatrix4(mapView.matrixWorld).project(camera);
        projected.push([((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2, p.z]);
      }
  const animated = [];
  pg.landmark.traverse((o) => {
    if (o.userData.anim)
      animated.push({
        position: o.position.toArray(),
        rotation: o.rotation.toArray(),
        scale: o.scale.toArray(),
        emissive: o.material?.emissiveIntensity,
      });
  });
  return {
    provinceId: pg.data.name,
    projected,
    viewport: provinceViewport(),
    landmarkScale: pg.landmark.scale.x,
    animated,
    bounds: { min: bounds.min.toArray(), max: bounds.max.toArray() },
    radius: stage.bounds().max.x,
  };
};
animate();

// Fetch/decode baked artwork after the initial scene is interactive. No extra
// WebGL renderer is allocated until Finale is opened.
const warmFinale = () => { void prepareFinale().catch(error=>console.warn('Finale preparation will retry on launch:',error)); };
if (globalThis.scheduler?.postTask) scheduler.postTask(warmFinale,{priority:'background'});
else setTimeout(warmFinale,0);
document.getElementById('finale-launch').addEventListener('pointerenter',warmFinale,{once:true});
document.getElementById('finale-launch').addEventListener('focus',warmFinale,{once:true});
