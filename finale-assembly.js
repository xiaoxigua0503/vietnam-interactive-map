// One schedule drives surface reveal, particle arrival, and completion detection.
const BANDS = [[.28, 2], [.405, 4.4], [.58, 6.7], [.71, 9], [.84, 11.2]];
const OUTER_START = 13.4, OUTER_RADIUS = .84, OUTER_RATE = 4, SETTLE_SECONDS = 4.2;
const gl = value => Number(value).toFixed(6);
export function assemblyStart(radius) {
  for (const [edge, start] of BANDS) if (radius < edge) return start;
  return OUTER_START + (radius - OUTER_RADIUS) * OUTER_RATE;
}
export const assemblyCompleteAt = radius => assemblyStart(radius) + SETTLE_SECONDS;
export const ASSEMBLY_GLSL = `
float bandStart(float r) {
  ${BANDS.map(([edge, start]) => `if (r < ${gl(edge)}) return ${gl(start)};`).join('\n  ')}
  return ${gl(OUTER_START)} + (r - ${gl(OUTER_RADIUS)}) * ${gl(OUTER_RATE)};
}
float assembly(float r, float t) { return smoothstep(0.0, 1.0, clamp((t - bandStart(r)) / ${gl(SETTLE_SECONDS)}, 0.0, 1.0)); }
`;

// Wall-clock pulse time is independent of assembly time (which reduced motion skips).
// Only explicit playback/reset arms this state; preference changes cannot rearm it.
export function createAwakening() {
  let started = null, finished = false, gentle = false;
  const state = { active: false, phase: -1, gentle: false, complete: false };
  return {
    reset() { started = null; finished = false; gentle = false; Object.assign(state, { active: false, phase: -1, gentle: false, complete: false }); },
    update(complete, reducedMotion, now) {
      state.complete = complete;
      if (complete && started === null && !finished) { started = now; gentle = reducedMotion; }
      if (started !== null && !finished) {
        // Switching to reduced motion suppresses expansion immediately, without a second pulse.
        gentle ||= reducedMotion;
        const phase = Math.max(0, (now - started) / (gentle ? 1.4 : 2.6));
        finished = phase >= 1;
        Object.assign(state, { active: !finished, phase: finished ? -1 : phase, gentle });
      }
      return state;
    },
  };
}
