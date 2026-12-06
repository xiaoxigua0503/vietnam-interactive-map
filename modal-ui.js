// Shared modal lifecycle. Native dialog supplies focus containment and background inertness.
const locks = new Set();
let saved;
export function lockPageScroll(owner) {
  if (locks.has(owner)) return () => unlock(owner);
  if (!locks.size) {
    saved = { html: document.documentElement.style.overflow, body: document.body.style.overflow, x: scrollX, y: scrollY };
    document.documentElement.style.overflow = document.body.style.overflow = 'hidden';
  }
  locks.add(owner);
  return () => unlock(owner);
}
function unlock(owner) {
  if (!locks.delete(owner) || locks.size) return;
  document.documentElement.style.overflow = saved.html; document.body.style.overflow = saved.body;
  window.scrollTo(saved.x, saved.y);
}
const states = new WeakMap();
export function setupModal(dialog) {
  if (states.has(dialog)) return;
  dialog.setAttribute('closedby','any');
  const state = { opener: null, release: null, downOutside: false }; states.set(dialog, state);
  const outside = event => { const r = dialog.getBoundingClientRect(); return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom; };
  dialog.addEventListener('pointerdown', event => { state.downOutside = event.target === dialog && outside(event); });
  dialog.addEventListener('click', event => { if (state.downOutside && event.target === dialog && outside(event)) dialog.close(); state.downOutside = false; });
  dialog.addEventListener('beforetoggle', event => {
    if(event.newState==='closed'){state.release?.();state.release=null;}
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return; // A queued close must not unlock a rapid re-entry.
    state.release?.(); state.release = null;
    const opener = state.opener;
    if ((document.activeElement===document.body || document.activeElement===opener || dialog.contains(document.activeElement)) && !document.querySelector('dialog[open], .finale-stage') && opener?.isConnected && !opener.inert && opener.getClientRects().length) opener.focus({ preventScroll: true });
  });
}
export function openModal(dialog) {
  setupModal(dialog);
  if (dialog.open) return;
  const state = states.get(dialog); state.opener = document.activeElement; state.release = lockPageScroll(dialog);
  try { dialog.showModal(); } catch (error) { state.release(); state.release = null; throw error; }
  dialog.querySelector('[data-modal-close], .story-close, .quiz-close')?.focus({ preventScroll: true });
  dialog.querySelector('.panel-scroll, .quiz-shell')?.scrollTo(0, 0);
}
