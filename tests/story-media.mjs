import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { parseYouTubeId, configuredCuisineItems, youTubeStartSeconds } = await import('../story-media.js');
const id = 'M7lc1UVf-VE';
for (const url of [
  `https://www.youtube.com/watch?v=${id}&t=12`, `https://m.youtube.com/watch?v=${id}`,
  `https://youtu.be/${id}?si=example`, `https://www.youtube.com/embed/${id}`, `https://www.youtube.com/shorts/${id}`,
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
for (const [province, entry] of Object.entries(PROVINCE_STORIES)) {
  const row = Object.values(inventory).find(row => row.provinceId === province);
  assert.equal(entry.provinceId, province);
  assert.equal(entry.verificationStatus, 'needs-review');
  assert.strictEqual(entry.culture.image, row.cultureImages[0].image);
  assert.strictEqual(entry.culture.video, row.cultureVideo);
  assert.ok(row.cultureVideo.title.vi && row.cultureVideo.title.zh);
  assert.ok(row.cultureVideo.description.vi && row.cultureVideo.description.zh);
  assert.strictEqual(entry.culture.images, row.cultureImages);
  assert.strictEqual(entry.cuisine.items, row.cuisineItems);
  assert.strictEqual(entry.cuisine.image, configuredCuisineItems(row.cuisineItems)[0]?.image);
  assert.ok(row.cultureImages.length > 0);
  assert.deepEqual(row.cultureImage, row.cultureImages[0].image);
  for (const field of ['cultureTitle', 'cultureIntro']) for (const lang of ['vi', 'zh']) assert.ok(row[field][lang]);
  assert.strictEqual(entry.culture.title, row.cultureTitle);
  assert.strictEqual(entry.culture.intro, row.cultureIntro);
  assert.equal(new Set(row.cuisineItems.map(pair => pair.image.url)).size, row.cuisineItems.length);
  if (row.cultureVideo.url) assert.ok(parseYouTubeId(row.cultureVideo.url));
  if (row.cultureImage.url) assert.ok((await readFile(new URL(`../${row.cultureImage.url}`, import.meta.url))).length);
  for (const pair of [...row.cuisineItems, ...row.cultureImages]) {
    assert.ok((await readFile(new URL(`../${pair.image.url}`, import.meta.url))).length);
    assert.ok(pair.title.vi && pair.title.zh && pair.description.vi && pair.description.zh);
    assert.ok(pair.image.alt.vi && pair.image.alt.zh && pair.image.source.startsWith('https://drive.google.com/file/d/'));
  }
}
assert.deepEqual(configuredCuisineItems([null, {}, {image:{url:''}}, {image:{url:'  '}}, {image:{url:'ok'}}]), [{image:{url:'ok'}}]);
const report = JSON.parse(await readFile(new URL('../data/media-import-report.json', import.meta.url)));
const allImages = Object.values(inventory).flatMap(row => [...row.cuisineItems, ...row.cultureImages]);
assert.equal(allImages.length, 231);
assert.equal(new Set(allImages.map(item => item.image.url)).size, 231);
assert.equal(Object.values(inventory).flatMap(row => row.cuisineItems).length, 103);
assert.deepEqual(Object.values(inventory).filter(row => !row.cultureVideo.url).map(row => row.provinceId).sort(), ['Điện Biên', 'Lai Châu', 'Lạng Sơn', 'Cà Mau'].sort());
assert.equal(inventory['hai-phong'].cuisineItems.length, 2);
const videos = Object.values(inventory).flatMap(row => row.cultureVideo.url ? [row.cultureVideo, ...(row.cultureVideo.alternatives || [])] : []);
assert.equal(videos.length, 39);
assert.deepEqual(videos.map(v => parseYouTubeId(v.url)).sort(), report.provinces.flatMap(p => p.videos.map(v => v.id)).sort(), 'Every video comes from the supplied Docs, including rich-link chips');
for (const video of videos) assert.ok(video.title.vi && video.title.zh && video.description.vi && video.description.zh && video.documentSource);
for (const [value, expected] of [['189s',189], ['1m20s',80], ['20',20], ['invalid',0]]) assert.equal(youTubeStartSeconds(`https://youtu.be/${id}?t=${value}`), expected);
assert.equal(youTubeStartSeconds('not a url'), 0);
console.log('PASS: 34 canonical province IDs; 128 Culture and 103 Cuisine photos; complete bilingual records and provenance; archived video metadata.');
