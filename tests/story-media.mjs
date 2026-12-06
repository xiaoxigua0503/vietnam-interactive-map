import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../story-media.js', import.meta.url), 'utf8');
const { parseYouTubeId } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const id = 'M7lc1UVf-VE';
for (const url of [
  `https://www.youtube.com/watch?v=${id}&t=12`, `https://m.youtube.com/watch?v=${id}`,
  `https://youtu.be/${id}?si=example`, `https://www.youtube.com/embed/${id}`,
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`,
]) assert.equal(parseYouTubeId(url), id, url);
for (const url of ['', null, 'not a URL', id, 'javascript:alert(1)',
  `https://youtube.com.evil.example/watch?v=${id}`, `https://evil.example/embed/${id}`,
  `https://youtube.com@evil.example/watch?v=${id}`, `https://evil@youtube.com/watch?v=${id}`,
  `https://youtube.com:8080/watch?v=${id}`, `https://youtu.be/${id}/extra`,
  'https://youtube.com/watch?v=short', 'https://youtube.com/embed/invalid!id!'
]) assert.equal(parseYouTubeId(url), null, String(url));
const inventory = JSON.parse(await readFile(new URL('../public/data/province-media.json', import.meta.url)));
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => ({ ok: true, json: async () => inventory });
const { PROVINCE_STORIES } = await import('../province-stories.js');
globalThis.fetch = originalFetch;
const { PROVINCE_SHAPES } = await import('../province-shapes.js');
assert.equal(Object.keys(inventory).length, 34);
assert.deepEqual(Object.keys(PROVINCE_STORIES).sort(), PROVINCE_SHAPES.map(p => p.name).sort());
const labels = new Set();
for (const [province, entry] of Object.entries(PROVINCE_STORIES)) {
  assert.equal(entry.provinceId, province);
  assert.equal(entry.verificationStatus, 'needs-review');
  for (const kind of ['culture', 'cuisine']) {
    const item = entry[kind];
    const row = Object.values(inventory).find(row => row.provinceId === province);
    assert.strictEqual(item.image, row[`${kind}Image`]);
    assert.strictEqual(item.video, row[`${kind}Video`]);
    assert.equal(item.image.temporary, true);
    assert.equal(item.image.verified, false);
    assert.equal(item.video.url, '', `${province} test URL must not be saved`);
    assert.equal(item.image.source, ''); assert.equal(item.image.license, ''); assert.equal(item.image.attribution, '');
    assert.ok(item.image.alt.vi && item.image.alt.zh);
    const asset = new URL(`../${item.image.url}`, import.meta.url);
    assert.ok((await readFile(asset)).length > 0);
    for (const slot of [item.image, item.video]) {
      assert.ok(slot.slotLabel.includes(row.provinceName));
      assert.ok(!labels.has(slot.slotLabel), `Duplicate slot: ${slot.slotLabel}`); labels.add(slot.slotLabel);
    }
  }
}
assert.equal(labels.size, 136);
console.log('PASS: YouTube URL validation; all 34 provinces / 68 entries / 136 unique slots; bundled images; empty video URLs; no invented image credits; verification unchanged.');
