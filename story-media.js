import { setupModal, openModal } from './modal-ui.js';

// Media configuration is independent of editorial verification. Nothing here marks
// a story, photograph, source, or video as culturally verified.
export function parseYouTubeId(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return null;
    const host = url.hostname.toLowerCase();
    let id;
    if (['youtu.be', 'www.youtu.be'].includes(host)) {
      if (!/^\/[A-Za-z0-9_-]{11}\/?$/.test(url.pathname)) return null;
      id = url.pathname.split('/')[1];
    } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) {
      if (url.pathname === '/watch' && !host.includes('nocookie')) id = url.searchParams.get('v');
      else if (/^\/(embed|shorts)\/[A-Za-z0-9_-]{11}\/?$/.test(url.pathname)) id = url.pathname.split('/')[2];
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id ?? '') ? id : null;
  } catch { return null; }
}

export function youTubeStartSeconds(value) {
  if (!parseYouTubeId(value)) return 0;
  const url = new URL(value);
  const raw = url.searchParams.get('start') || url.searchParams.get('t') || '';
  if (/^\d+$/.test(raw)) return Math.min(Number(raw), 86400);
  const match = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  return match ? Math.min(Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0), 86400) : 0;
}

// Load the official SDK only after the presenter activates a video. The API's
// onError event detects disabled embedding, removed videos and player errors.
let youTubeAPI;
function loadYouTubeAPI() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youTubeAPI) return youTubeAPI;
  youTubeAPI = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    const script = document.createElement('script');
    const timeout = setTimeout(() => finish(new Error('YouTube API timeout')), 20000);
    function finish(error) {
      clearTimeout(timeout);
      script.onerror = null;
      if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previous;
      if (error) { script.remove(); reject(error); }
      else resolve(window.YT);
    }
    function ready() { finish(); if (typeof previous === 'function') previous(); }
    window.onYouTubeIframeAPIReady = ready;
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => finish(new Error('YouTube API unavailable'));
    document.head.append(script);
  }).catch(error => { youTubeAPI = null; throw error; });
  return youTubeAPI;
}

function node(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content) element.textContent = content;
  return element;
}
function localized(value, language) { return typeof value === 'string' ? value : value?.[language] || value?.vi || ''; }
export function renderImageSlot(slot, { host, field, text, language, compact = false, onView }) {
  const figure = node(compact ? 'span' : 'figure', `media-slot image-slot${compact ? ' media-thumbnail' : ''}`);
  figure.dataset.mediaField = field;
  const stage = node(onView ? 'button' : 'span', 'media-stage image-stage');
  if (onView) {
    stage.type = 'button'; stage.disabled = true;
    stage.setAttribute('aria-label', `${text.viewImage}: ${localized(slot?.alt, language) || text.imageTitle}`);
    stage.addEventListener('click', () => onView(slot));
  }
  const status = node('span', 'media-image-status', text.mediaLoading);
  status.setAttribute('role', 'status'); stage.append(status);
  figure.append(stage);
  const caption = node(compact ? 'span' : 'figcaption', 'media-caption');
  if (!compact) {
    const credits = [slot?.attribution, slot?.license].filter(Boolean).join(' · ');
    if (credits) caption.append(node('span', '', credits));
  }
  if (caption.childNodes.length) figure.append(caption);
  host.append(figure);
  let active = true;
  const img = new Image(); img.alt = localized(slot?.alt, language);
  img.width = 960; img.height = 600; img.decoding = 'async'; img.hidden = true;
  stage.prepend(img);
  img.onload = () => { if (!active) return; img.hidden = false; status.hidden = true; figure.dataset.state = 'ready'; if (onView) stage.disabled = false; };
  img.onerror = () => { if (!active) return; img.hidden = true; status.hidden = false; status.textContent = text.imageFailed; figure.dataset.state = 'failed'; };
  if (slot?.url) img.src = slot.url;
  else { figure.dataset.state = 'empty'; status.textContent = text.imageEmpty || text.imageFailed; }
  return () => { active = false; img.onload = img.onerror = null; img.removeAttribute('src'); figure.remove(); };
}

export function renderVideoSlot(slot, { host, field, text, language }) {
  const figure = node('figure', 'media-slot video-slot'); figure.dataset.mediaField = field;
  const stage = node('div', 'media-stage video-stage');
  const id = parseYouTubeId(slot?.url);
  const button = node('button', 'media-video-activate'); button.type = 'button';
  const icon = node('span', 'media-play-icon', '▶'); icon.setAttribute('aria-hidden', 'true');
  const title = localized(slot?.title, language) || text.videoTitle;
  const configured = typeof slot?.url === 'string' && slot.url.trim();
  button.append(icon, node('strong', '', title), node('span', '', id ? text.activateVideo : configured ? text.invalidVideo : text.emptyVideo));
  button.disabled = !id; button.setAttribute('aria-label', `${text.activateVideo}: ${title}`);
  if (!id) button.removeAttribute('aria-label');
  stage.append(button); figure.append(stage); host.append(figure);
  let active = true, frame, timer, player, failed = false;
  const tools = node('div', 'media-tools');
  const fallback = (code) => {
    if (!active || failed) return;
    failed = true;
    clearTimeout(timer);
    if (player) { player.destroy(); player = null; }
    if (frame) { frame.onload = frame.onerror = null; frame.remove(); }
    tools.remove();
    stage.replaceChildren(node('p', 'media-video-error', text.videoFailed)); figure.dataset.state = 'failed';
    if (typeof code === 'number') figure.dataset.errorCode = String(code);
    const link = node('a', 'media-source', text.openYouTube);
    link.href = slot.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; stage.append(link);
  };
  button.addEventListener('click', () => {
    if (!active || !id || frame) return;
    figure.dataset.state = 'loading';
    const status = node('span', 'media-video-loading', text.mediaLoading); status.setAttribute('role', 'status');
    frame = node('iframe'); frame.title = title;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.onload = () => { if (!active || failed) return; status.remove(); if (figure.dataset.state === 'loading') figure.dataset.state = 'loaded'; };
    frame.onerror = () => fallback();
    // Only this explicit activation creates a frame or contacts YouTube. Incoming
    // URL parameters never pass through to the player; playback requires Play.
    const params = new URLSearchParams({ autoplay: '0', rel: '0', playsinline: '1', enablejsapi: '1', origin: location.origin });
    const start = youTubeStartSeconds(slot.url);
    if (start) params.set('start', String(start));
    frame.src = `https://www.youtube-nocookie.com/embed/${id}?${params}`;
    stage.replaceChildren(frame, status);
    const unavailable = node('button', '', text.videoUnavailable); unavailable.type = 'button'; unavailable.addEventListener('click', () => fallback()); tools.append(unavailable); figure.append(tools);
    timer = setTimeout(() => fallback(), 30000);
    loadYouTubeAPI().then(api => {
      if (!active || failed) return;
      player = new api.Player(frame, { events: {
        onReady: () => { if (!active || failed) return; clearTimeout(timer); status.remove(); figure.dataset.state = 'ready'; },
        onStateChange: event => { if (!active || failed) return; if (event.data === 1) figure.dataset.state = 'playing'; else if (event.data === 2) figure.dataset.state = 'paused'; },
        onError: event => fallback(event.data),
      } });
    }).catch(() => fallback());
  });
  return () => { active = false; clearTimeout(timer); if (player) player.destroy(); if (frame) { frame.onload = frame.onerror = null; frame.remove(); } figure.remove(); };
}

// Paragraphs are always plain text, including strings that resemble HTML.
export function renderParagraphs(host, value) {
  host.replaceChildren();
  for (const paragraph of (value || '').split(/\n\s*\n/)) {
    if (paragraph.trim()) host.append(node('p', 'story-copy', paragraph.trim()));
  }
}

export function renderCulture(item, { heading, video, description, text, language }) {
  let cleanup = () => {};
  const choices = [item.video, ...(item.video?.alternatives || [])].filter(slot => parseYouTubeId(slot?.url));
  const select = choices.length > 1 ? node('select', 'culture-video-select') : null;
  if (select) {
    select.setAttribute('aria-label', text.chooseVideo);
    choices.forEach((slot, i) => { const option = node('option', '', localized(slot.title, language)); option.value = String(i); select.append(option); });
    select.addEventListener('change', () => render(choices[Number(select.value)]));
  }
  function render(slot) {
    cleanup(); video.replaceChildren();
    heading.textContent = localized(slot?.title, language) || localized(item.title, language);
    const copy = localized(slot?.description, language);
    const fallback = [localized(item.intro, language), localized(item.significance, language)].filter(Boolean).join('\n\n');
    renderParagraphs(description, copy.trim() ? copy : fallback || text.culturePending);
    if (choices.length || slot?.url?.trim()) {
      if (select) video.append(select);
      cleanup = renderVideoSlot(slot, { host: video, field: 'cultureVideo', text, language });
    } else {
      // Only provinces without a supplied video use photos in the Culture tab.
      cleanup = renderCuisineItems(item.images, { host: video, text: { ...text, cuisineEmpty: text.cultureImagesEmpty, imageTitle: text.cultureImagesTitle }, language });
    }
  }
  render(choices[0] || item.video);
  return () => { cleanup(); video.replaceChildren(); description.replaceChildren(); };
}

export function configuredCuisineItems(items) {
  return (Array.isArray(items) ? items : []).filter(item => typeof item?.image?.url === 'string' && item.image.url.trim());
}

export function renderCuisineItems(items, { host, text, language }) {
  const pairs = configuredCuisineItems(items);
  host.replaceChildren();
  if (!pairs.length) {
    host.append(node('p', 'cuisine-empty story-copy', text.cuisineEmpty));
    return () => host.replaceChildren();
  }
  // A native modal provides Escape, focus containment, and inert background content.
  const viewer = node('dialog', 'image-viewer');
  const close = node('button', 'story-close', '×'); close.type = 'button';
  close.setAttribute('data-modal-close', ''); close.setAttribute('aria-label', text.closeImage);
  const full = node('img');
  viewer.setAttribute('aria-label', text.imageTitle); viewer.append(close, full);
  document.body.append(viewer); setupModal(viewer);
  close.addEventListener('click', () => viewer.close());
  // The close button is the only interactive control in this viewer. Keep Tab
  // here instead of letting the browser move focus to its own chrome.
  viewer.addEventListener('keydown', event => {
    if (event.key === 'Tab') { event.preventDefault(); close.focus(); }
  });
  viewer.addEventListener('close', () => { if (!viewer.open) full.removeAttribute('src'); });
  const onView = image => {
    full.alt = localized(image.alt, language); full.src = image.url;
    openModal(viewer);
  };
  const cleanups = [];
  for (const [index, item] of pairs.entries()) {
    const row = node('article', 'cuisine-row');
    // Always image first in reading order; CSS alone changes desktop placement.
    const imageHost = node('div', 'cuisine-image'); row.append(imageHost);
    cleanups.push(renderImageSlot(item.image, { host: imageHost, field: `cuisineItems[${index}].image`, text, language, onView }));
    const copy = node('div', 'cuisine-copy');
    const title = localized(item.title, language);
    if (title.trim()) copy.append(node('h3', '', title));
    const description = node('div', 'story-description');
    renderParagraphs(description, localized(item.description, language));
    if (description.childNodes.length) copy.append(description);
    row.append(copy); host.append(row);
  }
  return () => {
    if (viewer.open) viewer.close();
    viewer.remove(); cleanups.forEach(clean => clean()); host.replaceChildren();
  };
}
