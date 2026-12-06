export const yieldToBrowser = () => globalThis.scheduler?.yield?.() ?? new Promise(resolve=>setTimeout(resolve,0));
// A task after a rendering opportunity, not a delay in the cinematic timeline.
export const afterPaint = () => new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
