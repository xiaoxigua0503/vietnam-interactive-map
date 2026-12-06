import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
// Static site uses browser ES modules without a Node package manifest.
const source = await readFile(new URL('../finale-assembly.js', import.meta.url), 'utf8');
const { assemblyCompleteAt, createAwakening, ASSEMBLY_GLSL } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
assert.ok(Math.abs(assemblyCompleteAt(1) - 18.24) < 1e-10);
assert.match(ASSEMBLY_GLSL, /4\.200000/);
const pulse = createAwakening();
assert.equal(pulse.update(false, false, 18).active, false);
assert.equal(pulse.update(true, false, 18.24).phase, 0);
assert.ok(Math.abs(pulse.update(true, false, 19.54).phase - .5) < 1e-10);
assert.equal(pulse.update(true, false, 20.85).active, false);
// Repeated renders, a resized viewport, skipped assembly time, and preference changes cannot rearm.
for (const still of [false, true, false]) assert.equal(pulse.update(true, still, 30).phase, -1);
pulse.reset();
assert.equal(pulse.update(true, true, 40).gentle, true);
assert.equal(pulse.update(true, true, 40.7).active, true);
assert.equal(pulse.update(true, true, 41.41).active, false);
pulse.reset();
pulse.update(true, false, 50);
assert.equal(pulse.update(true, true, 50.5).gentle, true);
assert.equal(pulse.update(true, false, 50.6).gentle, true);
assert.equal(pulse.update(true, false, 52).active, false);
console.log('PASS: shared completion schedule, 2.6-second one-shot, replay reset, 1.4-second reduced highlight, live preference changes.');
