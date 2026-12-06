# Story / Culture and Cuisine media

Edit **[public/data/province-media.json](public/data/province-media.json)**. Its 34 province records feed the existing [province-stories.js](province-stories.js) content model. Keep the top-level province keys and `provinceId` values unchanged: they connect each record to the existing content and map. No story text is duplicated. Each record has:

| Field | Renders in |
|---|---|
| `cultureImage` | Story cover at the top + Story card thumbnail |
| `cultureVideo` | Story video after the existing significance text |
| `cuisineImage` | Cuisine cover at the top + Cuisine card thumbnail |
| `cuisineVideo` | Cuisine video after the existing preparation text |
| `cultureMedia` / `cuisineMedia` | Optional additional media next to an existing text section |

The bundled [media-preview.png](public/images/media-preview.png) is an abstract layout swatch, **not verified cultural or food photography**. Preview captions show `slotLabel` and the exact configuration path. The image's `temporary` flag alone controls those captions. Media configuration never changes an entry's text, references or verification status.

## Replace an image and remove its preview label

1. Copy your actual photo into [public/images/](public/images/), for example `dak-lak-bun-do.webp`.
2. In `dak-lak.cuisineImage`, edit these fields (merge into the existing object):

```json
{
  "url": "./public/images/dak-lak-bun-do.webp",
  "alt": {
    "vi": "Mô tả chính xác những gì xuất hiện trong ảnh của bạn",
    "zh": "准确描述您照片中的实际内容"
  },
  "temporary": false
}
```

Describe the actual image in both languages. The URL is relative to the site root document, as shown above. Prefer WebP, PNG or JPEG, with enough resolution for the cover (roughly 960 px wide). Images crop to 8:5 with `object-fit: cover`; videos use 16:9.

3. Add **actual** photographer/owner credit to `attribution`, actual permission or license text to `license`, and the original source's HTTP(S) URL to `source`. Leave unknown fields empty; do not copy invented/example credits. These fields appear below real panel images. `verified` remains a separate editorial record and does not control rendering; only change it after checking the media.
4. Set `temporary: false` when replacing the swatch. This removes the development slot label, field path and preview notice from both the cover and its thumbnail. The `slotLabel` can stay in configuration for future editing. Do not label the bundled swatch as real photography.

## Fill a YouTube slot

In `dak-lak.cuisineVideo`, set `url`, and preferably a descriptive bilingual `title`:

```json
{
  "url": "https://www.youtube.com/watch?v=M7lc1UVf-VE",
  "title": { "vi": "Tiêu đề video của bạn", "zh": "您的视频标题" }
}
```

That URL illustrates accepted syntax only; it is not a cultural recommendation and is not saved in the inventory. Replace it with your own relevant video. `https://youtu.be/M7lc1UVf-VE` and `https://www.youtube.com/embed/M7lc1UVf-VE` also work. Use a full URL with an 11-character video ID. Arbitrary hosts, malformed IDs and unsafe schemes are rejected. The player URL is constructed from the validated ID on `www.youtube-nocookie.com`, with incoming playback parameters discarded and autoplay disabled.

Leave `url: ""` to show the labelled play-icon placeholder. A configured video still waits for the visitor to select **Open video player** before creating an iframe or contacting YouTube. The visitor then starts playback using YouTube's controls. Fullscreen is supported. Invalid URLs show a message without creating a player. For network/embed failures there is a timeout fallback, source link and manual unavailable-player button; a cross-origin YouTube error page cannot always be detected automatically. Closing the panel, changing language or switching entries removes the iframe.

## Add another image or video

Append objects to that province's `cultureMedia` or `cuisineMedia` array. Give each a unique `slotLabel`. `type` selects `image` or `video`; `section` selects an existing text anchor. No extra editorial section is created.

```json
[
  {
    "type": "image",
    "section": "intro",
    "url": "./public/images/media-preview.png",
    "alt": { "vi": "Ảnh xem trước tạm thời", "zh": "临时预览图片" },
    "temporary": true,
    "slotLabel": "Bắc Ninh / Story / Gallery 01",
    "attribution": "",
    "source": "",
    "license": "",
    "verified": false
  },
  {
    "type": "video",
    "section": "significance",
    "url": "",
    "title": "",
    "slotLabel": "Bắc Ninh / Story / Video 02",
    "source": "",
    "verified": false
  }
]
```

Story anchors: `intro`, `significance`. Cuisine anchors: `story`, `ingredients`, `preparation`, `localConnection`. Use those Cuisine names when adding to `cuisineMedia`. Media renders immediately after the selected text, before the next section. Multiple objects at the same anchor keep array order. Unknown anchors/types are ignored. Arrays are initially empty because no gallery structure existed. Remove an additional object to remove that slot; keep the cover and optional video objects for the standard layout.

## Slot inventory

All locations below are keys in **[public/data/province-media.json](public/data/province-media.json)**. Each row identifies one existing entry and its two slots. The card thumbnail reuses that entry's Cover; it is not a separate slot. Additional-media arrays start empty. Keep this table in sync if adding or renaming slots.

| Province | Entry | Cover label → configuration key | Video label → configuration key |
|---|---|---|---|
| Hà Nội | Story: Múa rối nước | Hà Nội / Story / Cover → `ha-noi.cultureImage` | Hà Nội / Story / Video 01 → `ha-noi.cultureVideo` |
| Hà Nội | Cuisine: Phở Hà Nội | Hà Nội / Cuisine / Cover → `ha-noi.cuisineImage` | Hà Nội / Cuisine / Video 01 → `ha-noi.cuisineVideo` |
| Cao Bằng | Story: Hát Then và đàn tính | Cao Bằng / Story / Cover → `cao-bang.cultureImage` | Cao Bằng / Story / Video 01 → `cao-bang.cultureVideo` |
| Cao Bằng | Cuisine: Bánh cuốn Cao Bằng | Cao Bằng / Cuisine / Cover → `cao-bang.cuisineImage` | Cao Bằng / Cuisine / Video 01 → `cao-bang.cuisineVideo` |
| Tuyên Quang | Story: Văn hóa hoa tam giác mạch Hà Giang | Tuyên Quang / Story / Cover → `tuyen-quang.cultureImage` | Tuyên Quang / Story / Video 01 → `tuyen-quang.cultureVideo` |
| Tuyên Quang | Cuisine: Thắng cố | Tuyên Quang / Cuisine / Cover → `tuyen-quang.cuisineImage` | Tuyên Quang / Cuisine / Video 01 → `tuyen-quang.cuisineVideo` |
| Điện Biên | Story: Múa Xòe Thái | Điện Biên / Story / Cover → `dien-bien.cultureImage` | Điện Biên / Story / Video 01 → `dien-bien.cultureVideo` |
| Điện Biên | Cuisine: Pa pỉnh tộp | Điện Biên / Cuisine / Cover → `dien-bien.cuisineImage` | Điện Biên / Cuisine / Video 01 → `dien-bien.cuisineVideo` |
| Lai Châu | Story: Nghề dệt thổ cẩm truyền thống của người Thái | Lai Châu / Story / Cover → `lai-chau.cultureImage` | Lai Châu / Story / Video 01 → `lai-chau.cultureVideo` |
| Lai Châu | Cuisine: Cơm lam | Lai Châu / Cuisine / Cover → `lai-chau.cuisineImage` | Lai Châu / Cuisine / Video 01 → `lai-chau.cuisineVideo` |
| Sơn La | Story: Múa Xòe của dân tộc Thái | Sơn La / Story / Cover → `son-la.cultureImage` | Sơn La / Story / Video 01 → `son-la.cultureVideo` |
| Sơn La | Cuisine: Pa pỉnh tộp | Sơn La / Cuisine / Cover → `son-la.cuisineImage` | Sơn La / Cuisine / Video 01 → `son-la.cuisineVideo` |
| Lào Cai | Story: Chợ phiên Sa Pa và trang phục truyền thống | Lào Cai / Story / Cover → `lao-cai.cultureImage` | Lào Cai / Story / Video 01 → `lao-cai.cultureVideo` |
| Lào Cai | Cuisine: Xôi ngũ sắc | Lào Cai / Cuisine / Cover → `lao-cai.cuisineImage` | Lào Cai / Cuisine / Video 01 → `lao-cai.cuisineVideo` |
| Thái Nguyên | Story: Văn hóa trà Thái Nguyên | Thái Nguyên / Story / Cover → `thai-nguyen.cultureImage` | Thái Nguyên / Story / Video 01 → `thai-nguyen.cultureVideo` |
| Thái Nguyên | Cuisine: Trà Thái Nguyên | Thái Nguyên / Cuisine / Cover → `thai-nguyen.cuisineImage` | Thái Nguyên / Cuisine / Video 01 → `thai-nguyen.cuisineVideo` |
| Lạng Sơn | Story: Hát Then và đàn tính | Lạng Sơn / Story / Cover → `lang-son.cultureImage` | Lạng Sơn / Story / Video 01 → `lang-son.cultureVideo` |
| Lạng Sơn | Cuisine: Vịt quay Lạng Sơn | Lạng Sơn / Cuisine / Cover → `lang-son.cuisineImage` | Lạng Sơn / Cuisine / Video 01 → `lang-son.cuisineVideo` |
| Quảng Ninh | Story: Di sản Phật giáo Yên Tử | Quảng Ninh / Story / Cover → `quang-ninh.cultureImage` | Quảng Ninh / Story / Video 01 → `quang-ninh.cultureVideo` |
| Quảng Ninh | Cuisine: Chả mực Hạ Long | Quảng Ninh / Cuisine / Cover → `quang-ninh.cuisineImage` | Quảng Ninh / Cuisine / Video 01 → `quang-ninh.cuisineVideo` |
| Bắc Ninh | Story: Dân ca Quan họ | Bắc Ninh / Story / Cover → `bac-ninh.cultureImage` | Bắc Ninh / Story / Video 01 → `bac-ninh.cultureVideo` |
| Bắc Ninh | Cuisine: Bánh phu thê | Bắc Ninh / Cuisine / Cover → `bac-ninh.cuisineImage` | Bắc Ninh / Cuisine / Video 01 → `bac-ninh.cuisineVideo` |
| Phú Thọ | Story: Tín ngưỡng thờ cúng Hùng Vương và nghi lễ tổ tiên | Phú Thọ / Story / Cover → `phu-tho.cultureImage` | Phú Thọ / Story / Video 01 → `phu-tho.cultureVideo` |
| Phú Thọ | Cuisine: Bánh tai | Phú Thọ / Cuisine / Cover → `phu-tho.cuisineImage` | Phú Thọ / Cuisine / Video 01 → `phu-tho.cuisineVideo` |
| Hải Phòng | Story: Văn hóa đánh bắt cá và ven biển Cát Bà | Hải Phòng / Story / Cover → `hai-phong.cultureImage` | Hải Phòng / Story / Video 01 → `hai-phong.cultureVideo` |
| Hải Phòng | Cuisine: Bánh đa cua | Hải Phòng / Cuisine / Cover → `hai-phong.cuisineImage` | Hải Phòng / Cuisine / Video 01 → `hai-phong.cuisineVideo` |
| Hưng Yên | Story: Nghệ thuật Chèo truyền thống | Hưng Yên / Story / Cover → `hung-yen.cultureImage` | Hưng Yên / Story / Video 01 → `hung-yen.cultureVideo` |
| Hưng Yên | Cuisine: Bánh cáy | Hưng Yên / Cuisine / Cover → `hung-yen.cuisineImage` | Hưng Yên / Cuisine / Video 01 → `hung-yen.cuisineVideo` |
| Ninh Bình | Story: Di sản Tràng An và văn hóa sông nước | Ninh Bình / Story / Cover → `ninh-binh.cultureImage` | Ninh Bình / Story / Video 01 → `ninh-binh.cultureVideo` |
| Ninh Bình | Cuisine: Thịt dê Ninh Bình | Ninh Bình / Cuisine / Cover → `ninh-binh.cuisineImage` | Ninh Bình / Cuisine / Video 01 → `ninh-binh.cuisineVideo` |
| Thanh Hóa | Story: Di sản lịch sử Lam Kinh | Thanh Hóa / Story / Cover → `thanh-hoa.cultureImage` | Thanh Hóa / Story / Video 01 → `thanh-hoa.cultureVideo` |
| Thanh Hóa | Cuisine: Nem chua Thanh Hóa | Thanh Hóa / Cuisine / Cover → `thanh-hoa.cuisineImage` | Thanh Hóa / Cuisine / Video 01 → `thanh-hoa.cuisineVideo` |
| Nghệ An | Story: Dân ca Ví, Giặm | Nghệ An / Story / Cover → `nghe-an.cultureImage` | Nghệ An / Story / Video 01 → `nghe-an.cultureVideo` |
| Nghệ An | Cuisine: Súp lươn Nghệ An | Nghệ An / Cuisine / Cover → `nghe-an.cuisineImage` | Nghệ An / Cuisine / Video 01 → `nghe-an.cuisineVideo` |
| Hà Tĩnh | Story: Dân ca Ví, Giặm | Hà Tĩnh / Story / Cover → `ha-tinh.cultureImage` | Hà Tĩnh / Story / Video 01 → `ha-tinh.cultureVideo` |
| Hà Tĩnh | Cuisine: Kẹo cu đơ | Hà Tĩnh / Cuisine / Cover → `ha-tinh.cuisineImage` | Hà Tĩnh / Cuisine / Video 01 → `ha-tinh.cuisineVideo` |
| Quảng Trị | Story: Di sản hang động Phong Nha–Kẻ Bàng | Quảng Trị / Story / Cover → `quang-tri.cultureImage` | Quảng Trị / Story / Video 01 → `quang-tri.cultureVideo` |
| Quảng Trị | Cuisine: Cháo bột Quảng Bình | Quảng Trị / Cuisine / Cover → `quang-tri.cuisineImage` | Quảng Trị / Cuisine / Video 01 → `quang-tri.cuisineVideo` |
| Huế | Story: Nhã nhạc cung đình Huế | Huế / Story / Cover → `hue.cultureImage` | Huế / Story / Video 01 → `hue.cultureVideo` |
| Huế | Cuisine: Bún bò Huế | Huế / Cuisine / Cover → `hue.cuisineImage` | Huế / Cuisine / Video 01 → `hue.cuisineVideo` |
| Đà Nẵng | Story: Nghề làm đèn lồng và lễ hội đèn lồng Hội An | Đà Nẵng / Story / Cover → `da-nang.cultureImage` | Đà Nẵng / Story / Video 01 → `da-nang.cultureVideo` |
| Đà Nẵng | Cuisine: Mì Quảng | Đà Nẵng / Cuisine / Cover → `da-nang.cuisineImage` | Đà Nẵng / Cuisine / Video 01 → `da-nang.cuisineVideo` |
| Quảng Ngãi | Story: Không gian văn hóa cồng chiêng Tây Nguyên | Quảng Ngãi / Story / Cover → `quang-ngai.cultureImage` | Quảng Ngãi / Story / Video 01 → `quang-ngai.cultureVideo` |
| Quảng Ngãi | Cuisine: Bún don | Quảng Ngãi / Cuisine / Cover → `quang-ngai.cuisineImage` | Quảng Ngãi / Cuisine / Video 01 → `quang-ngai.cuisineVideo` |
| Gia Lai | Story: Không gian văn hóa cồng chiêng Tây Nguyên | Gia Lai / Story / Cover → `gia-lai.cultureImage` | Gia Lai / Story / Video 01 → `gia-lai.cultureVideo` |
| Gia Lai | Cuisine: Phở khô Gia Lai | Gia Lai / Cuisine / Cover → `gia-lai.cuisineImage` | Gia Lai / Cuisine / Video 01 → `gia-lai.cuisineVideo` |
| Khánh Hòa | Story: Lễ hội và di sản Kate của người Chăm | Khánh Hòa / Story / Cover → `khanh-hoa.cultureImage` | Khánh Hòa / Story / Video 01 → `khanh-hoa.cultureVideo` |
| Khánh Hòa | Cuisine: Bún chả cá Nha Trang | Khánh Hòa / Cuisine / Cover → `khanh-hoa.cuisineImage` | Khánh Hòa / Cuisine / Video 01 → `khanh-hoa.cuisineVideo` |
| Lâm Đồng | Story: Không gian văn hóa cồng chiêng Tây Nguyên | Lâm Đồng / Story / Cover → `lam-dong.cultureImage` | Lâm Đồng / Story / Video 01 → `lam-dong.cultureVideo` |
| Lâm Đồng | Cuisine: Bánh căn Đà Lạt | Lâm Đồng / Cuisine / Cover → `lam-dong.cuisineImage` | Lâm Đồng / Cuisine / Video 01 → `lam-dong.cuisineVideo` |
| Đắk Lắk | Story: Văn hóa nhà dài Ê Đê và trình diễn cồng chiêng | Đắk Lắk / Story / Cover → `dak-lak.cultureImage` | Đắk Lắk / Story / Video 01 → `dak-lak.cultureVideo` |
| Đắk Lắk | Cuisine: Bún đỏ Buôn Ma Thuột | Đắk Lắk / Cuisine / Cover → `dak-lak.cuisineImage` | Đắk Lắk / Cuisine / Video 01 → `dak-lak.cuisineVideo` |
| Thành phố Hồ Chí Minh | Story: Cải lương Nam Bộ | Thành phố Hồ Chí Minh / Story / Cover → `ho-chi-minh-city.cultureImage` | Thành phố Hồ Chí Minh / Story / Video 01 → `ho-chi-minh-city.cultureVideo` |
| Thành phố Hồ Chí Minh | Cuisine: Cơm tấm | Thành phố Hồ Chí Minh / Cuisine / Cover → `ho-chi-minh-city.cuisineImage` | Thành phố Hồ Chí Minh / Cuisine / Video 01 → `ho-chi-minh-city.cuisineVideo` |
| Đồng Nai | Story: Văn hóa miệt vườn Nam Bộ | Đồng Nai / Story / Cover → `dong-nai.cultureImage` | Đồng Nai / Story / Video 01 → `dong-nai.cultureVideo` |
| Đồng Nai | Cuisine: Gỏi cá Biên Hòa | Đồng Nai / Cuisine / Cover → `dong-nai.cuisineImage` | Đồng Nai / Cuisine / Video 01 → `dong-nai.cuisineVideo` |
| Tây Ninh | Story: Nghi lễ và kiến trúc tôn giáo Cao Đài | Tây Ninh / Story / Cover → `tay-ninh.cultureImage` | Tây Ninh / Story / Video 01 → `tay-ninh.cultureVideo` |
| Tây Ninh | Cuisine: Bánh tráng phơi sương | Tây Ninh / Cuisine / Cover → `tay-ninh.cuisineImage` | Tây Ninh / Cuisine / Video 01 → `tay-ninh.cuisineVideo` |
| Cần Thơ | Story: Chợ nổi Cái Răng | Cần Thơ / Story / Cover → `can-tho.cultureImage` | Cần Thơ / Story / Video 01 → `can-tho.cultureVideo` |
| Cần Thơ | Cuisine: Bánh cống Sóc Trăng | Cần Thơ / Cuisine / Cover → `can-tho.cuisineImage` | Cần Thơ / Cuisine / Video 01 → `can-tho.cuisineVideo` |
| Vĩnh Long | Story: Lễ hội Ok Om Bok của người Khmer | Vĩnh Long / Story / Cover → `vinh-long.cultureImage` | Vĩnh Long / Story / Video 01 → `vinh-long.cultureVideo` |
| Vĩnh Long | Cuisine: Kẹo dừa Bến Tre | Vĩnh Long / Cuisine / Cover → `vinh-long.cuisineImage` | Vĩnh Long / Cuisine / Video 01 → `vinh-long.cuisineVideo` |
| Đồng Tháp | Story: Làng hoa Sa Đéc | Đồng Tháp / Story / Cover → `dong-thap.cultureImage` | Đồng Tháp / Story / Video 01 → `dong-thap.cultureVideo` |
| Đồng Tháp | Cuisine: Hủ tiếu Mỹ Tho | Đồng Tháp / Cuisine / Cover → `dong-thap.cuisineImage` | Đồng Tháp / Cuisine / Video 01 → `dong-thap.cuisineVideo` |
| Cà Mau | Story: Nghệ thuật Đờn ca tài tử Nam Bộ | Cà Mau / Story / Cover → `ca-mau.cultureImage` | Cà Mau / Story / Video 01 → `ca-mau.cultureVideo` |
| Cà Mau | Cuisine: Cua muối Rạch Gốc | Cà Mau / Cuisine / Cover → `ca-mau.cuisineImage` | Cà Mau / Cuisine / Video 01 → `ca-mau.cuisineVideo` |
| An Giang | Story: Lễ hội đua bò Bảy Núi | An Giang / Story / Cover → `an-giang.cultureImage` | An Giang / Story / Video 01 → `an-giang.cultureVideo` |
| An Giang | Cuisine: Bún cá Châu Đốc | An Giang / Cuisine / Cover → `an-giang.cuisineImage` | An Giang / Cuisine / Video 01 → `an-giang.cuisineVideo` |
