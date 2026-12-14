# Chỉnh sửa tư liệu cho MC

Chỉnh nội dung trong [public/data/province-media.json](public/data/province-media.json). Giữ nguyên các khóa tỉnh và `provinceId`; dữ liệu khớp với 34 tỉnh/thành của bản đồ.

App giữ đúng **hai tab Văn hóa và Ẩm thực**:

- **Ẩm thực:** từng ảnh món ăn đi cùng tên món và lời dẫn riêng, lấy từ `cuisineItems`. Ảnh đầu tiên làm thumbnail cho thẻ Ẩm thực.
- **Văn hóa có video:** lời dẫn ngắn đặt trước khung phát. Nếu có nhiều video, dùng bộ chọn để đổi video; mỗi lần chỉ có một khung phát.
- **Văn hóa chưa có video:** hiển thị `cultureImages`, gồm ảnh cảnh sắc/văn hóa với lời dẫn riêng. Không thêm tab thứ ba. Ảnh văn hóa của các tỉnh đã có video vẫn được lưu để dùng về sau, nhưng không hiện thành bộ ảnh trong tab này.

## Tư liệu đã nhập

Ngày 14/12/2026, đã tải 227 ảnh gốc từ thư mục Drive do nhóm cung cấp vào [public/images/provinces/](public/images/provinces/): 101 ảnh ẩm thực và 126 ảnh văn hóa/cảnh sắc. Mỗi ảnh được gắn đúng tỉnh theo thư mục gốc, có tên và lời dẫn Việt–Trung. Không gán tác giả hoặc giấy phép khi tư liệu không cung cấp thông tin này; `image.source` trỏ về ảnh gốc trên Drive. Giao diện giới thiệu không hiển thị nhãn tư liệu hoặc liên kết nguồn; metadata nguồn vẫn được giữ để biên tập.

39 liên kết YouTube được lấy từ cả văn bản, hyperlink và thẻ liên kết của ba Docs Ngọc Anh, Thảo Linh, Tuấn Anh. Các tỉnh Điện Biên, Lai Châu, Lạng Sơn, Cà Mau chưa có link trong Docs nên dùng bộ ảnh Văn hóa. Thư mục Hải Phòng chưa có ảnh; tab Ẩm thực hiển thị trạng thái trống. Huế chỉ có ảnh món ăn. Thumbnail Văn hóa Hải Phòng và Huế dùng ảnh poster từ chính video đang cấu hình, lưu local trong [public/images/video-thumbnails/](public/images/video-thumbnails/). Hai ảnh poster này bổ sung cho 227 ảnh gốc Drive.

Nguồn từng tỉnh, toàn bộ liên kết video gốc, tiêu đề YouTube và kết quả kiểm tra phát local được ghi trong [data/media-import-report.json](data/media-import-report.json). Các kết quả kiểm tra là tại thời điểm chạy, không bảo đảm video của bên thứ ba luôn khả dụng.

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

Đường dẫn tương đối tính từ trang HTML gốc. JPEG, PNG, WebP, AVIF được phục vụ trực tiếp. Có thể thêm `image.attribution` và `image.license` khi biết chính xác; chúng hiển thị dưới ảnh. `cultureImage` chỉ điều khiển thumbnail của thẻ Văn hóa, độc lập với khung video và bộ ảnh. Để URL trống khi không có ảnh phù hợp.

## Video Văn hóa

```json
{
  "cultureVideo": {
    "url": "https://www.youtube.com/watch?v=VIDEO_ID",
    "title": { "vi": "Tên video", "zh": "视频标题" },
    "description": { "vi": "Lời dẫn trước khi xem.", "zh": "播放前的简短介绍。" },
    "source": "https://www.youtube.com/watch?v=VIDEO_ID",
    "documentSource": "https://docs.google.com/document/d/DOCUMENT_ID/edit",
    "alternatives": [
      {
        "url": "https://youtu.be/ANOTHER_ID",
        "title": { "vi": "Video thứ hai", "zh": "第二个视频" },
        "description": { "vi": "Lời dẫn riêng của video thứ hai.", "zh": "第二个视频的介绍。" }
      }
    ]
  }
}
```

Thay ID mẫu bằng ID video thật có 11 ký tự. Hỗ trợ `watch`, `youtu.be`, `embed` và `shorts`. Có thể giữ mốc bắt đầu từ tài liệu, ví dụ `&t=189s`; app chỉ chuyển mốc thời gian hợp lệ vào trình phát, bỏ các tham số playlist, radio và autoplay từ link gốc. Riêng video Hà Tĩnh hiện mở từ đầu vì mốc nhúng 3:09 gây màn hình đen trong các lượt kiểm tra local; mốc gợi ý vẫn có trong lời dẫn và link nguồn. Video phụ cũng cần tiêu đề và lời dẫn riêng. Đặt `cultureVideo.url` rỗng, không có video phụ, để dùng ảnh thay thế.

YouTube chỉ được kết nối sau khi nhấn **Mở trình phát video**; video không tự phát. Trình phát dùng `youtube-nocookie.com`, truyền origin/referrer của trang, cho phép toàn màn hình và phát trong trang trên mobile. SDK YouTube được tải khi kích hoạt để nhận sự kiện sẵn sàng, phát/dừng và lỗi nhúng. Khi video bị chặn hoặc không tải được, app hiện liên kết **Mở trên YouTube** để xem trực tiếp. Đổi video, đổi ngôn ngữ, chuyển tab hay đóng panel đều hủy player cũ để âm thanh không tiếp tục chạy.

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
LIVE_VIDEO=1 node tests/province-media-browser.mjs
```

`PLAYWRIGHT_MODULE`, `CHROME_BIN`, `BASE_URL`, `MEDIA_SCREENSHOTS` cho phép dùng trình duyệt/server có sẵn. Dùng `MEDIA_PROVINCES=ha-tinh MEDIA_VIEWPORT=desktop` để chỉ kiểm tra một tỉnh khi cần thử lại video. Test thông thường kiểm tra 34 tỉnh, hai ngôn ngữ, đúng hai tab, toàn bộ 227 ảnh, bố cục desktop/mobile, phóng ảnh và vòng đời player. `LIVE_VIDEO=1` kiểm tra thật cả 39 video qua giao diện app, chờ trạng thái phát và thời gian video tăng; cần mạng và có thể mất vài phút. Kết quả mặc định ghi ra `/tmp/vietnam-app-playback.json`; dùng `VIDEO_RESULTS` để đổi nơi lưu.

## Câu hỏi ABCD

[data/province-quiz.js](data/province-quiz.js) chứa 39 câu hỏi Việt–Trung cho đủ 34 tỉnh/thành, chuyển từ ba Docs nhóm cung cấp. Câu Sơn La dạng hỏi sở thích được thay bằng câu dễ về bê chao Mộc Châu. Mỗi câu có `id` riêng, bốn lựa chọn A/B/C/D và `correctAnswer`; `source` lưu tên Docs, câu gốc và ghi chú biên tập. Không dùng chung ID giữa hai câu của cùng tỉnh.

Chạy `node tests/province-quiz.mjs` để kiểm tra dữ liệu; `node tests/province-quiz-browser.mjs` kiểm tra đáp án, tiến trình, hai ngôn ngữ và phím S trên desktop/mobile.

Kết quả rà soát ngôn ngữ âm thanh nằm trong [VIDEO-AUDIO-AUDIT.md](VIDEO-AUDIO-AUDIT.md); báo cáo chỉ thống kê, không thay cấu hình video.
