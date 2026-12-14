# Chạm Việt — Khám phá văn hóa Việt Nam

**Chạm Việt** mở đầu bằng địa cầu 3D quay chậm, làm nổi bật Việt Nam. Chọn một
tỉnh trên quả địa cầu hoặc trong vòng quay 34 tỉnh, thành để chuyển tới bản đồ
3D và khám phá địa danh, văn hóa cùng thẻ nội dung song ngữ Việt–Trung giản thể.
Nút quay lại đưa bạn về địa cầu để chọn tiếp.

> Video demo 2K không nằm trong repo (Cloudflare Pages giới hạn 25 MiB/file).
> Có thể tự dựng lại bằng script ở mục [Quay video demo](#quay-video-demo) bên dưới.

## Chạy

```bash
node serve.mjs
# mở http://localhost:4173
```

Không cần build, không cần dependency — Three.js đã bundle sẵn trong `vendor/`.

## Điều khiển

| Thao tác | Hiệu ứng |
|---|---|
| Chọn tỉnh trên địa cầu / danh sách | Chuyển cảnh tới bản đồ 3D và bay tới tỉnh |
| Rê chuột lên tỉnh | Tỉnh nổi lên + địa danh 3D mọc lên + thẻ thông tin |
| Kéo chuột | Xoay địa cầu hoặc bản đồ |
| Lăn chuột | Thu phóng |
| Nhấp vào tỉnh | Camera bay tới gần |
| Nút quay lại / Esc | Trở về địa cầu |
| Phím `S` | Mở vòng quay chọn ngẫu nhiên một trong 34 tỉnh, thành |
| `?demo=1` | Tour tự động Bắc → Nam (dùng để quay video) |
| Nút `VI / 中文` | Đổi ngôn ngữ nội dung |
| Nút nhạc / hiệu ứng và thanh âm lượng | Điều khiển hai kênh âm thanh độc lập |

Nhạc piano được tổng hợp trực tiếp trong trình duyệt bằng Web Audio API; không
tải xuống hoặc phát lại bản ghi âm có bản quyền. Âm thanh chỉ bắt đầu sau thao
tác chủ động của người dùng.

## Quay video demo

```bash
npm i playwright && npx playwright install chromium
node record-demo.mjs   # xuất WebM 2560×1440, ~60s
ffmpeg -i video-out/*.webm -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart demo.mp4
```

## Kỹ thuật

- **Three.js** (vendored): ExtrudeGeometry từ ranh giới GeoJSON, đổ bóng mềm,
  tone mapping ACES, sương mù, biển sóng vertex-animation, hạt sáng.
- **34 địa danh** dựng thủ công từ khối cơ bản (box/cone/cylinder/sphere)
  trong [landmarks.js](landmarks.js) — mỗi tỉnh một diorama.
- Nội dung văn hóa song ngữ Việt–Trung giản thể trong [culture-data.js](culture-data.js);
  liên kết bản đồ mở tìm kiếm địa điểm tương ứng trên Google Maps.
- **Dữ liệu ranh giới**: [Free-GIS-Data](https://github.com/nguyenduy1133/Free-GIS-Data)
  (34 tỉnh sau 2025), đơn giản hóa Douglas-Peucker xuống ~5.000 điểm (87KB).
  Đã vá một lỗi dữ liệu gốc (Đồng Tháp bị gán nhầm thuộc tính Lạng Sơn).
- Phiên bản đầu tiên (v1) — quốc kỳ dệt từ tên 34 tỉnh thành với vật lý
  con lắc — nằm trong [v1/](v1/), cảm hứng từ
  [world-cup-letter-flags](https://github.com/amirmushichge/world-cup-letter-flags).

## Province Quiz

Quiz questions and answer keys are in [data/province-quiz.js](data/province-quiz.js). Each `provinceId` must match the province `name` in `province-shapes.js`; the 39 bilingual ABCD questions cover all 34 provinces, adapted from the three supplied Google Docs. Each question has a unique `id` so multiple questions from the same province retain independent answers. Source provenance and any editorial adaptation are stored alongside each question. Provinces become available after a completed roulette spin and remain unlocked until the page is reloaded.

Quiz background music is optional. Add an audio file under `public/`, then set `QUIZ_MUSIC_URL` near the audio setup in `main.js` (for example, `new URL('./public/quiz-theme.mp3', import.meta.url).href`). No quiz audio asset currently exists in the project, so the quiz music path is empty by default. Correct and incorrect answer cues are synthesized separately from the existing background track and follow the existing sound-effects enable and volume controls.

## Cosmic Đông Sơn face Finale

The finale uses the existing Three.js overlay in [finale.js](finale.js) and the face/space renderer in [finale-drum.js](finale-drum.js). Only the circular decorated surface is shown, almost front-on. There is no drum body, stand, geographical geometry or map-based transition.

The existing detailed Ngọc Lũ vector is baked at 4096 pixels (3072 at runtime on constrained devices). Its lossless mask drives bronze color, relief, roughness, and actual particle destinations. Stars spiral inward to assemble the fourteen-ray sun, geometric bands, ceremonial figures, animal and Lạc bird bands, then the outer patterns. Bronze strokes emerge where the particles settle, and the dark substrate resolves locally behind them. A quiet nebula and distant stars remain around the completed face; there is no bloom pass. See [artwork credits and cultural references](finale-artwork.md) for source attribution, CC BY-SA 3.0 artwork licensing, and adaptation details.

The sequence settles by 21 seconds and holds until exit or replay. The existing bilingual title appears at 19 seconds. Replay resets the visual clock and existing soundtrack. The opaque stage hides exploration throughout entry and exit. Escape exits; keyboard focus stays within the overlay and returns to its launch control. Reduced motion immediately shows the fully resolved artwork after loading and stops continuous rendering; live preference changes are supported. Particle counts and resolution scale for smaller/constrained devices and sustained slow frames.

The full-resolution ornament and nebula are baked into lossless WebP assets under [public/finale/](public/finale/); the matching particle destinations are stored alongside them. Bronze color, grain and patina are evaluated by the surface shader, so visitors no longer generate millions of texture pixels. One prepared artwork and one suspended GPU scene are reused across visits. The click handler creates a lightweight localized loading shell before WebGL initialization; the exploration render loop pauses until exit. Closing during preparation never mounts a stale finale. The cinematic clock starts only after uploads and shader preparation finish, so its 21-second pacing is unchanged.

Asset authoring only: with the static server running, Playwright/Chromium and Python Pillow installed, run `node tools/bake-finale.mjs`. This preserves the 4096-pixel source ornament with lossless encoding and verifies decoded pixel identity; it is not needed to serve or deploy the checked-in assets.

## Overlay and media layout

Story, quiz and shortcut roulette dialogs share viewport margins, dark scrollbar styling, inner scroll areas and modal lifecycle handling in [modal-ui.js](modal-ui.js). The story keeps exactly two tabs: **Culture** plays a selected YouTube video with a short bilingual presenter introduction, while **Cuisine** pairs each food photo with its own presenter copy. Only provinces without a supplied video show culture/scenery photo pairs instead. The imported Drive collection contains 227 local images (101 food, 126 culture/scenery) and 39 YouTube URLs from the team's three Docs; four provinces currently use photo fallbacks, and Hải Phòng has no supplied food photos. All photos remain in the inventory; culture galleries stay hidden when a video is configured. Hải Phòng and Huế use locally saved posters from their configured videos for Culture card thumbnails. Presentation/source labels and normal source links are hidden; source metadata remains available in the configuration. See [source and local playback audit](data/media-import-report.json), the [audio-language screening report](VIDEO-AUDIO-AUDIT.md), and the [editing guide](MEDIA-EDITING.md).

Detail images preserve their natural proportions and open in a full-image modal. YouTube connects only after explicit activation, uses youtube-nocookie.com with the page origin/referrer, and preserves approved start timestamps without incoming autoplay/playlist parameters. The official IFrame API reports playback errors and offers a source link; changing video, language, tab or closing the story destroys the current player. Native Escape works from panel controls; a focused cross-origin player may consume it, so the fixed close control remains available.
The project is served directly as static ES modules: there is no production build command or dependency manifest. Run `node serve.mjs` to validate the same files served in production. Run `node tests/story-media.mjs` for URL validation and the complete media wiring audit, `node tests/province-quiz.mjs` and `node tests/province-quiz-browser.mjs` for question integrity and bilingual answers, `node tests/province-media-browser.mjs` for every local card thumbnail and imported photo on desktop/mobile (`LIVE_VIDEO=1` also plays all 39 videos), and `node tests/finale-awakening.mjs` for the existing finale checks.

## Exploration details

The globe's restrained star field and atmospheric rim are in [exploration-sky.js](exploration-sky.js), updated by the existing world loop in [main.js](main.js). The world loop stops behind Story/Quiz dialogs, while the document is hidden, and during the finale. Water and landmark motion only update when the map is visible. Navigation uses elapsed time so its existing durations, paths and camera ranges hold up at low frame rates. Smaller/constrained devices start with a lower pixel ratio and shadow resolution; sustained slow frames trigger one bounded reduction in resolution and exploration-panel backdrop blur. Live reduced-motion preferences stop ambient rotation, star variation, landmark motion and interface entrances, and disable orbit inertia. The finale retains its own renderer, drum-face assembly and one-shot completion pulse.

The wheel uses a bronze/jade palette and shows roulette progress without changing selection exclusions or camera behavior. Tab reaches a wheel segment; arrow keys move between provinces, Home/End jump to the ends, and Enter/Space selects. The **S** shortcut opens the roulette from the globe or map; there is no visible continuation button. Story/Cuisine buttons inside the story toolbar mirror **C/F**, keep the same province, and use the existing media configuration. Quiz empty states lead into the same roulette; answer feedback preserves keyboard focus and uses a brief confirmation rather than confetti. Question and option values use `{ vi, zh }` objects for bilingual authoring.

For optional end-to-end checks with Playwright available, run `node tests/exploration-browser.mjs` while the static server is active. `PLAYWRIGHT_MODULE` and `CHROME_BIN` can point to an existing installation. `EXPLORATION_VIEWPORT=desktop`, `mobile`, or `short` limits the run; `EXPLORATION_SCREENSHOTS=/tmp/cham-viet-check` saves review screenshots. The checks cover continuation/exclusions, progress, keyboard access, both story types and languages, quiz outcomes, render pause/resume, reduced motion, layout bounds and the finale handoff.
