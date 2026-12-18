# Chạm Việt — 34 miền, một dải ngân hà

**Chạm một miền, sáng một vì sao.** Khám phá 34 tỉnh, thành qua một tinh hà văn hóa 3D: chọn sao hoặc quay roulette, xuyên không gian tới diorama, đọc chuyện văn hóa và ẩm thực bằng Việt–Trung giản thể, rồi trở về thắp sáng hành trình. Finale trống đồng Đông Sơn luôn có thể mở, không yêu cầu đủ 34 điểm.

## Chạy

```bash
node serve.mjs
# http://localhost:4173
```

Không cần build hay cài thư viện runtime; Three.js đã có trong [vendor/](vendor/). Các module và ảnh dùng đường dẫn tương đối, hỗ trợ GitHub Pages tại `/vietnam-interactive-map/`.

## Điều khiển

| Thao tác | Hiệu ứng |
|---|---|
| Hover/focus sao | Xem tên và ảnh văn hóa của một điểm đến |
| Chạm/click sao, Enter/Space | Bay tới sân khấu văn hóa |
| Phím mũi tên, Home/End | Di chuyển focus giữa 34 ngôi sao |
| **34 điểm đến** | Mở danh sách đầy đủ, dùng được bằng bàn phím/cảm ứng |
| **Để tinh hà dẫn lối** / `S` | Quay roulette, loại trừ các miền đã ghé |
| Kéo / lăn chuột trong diorama | Tự xoay / thu phóng, dừng idle trong 5 giây |
| Back / Escape | Trở về tinh hà, giữ tiến độ |
| `C` / `F` | Văn hóa / Ẩm thực của miền đang xem |
| **VI / 中文** | Đổi ngôn ngữ, giữ tỉnh và thứ tự ảnh |
| **Thử tài** / **Trống đồng** | Quiz đã mở khóa / finale Đông Sơn |
| Nhạc, hiệu ứng, thanh âm lượng | Giữ các kênh âm thanh hiện có |

Các tệp nhạc nền, quiz và finale nằm trong [public/](public/). Âm thanh bắt đầu sau tương tác của người dùng; nhạc nền phát liên tục khi khám phá, quay roulette và xem Văn hóa/Ẩm thực, kể cả khi đổi ngôn ngữ hoặc mở ảnh đầy đủ. Quiz và finale dùng nhạc riêng, tạm dừng nhạc nền để không phát chồng.

## Tài nguyên văn hóa

- 34 landmark gốc trong [landmarks.js](landmarks.js), mỗi tỉnh một mô hình riêng. Bệ và ánh sáng mới không thay thế hình dạng công trình hay hoạt họa bộ phận.
- Nội dung, tên tỉnh trong [culture-data.js](culture-data.js); ảnh và lời dẫn song ngữ trong [public/data/province-media.json](public/data/province-media.json).
- [province-shapes.js](province-shapes.js) giữ danh sách ID chuẩn; luồng chính không tạo geometry từ tọa độ. Dữ liệu địa lý và công cụ video cũ vẫn được giữ để tham khảo, không thuộc trải nghiệm tinh hà.
- Nguồn dữ liệu địa lý lịch sử: [Free-GIS-Data](https://github.com/nguyenduy1133/Free-GIS-Data). Phiên bản cờ chữ cũ nằm trong [v1/](v1/).

## Province Quiz

Quiz questions and answer keys are in [data/province-quiz.js](data/province-quiz.js). Each `provinceId` must match the province `name` in `province-shapes.js`; the 39 bilingual ABCD questions cover all 34 provinces, adapted from the three supplied Google Docs. Each question has a unique `id` so multiple questions from the same province retain independent answers. Source provenance and any editorial adaptation are stored alongside each question. Completing a destination trip or roulette result adds its canonical ID to the shared persisted journey and unlocks its questions. Answer state remains independent per question.

Quiz music uses the existing local `public/quizmusic.mp3` asset and `QUIZ_MUSIC_URL` in `main.js`. Correct and incorrect answer cues are synthesized separately from the existing background track and follow the existing sound-effects enable and volume controls.

## Cosmic Đông Sơn face Finale

The finale uses the existing Three.js overlay in [finale.js](finale.js) and the face/space renderer in [finale-drum.js](finale-drum.js). Only the circular decorated surface is shown, almost front-on. There is no drum body, stand, geographical geometry or map-based transition.

The existing detailed Ngọc Lũ vector is baked at 4096 pixels (3072 at runtime on constrained devices). Its lossless mask drives bronze color, relief, roughness, and actual particle destinations. Stars spiral inward to assemble the fourteen-ray sun, geometric bands, ceremonial figures, animal and Lạc bird bands, then the outer patterns. Bronze strokes emerge where the particles settle, and the dark substrate resolves locally behind them. A quiet nebula and distant stars remain around the completed face; there is no bloom pass. See [artwork credits and cultural references](finale-artwork.md) for source attribution, CC BY-SA 3.0 artwork licensing, and adaptation details.

The sequence settles by 21 seconds and holds until exit or replay. The existing bilingual title appears at 19 seconds. Replay resets the visual clock and existing soundtrack. The opaque stage hides exploration throughout entry and exit. Escape exits; keyboard focus stays within the overlay and returns to its launch control. Reduced motion immediately shows the fully resolved artwork after loading and stops continuous rendering; live preference changes are supported. Particle counts and resolution scale for smaller/constrained devices and sustained slow frames.

The full-resolution ornament and nebula are baked into lossless WebP assets under [public/finale/](public/finale/); the matching particle destinations are stored alongside them. Bronze color, grain and patina are evaluated by the surface shader, so visitors no longer generate millions of texture pixels. One prepared artwork and one suspended GPU scene are reused across visits. The click handler creates a lightweight localized loading shell before WebGL initialization; the exploration render loop pauses until exit. Closing during preparation never mounts a stale finale. The cinematic clock starts only after uploads and shader preparation finish, so its 21-second pacing is unchanged.

Asset authoring only: with the static server running, Playwright/Chromium and Python Pillow installed, run `node tools/bake-finale.mjs`. This preserves the 4096-pixel source ornament with lossless encoding and verifies decoded pixel identity; it is not needed to serve or deploy the checked-in assets.

## Overlay and media layout

Story, quiz and shortcut roulette dialogs share the existing modal lifecycle and typography. **Culture** displays 128 local culture/scenery photos across all 34 provinces; **Cuisine** displays 103 food photos. Every photo uses one record containing bilingual title, description and alt text. Rows alternate on desktop and stack image-first on mobile, preserve the natural ratio and open in a full-image viewer. General introductions appear once above each gallery. Culture never loads a video player, YouTube thumbnail or IFrame API; older video metadata remains only for provenance.

The supplied Drive folders were checked again on 18 December 2026. Five new photos were added: Cát Bà, Côn Sơn, bánh đa cua and nem cua for Hải Phòng, and architecture for Huế. An uncertain court-music photo in the Đồng Nai folder is retained on disk but withheld from that gallery. See [gallery source audit](data/culture-gallery-audit.json) for all 34 province counts, original Drive IDs and editorial corrections. The previous [video audit](VIDEO-AUDIO-AUDIT.md) is historical.

The project is served directly as static ES modules: there is no production build command or dependency manifest. Run `node serve.mjs` to validate the same files served in production. Run `node tests/story-media.mjs` for URL validation and the complete media wiring audit, `node tests/province-quiz.mjs` and `node tests/province-quiz-browser.mjs` for question integrity and bilingual answers, `node tests/province-media-browser.mjs` for every local card thumbnail and gallery photo on desktop/mobile , and `node tests/finale-awakening.mjs` for the existing finale checks.

## 34 miền — Một dải ngân hà

The main experience is a cultural galaxy, with 34 deterministic destinations arranged along three curved arms. It never builds or renders geographic terrain, continents, province borders or archipelago labels. The canonical province dataset supplies IDs only. [galaxy-world.js](galaxy-world.js) owns the layered procedural nebula, distant dust, destination stars and visited-star rings; [journey-transition.js](journey-transition.js) owns the reused camera-local bronze stream. Both use the existing world renderer and animation loop.

A native 44px button is projected onto each star. Hover/focus shows one localized photo preview, arrow keys/Home/End navigate the destinations, and Enter/Space launches the trip. The **34 điểm đến** dialog supplies a complete accessible list. The visible roulette action and **S** use the original roulette, including exclusions and reset. Roulette thumbnails now show the local Culture photo, never a province silhouette.

[diorama-stage.js](diorama-stage.js) provides a layered bronze/jade plinth, instanced engraving, a textured exhibition surface, soft ground light and sparse dust. Each original model is centered and uniformly fitted from its own bounds; component animation remains in [landmarks.js](landmarks.js). Only the selected landmark animates. A three-model LRU disposes generated geometry and unique animation materials while preserving cached palette materials. Camera fitting includes the landmark, plinth, both FOV axes and the free UI area. Idle orbit takes about 81 seconds per revolution, pauses immediately on drag/zoom, and gently resumes after five seconds. Reading/list dialogs, hidden tabs, roulette, finale and reduced motion suspend idle.

The existing persisted `cham-viet-visited-province-ids` Set is the single journey source. Completing either a star/list trip or a roulette result lights the star and unlocks its existing quiz questions. Repeated visits do not increase the count. Reset clears that same journey; submitted question state otherwise retains its existing lifetime. Back/Escape returns to the galaxy and pulses the last destination. Internal `globe`/`map` navigation state names remain compatibility details; those states render a galaxy and a cultural stage respectively.

Culture/Cuisine content, local image sources, bilingual records, full-image viewer and the existing audio buses remain intact. The Đông Sơn finale's assembly, particles, timing and one-shot pulse are unchanged. Its preparation remains lazy and the world loop pauses while it runs.

Run `node serve.mjs`. With Playwright/Chromium available, use `PLAYWRIGHT_MODULE` and `CHROME_BIN` if needed:

```bash
node tests/galaxy-browser.mjs
GALAXY_VIEWPORT=mobile node tests/galaxy-browser.mjs
GALAXY_VIEWPORT=presentation node tests/galaxy-browser.mjs
node tests/province-navigation-browser.mjs
node tests/galaxy-lifecycle-browser.mjs
node tests/province-media-browser.mjs
EXPLORATION_VIEWPORT=desktop node tests/exploration-browser.mjs
```

`GALAXY_SCREENSHOTS` and `GALAXY_RESULTS` save actual browser evidence. `GALAXY_PROVINCES="Hà Nội,Huế"` limits landmark checks. The historical `tests/province-scene-browser.mjs` entry point now runs the same real galaxy/landmark tests, with its `SCENE_*` environment aliases. [Galaxy implementation audit](data/galaxy-experience-audit.json) records checked viewports, coverage, performance/resource observations and limitations.
