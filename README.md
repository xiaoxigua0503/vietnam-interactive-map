# Chạm Việt · Touch Vietnam

Ứng dụng web tương tác khám phá văn hóa Việt Nam qua địa cầu, bản đồ 3D của 34 tỉnh thành, vòng quay ngẫu nhiên và nội dung song ngữ Việt–Trung giản thể. Phù hợp cho trải nghiệm khám phá và trình chiếu tại sự kiện văn hóa.

## Tính năng

- Địa cầu 3D và chuyển cảnh tới từng tỉnh, với địa danh mô hình 3D và thẻ thông tin.
- Vòng quay chọn tỉnh, tiếp tục khám phá và loại các tỉnh đã quay trúng trong phiên.
- Các bảng Văn hóa / Ẩm thực với nội dung, ảnh, video YouTube và liên kết nguồn có thể chỉnh sửa.
- Quiz theo tỉnh, được mở khóa sau khi hoàn tất vòng quay.
- Finale vũ trụ: các hạt sao ghép thành mặt trống đồng Đông Sơn, sau đó một sóng ánh sáng lan từ tâm ra ngoài; có phát lại.
- Điều khiển nhạc và hiệu ứng riêng, hỗ trợ bàn phím, màn hình nhỏ và tùy chọn giảm chuyển động.

## Chạy local

Cần Node.js và trình duyệt hỗ trợ WebGL.

```bash
git clone https://github.com/xiaoxigua0503/vietnam-interactive-map.git
cd vietnam-interactive-map
node serve.mjs
```

Mở **http://localhost:4173**. Không cần `npm install` hoặc build để chạy ứng dụng; Three.js và OrbitControls được lưu sẵn trong `vendor/`. Chạy qua HTTP server, không mở trực tiếp `index.html` bằng `file://`.

Nếu gặp `EADDRINUSE`, dừng server cũ đang dùng cổng 4173 rồi chạy lại.

## Điều khiển

| Thao tác | Chức năng |
|---|---|
| Chọn tỉnh trên địa cầu / danh sách | Chuyển tới tỉnh trên bản đồ 3D |
| Rê chuột hoặc chạm vào tỉnh | Xem địa danh và thông tin |
| Kéo / lăn chuột | Xoay / thu phóng |
| `S` hoặc Quay tiếp | Mở vòng quay để khám phá tiếp |
| `C` / `F` | Mở Văn hóa / Ẩm thực của tỉnh đang chọn |
| `Esc` | Đóng bảng hiện tại hoặc quay về địa cầu, tùy ngữ cảnh |
| `VI` / `中文` | Đổi ngôn ngữ |
| Nút nhạc, hiệu ứng và âm lượng | Điều chỉnh âm thanh |

Trong danh sách vòng quay, dùng phím mũi tên để di chuyển, Home/End để tới đầu/cuối và Enter/Space để chọn. Âm thanh phụ thuộc thao tác người dùng và chính sách trình duyệt.

## Chỉnh nội dung

| File | Nội dung |
|---|---|
| [public/data/province-media.json](public/data/province-media.json) | URL ảnh/video, alt text và thông tin nguồn theo tỉnh |
| [province-stories.js](province-stories.js) | Câu chuyện văn hóa, món ăn và tham chiếu |
| [culture-data.js](culture-data.js) | Tên tỉnh và thông tin văn hóa song ngữ |
| [data/province-quiz.js](data/province-quiz.js) | Câu hỏi và đáp án quiz |
| [landmarks.js](landmarks.js) | Mô hình địa danh 3D |

Giữ nguyên các khóa tỉnh và `provinceId` để nội dung khớp với bản đồ. Xem [MEDIA-EDITING.md](MEDIA-EDITING.md) để thêm media theo cấu trúc đang có trên nhánh này: ảnh cover, video và các mục media bổ sung theo đoạn nội dung. Player YouTube chỉ được tạo sau khi người dùng kích hoạt và không tự phát.

**Trạng thái nội dung:** một số ảnh, video và câu hỏi vẫn là placeholder hoặc đang chờ kiểm chứng. Cần thay và rà soát trước khi trình chiếu; có media không đồng nghĩa nội dung đã được xác minh.

## Cấu trúc chính

| File / thư mục | Vai trò |
|---|---|
| `index.html`, `style.css` | Giao diện và bố cục responsive |
| `main.js` | Điều phối địa cầu, bản đồ, camera, vòng quay, quiz và âm thanh |
| `province-shapes.js` | Hình học ranh giới các tỉnh |
| `story-media.js`, `modal-ui.js` | Media, bảng nội dung và vòng đời modal |
| `exploration-sky.js` | Sao và không khí không gian khi khám phá |
| `finale*.js`, `public/finale/` | Trình diễn mặt trống đồng và tài nguyên dựng sẵn |
| `tests/`, `tools/` | Kiểm tra và công cụ tạo tài nguyên |
| `v1/` | Phiên bản cũ: lá cờ dệt từ tên tỉnh |

Ứng dụng dùng HTML, CSS, JavaScript ES modules, Three.js/WebGL và Web Audio API; không cần database hay backend nghiệp vụ. `serve.mjs` là server tĩnh cho local. Có thể triển khai trên hosting tĩnh hỗ trợ đúng đường dẫn và MIME type. Video YouTube cần kết nối tới YouTube.

## Kiểm tra

```bash
node tests/story-media.mjs
node tests/finale-awakening.mjs
```

Kiểm tra trình duyệt tùy chọn, khi server đang chạy và đã có Playwright/Chrome:

```bash
node tests/exploration-browser.mjs
node tests/story-media-browser.mjs
```

Dùng `PLAYWRIGHT_MODULE` và `CHROME_BIN` nếu cần chỉ định bản cài hiện có. Đây là các lệnh kiểm tra; không phải tuyên bố rằng mọi môi trường hoặc nội dung media thật đã được kiểm thử.

## Quay demo

Mở `http://localhost:4173/?demo=1` để chạy tour tự động Bắc → Nam. Công cụ quay tùy chọn cần Playwright/Chromium:

```bash
npm install playwright
npx playwright install chromium
node record-demo.mjs
```

Các dependency này chỉ phục vụ công cụ quay/kiểm tra, không cần để chạy web thông thường.

## Nguồn và ghi nhận

- Phát triển từ [holetexvn/vietnam-3d-map](https://github.com/holetexvn/vietnam-3d-map).
- Dữ liệu ranh giới từ [Free-GIS-Data](https://github.com/nguyenduy1133/Free-GIS-Data), được đơn giản hóa để hiển thị.
- Nguồn hoa văn Ngọc Lũ, giấy phép CC BY-SA 3.0 và cách chuyển thể: [finale-artwork.md](finale-artwork.md).
- Cảm hứng phiên bản lá cờ: [world-cup-letter-flags](https://github.com/amirmushichge/world-cup-letter-flags).
