# Chỉnh sửa tư liệu cho MC

Chỉnh nội dung trong [public/data/province-media.json](public/data/province-media.json). Giữ nguyên các khóa tỉnh và `provinceId`; dữ liệu khớp với 34 tỉnh/thành của bản đồ.

App giữ đúng **hai tab Văn hóa và Ẩm thực**. Cả hai đều dùng danh sách ảnh + tiêu đề + lời dẫn Việt–Trung. `cultureImages` luôn điều khiển gallery Văn hóa; `cuisineItems` điều khiển Ẩm thực. `cultureTitle` và `cultureIntro` là tiêu đề và giới thiệu chung, xuất hiện một lần phía trên bộ ảnh. Ảnh đầu tiên của mỗi mảng làm thumbnail tương ứng.

Ngày 18/12/2026 đã đối chiếu lại 34 thư mục Drive và ba Docs, thêm đúng năm ảnh mới của Hải Phòng và Huế. Hiện cấu hình dùng 128 ảnh Văn hóa, 103 ảnh Ẩm thực. Ảnh “nhã nhạc Đồng Nai” chưa xác định được địa điểm được giữ trên đĩa nhưng loại khỏi gallery. Xem [báo cáo nguồn và các phần còn thiếu](data/culture-gallery-audit.json). Không dùng poster YouTube cho bất kỳ thẻ Văn hóa nào.

## Ảnh món ăn hoặc ảnh văn hóa

```json
{
  "image": {
    "url": "./public/images/provinces/ha-noi/pho.jpg",
    "alt": { "vi": "Phở Hà Nội", "zh": "河内河粉" },
    "source": "https://drive.google.com/file/d/FILE_ID/view"
  },
  "title": { "vi": "Phở Hà Nội", "zh": "河内河粉" },
  "description": {
    "vi": "Lời dẫn ngắn để MC giới thiệu ảnh này.",
    "zh": "供主持人介绍这张图片的简短文字。"
  }
}
```

Đặt đối tượng này vào `cuisineItems` nếu là món ăn, hoặc `cultureImages` nếu là cảnh sắc/văn hóa. Thêm, xóa, đổi thứ tự các phần tử để thay đổi bộ ảnh; không có giới hạn số ảnh mỗi tỉnh. Dùng mảng rỗng khi chưa có tư liệu. Những phần tử có `image.url` trống được bỏ qua.

Mỗi ảnh có lời dẫn riêng, ưu tiên một đến hai câu rõ ràng, phù hợp đọc thành tiếng. Tiêu đề là tùy chọn trong renderer. Có thể dùng `\n\n` để chia đoạn. Văn bản được hiển thị an toàn dưới dạng chữ, không diễn giải HTML. Luôn cung cấp `vi` và `zh`; thiếu bản Trung sẽ dùng bản Việt.

Hàng ảnh và chữ so le trên desktop; mobile luôn đặt ảnh trước lời dẫn. Ảnh giữ đúng tỷ lệ, không cắt nội dung. Nhấp ảnh để phóng to; Escape đóng ảnh và trả về panel đang xem. Nếu ảnh lỗi, lời dẫn và các hàng còn lại vẫn hiển thị.

Đường dẫn tương đối tính từ trang HTML gốc. JPEG, PNG, WebP, AVIF được phục vụ trực tiếp. Có thể thêm `image.attribution` và `image.license` khi biết chính xác; chúng hiển thị dưới ảnh. Thumbnail Văn hóa luôn lấy ảnh đầu tiên từ `cultureImages`; `cultureImage` trong JSON chỉ là bản tương thích cho công cụ biên tập cũ. Để URL trống khi không có ảnh phù hợp.

## Metadata video cũ

`cultureVideo` được giữ để truy xuất nguồn lịch sử, không dùng trong renderer. Không có player, bộ chọn hoặc request tới YouTube trong Culture. Thêm ảnh vào `cultureImages` thay vì chỉnh video. Mỗi ảnh phải có `image.source`, `image.driveFileId`, `documentSource` và đủ cặp `vi`/`zh`; không lấy giới thiệu tỉnh làm caption ảnh.

## Chạy và kiểm tra

```bash
node serve.mjs
node tests/story-media.mjs
```

Mặc định mở http://localhost:4173. Có thể dùng `PORT=4174 node serve.mjs` khi một phiên khác đã dùng cổng mặc định.

Với Playwright/Chromium đã cài:

```bash
node tests/story-media-browser.mjs
node tests/province-media-browser.mjs
node tests/province-scene-browser.mjs
```

`PLAYWRIGHT_MODULE`, `CHROME_BIN`, `BASE_URL`, `MEDIA_SCREENSHOTS` cho phép dùng trình duyệt/server có sẵn. `MEDIA_PROVINCES=hai-phong MEDIA_VIEWPORT=desktop` giới hạn lượt chạy. Kiểm tra thực tế decode ảnh, cả hai ngôn ngữ, modal, tỷ lệ tự nhiên và bố cục cho 34 tỉnh. `tests/province-scene-browser.mjs` kiểm tra khung hình, các polygon rời, landmark và idle bằng cảnh WebGL thật.

## Câu hỏi ABCD

[data/province-quiz.js](data/province-quiz.js) chứa 39 câu hỏi Việt–Trung cho đủ 34 tỉnh/thành, chuyển từ ba Docs nhóm cung cấp. Câu Sơn La dạng hỏi sở thích được thay bằng câu dễ về bê chao Mộc Châu. Mỗi câu có `id` riêng, bốn lựa chọn A/B/C/D và `correctAnswer`; `source` lưu tên Docs, câu gốc và ghi chú biên tập. Không dùng chung ID giữa hai câu của cùng tỉnh.

Chạy `node tests/province-quiz.mjs` để kiểm tra dữ liệu; `node tests/province-quiz-browser.mjs` kiểm tra đáp án, tiến trình, hai ngôn ngữ và phím S trên desktop/mobile.

Kết quả rà soát ngôn ngữ âm thanh nằm trong [VIDEO-AUDIO-AUDIT.md](VIDEO-AUDIO-AUDIT.md); báo cáo chỉ thống kê, không thay cấu hình video.
