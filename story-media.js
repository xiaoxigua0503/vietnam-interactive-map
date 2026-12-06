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
      else if (/^\/embed\/[A-Za-z0-9_-]{11}\/?$/.test(url.pathname)) id = url.pathname.split('/')[2];
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id ?? '') ? id : null;
  } catch { return null; }
}

function node(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content) element.textContent = content;
  return element;
}
function localized(value, language) { return typeof value === 'string' ? value : value?.[language] || value?.vi || ''; }
function addSource(parent, value, label) {
  if (!value) return;
  try {
    const url = new URL(typeof value === 'string' ? value : value.url);
    if (!['http:', 'https:'].includes(url.protocol)) return;
    const link = node('a', 'media-source', label);
    link.href = url.href; link.target = '_blank'; link.rel = 'noopener noreferrer'; parent.append(link);
  } catch { /* A malformed credit URL must not break the story. */ }
}
function slotCaption(slot, field, compact) {
  const caption = node(compact ? 'span' : 'figcaption', 'media-caption');
  caption.append(node('strong', 'media-slot-label', slot?.slotLabel), node('code', 'media-field', field));
  return caption;
}

export function renderImageSlot(slot, { host, field, text, language, compact = false }) {
  const figure = node(compact ? 'span' : 'figure', `media-slot image-slot${compact ? ' media-thumbnail' : ''}`);
  figure.dataset.mediaField = field;
  if (slot?.temporary) figure.title = field;
  const stage = node('span', 'media-stage image-stage');
  const status = node('span', 'media-image-status', text.mediaLoading);
  status.setAttribute('role', 'status'); stage.append(status);
  figure.append(stage);
  const caption = slot?.temporary ? slotCaption(slot, field, compact) : node(compact ? 'span' : 'figcaption', 'media-caption');
  if (slot?.temporary) caption.append(node('span', 'media-preview-notice', text.temporaryPreview));
  else if (!compact) {
    const credits = [slot?.attribution, slot?.license].filter(Boolean).join(' · ');
    if (credits) caption.append(node('span', '', credits));
    addSource(caption, slot?.source, text.mediaSource);
  }
  if (caption.childNodes.length) figure.append(caption);
  host.append(figure);
  let active = true;
  const img = new Image(); img.alt = localized(slot?.alt, language);
  img.width = 960; img.height = 600; img.decoding = 'async'; img.hidden = true;
  stage.prepend(img);
  img.onload = () => { if (!active) return; img.hidden = false; status.hidden = true; figure.dataset.state = 'ready'; };
  img.onerror = () => { if (!active) return; img.hidden = true; status.hidden = false; status.textContent = text.imageFailed; figure.dataset.state = 'failed'; };
  if (slot?.url) img.src = slot.url;
  else img.onerror();
  return () => { active = false; img.onload = img.onerror = null; img.removeAttribute('src'); figure.remove(); };
}

export function renderVideoSlot(slot, { host, field, text, language }) {
  const figure = node('figure', 'media-slot video-slot'); figure.dataset.mediaField = field;
  const stage = node('div', 'media-stage video-stage');
  const id = parseYouTubeId(slot?.url);
  const button = node('button', 'media-video-activate'); button.type = 'button';
  const icon = node('span', 'media-play-icon', '▶'); icon.setAttribute('aria-hidden', 'true');
  const title = localized(slot?.title, language) || slot?.slotLabel || text.videoTitle;
  const configured = typeof slot?.url === 'string' && slot.url.trim();
  button.append(icon, node('strong', '', slot?.slotLabel || title), node('span', '', id ? text.activateVideo : configured ? text.invalidVideo : text.emptyVideo));
  button.disabled = !id; button.setAttribute('aria-label', `${text.activateVideo}: ${title}`);
  if (!id) button.removeAttribute('aria-label');
  stage.append(button); figure.append(stage, slotCaption(slot, field, false)); host.append(figure);
  let active = true, frame, timer;
  const tools = node('div', 'media-tools');
  const fallback = () => {
    if (!active) return;
    clearTimeout(timer);
    if (frame) { frame.onload = frame.onerror = null; frame.remove(); }
    tools.remove();
    stage.replaceChildren(node('p', 'media-video-error', text.videoFailed)); figure.dataset.state = 'failed';
    const link = node('a', 'media-source', text.mediaSource);
    link.href = `https://www.youtube.com/watch?v=${id}`; link.target = '_blank'; link.rel = 'noopener noreferrer'; stage.append(link);
  };
  button.addEventListener('click', () => {
    if (!active || !id || frame) return;
    figure.dataset.state = 'loading';
    const status = node('span', 'media-video-loading', text.mediaLoading); status.setAttribute('role', 'status');
    frame = node('iframe'); frame.title = title;
    frame.allow = 'encrypted-media; picture-in-picture; fullscreen'; frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.onload = () => { if (!active) return; clearTimeout(timer); status.remove(); figure.dataset.state = 'ready'; };
    frame.onerror = fallback;
    // Only this explicit activation creates a frame or contacts YouTube. Incoming
    // URL parameters never pass through to the player; playback requires Play.
    frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=0&rel=0`;
    stage.replaceChildren(frame, status);
    addSource(tools, slot?.source || `https://www.youtube.com/watch?v=${id}`, text.mediaSource);
    const failed = node('button', '', text.videoUnavailable); failed.type = 'button'; failed.addEventListener('click', fallback); tools.append(failed); figure.append(tools);
    timer = setTimeout(fallback, 20000);
  });
  return () => { active = false; clearTimeout(timer); if (frame) { frame.onload = frame.onerror = null; frame.remove(); } figure.remove(); };
}

// Additional slots sit alongside existing text sections. Unknown section names
// are ignored instead of creating new editorial sections.
export function renderEntryMedia(item, { cover, video, sections, text, language }) {
  const cleanups = [];
  const options = { text, language };
  const path = item.mediaConfigPath || 'public/data/province-media.json';
  const prefix = item.mediaPrefix;
  cleanups.push(renderImageSlot(item.image, { ...options, host: cover, field: `${path}.${prefix}Image` }));
  cleanups.push(renderVideoSlot(item.video, { ...options, host: video, field: `${path}.${prefix}Video` }));
  for (const [index, slot] of (item.additionalMedia ?? []).entries()) {
    const anchor = sections[slot.section];
    if (!anchor || !['image', 'video'].includes(slot.type)) continue;
    let host = anchor.nextElementSibling;
    if (!host?.hasAttribute('data-extra-media')) {
      host = node('div', 'section-media'); host.setAttribute('data-extra-media', ''); anchor.after(host);
      const sectionHost = host; cleanups.push(() => sectionHost.remove());
    }
    cleanups.push((slot.type === 'image' ? renderImageSlot : renderVideoSlot)(slot, { ...options, host, field: `${path}.${prefix}Media[${index}]` }));
  }
  return () => cleanups.forEach(clean => clean());
}
