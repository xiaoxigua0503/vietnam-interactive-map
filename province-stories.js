import { CULTURAL_CONTENT } from './culture-data.js';

// The existing media inventory is the single editing surface for both cards and panels.
// Media availability never changes editorial verification statuses below.
let mediaInventory = {};
try {
  const response = await fetch(new URL('./public/data/province-media.json', import.meta.url));
  if (!response.ok) throw new Error(`Media inventory: ${response.status}`);
  mediaInventory = await response.json();
} catch (error) { console.warn('Media configuration unavailable:', error); }
const mediaByProvince = new Map(Object.entries(mediaInventory).map(([key, value]) => [value.provinceId, { ...value, configPath: `public/data/province-media.json → ${key}` }]));

// Editorial content plan for the current post-2025 province IDs. New stories,
// photographs and videos remain unpublished until their source/license is checked.
const drafts = {
  'Hà Nội': ['Múa rối nước', '河内水上木偶戏', 'Phở Hà Nội', 'Hanoi pho', '河内河粉'],
  'Cao Bằng': ['Hát Then và đàn tính', '天曲与弹簧琴', 'Bánh cuốn Cao Bằng', 'Cao Bang steamed rice rolls', '高平蒸米卷'],
  'Tuyên Quang': ['Văn hóa hoa tam giác mạch Hà Giang', '河江的荞麦花文化', 'Thắng cố', 'Hmong highland stew', '马肉杂碎汤'],
  'Điện Biên': ['Múa Xòe Thái', '泰族 Xòe 圆圈舞', 'Pa pỉnh tộp', 'Folded grilled fish', '折叠烤鱼'],
  'Lai Châu': ['Nghề dệt thổ cẩm truyền thống của người Thái', '泰族传统织锦', 'Cơm lam', 'Bamboo-tube rice', '竹筒饭'],
  'Sơn La': ['Múa Xòe của dân tộc Thái', '泰族 Xòe 圆圈舞', 'Pa pỉnh tộp', 'Folded grilled fish', '折叠烤鱼'],
  'Lào Cai': ['Chợ phiên Sa Pa và trang phục truyền thống', '沙坝民族集市与传统服饰', 'Xôi ngũ sắc', 'Five-colour sticky rice', '五色糯米饭'],
  'Thái Nguyên': ['Văn hóa trà Thái Nguyên', '传统茶文化', 'Trà Thái Nguyên', 'Thai Nguyen tea', '太原茶'],
  'Lạng Sơn': ['Hát Then và đàn tính', '天曲与弹簧琴', 'Vịt quay Lạng Sơn', 'Lang Son roast duck', '谅山烤鸭'],
  'Quảng Ninh': ['Di sản Phật giáo Yên Tử', '安子佛教遗产', 'Chả mực Hạ Long', 'Ha Long squid cake', '下龙鱿鱼饼'],
  'Bắc Ninh': ['Dân ca Quan họ', '官贺民歌', 'Bánh phu thê', 'Husband-and-wife cakes', '夫妻饼'],
  'Phú Thọ': ['Tín ngưỡng thờ cúng Hùng Vương và nghi lễ tổ tiên', '雄王祭祀与祖先仪式', 'Bánh tai', 'Phu Tho bánh tai', '富寿耳形糕'],
  'Hải Phòng': ['Văn hóa đánh bắt cá và ven biển Cát Bà', '吉婆渔业与海岸文化', 'Bánh đa cua', 'Hai Phong crab noodle soup', '海防蟹肉汤粉'],
  'Hưng Yên': ['Nghệ thuật Chèo truyền thống', '传统 chèo 戏曲', 'Bánh cáy', 'Hung Yen bánh cáy', '兴安彩糕'],
  'Ninh Bình': ['Di sản Tràng An và văn hóa sông nước', '长安遗产与河流文化', 'Thịt dê Ninh Bình', 'Ninh Binh goat meat', '宁平山羊肉'],
  'Thanh Hóa': ['Di sản lịch sử Lam Kinh', '蓝京历史遗产', 'Nem chua Thanh Hóa', 'Thanh Hoa fermented pork rolls', '清化发酵猪肉卷'],
  'Nghệ An': ['Dân ca Ví, Giặm', 'Ví Giặm 民歌', 'Súp lươn Nghệ An', 'Nghe An eel soup', '乂安鳝鱼汤'],
  'Hà Tĩnh': ['Dân ca Ví, Giặm', 'Ví Giặm 民歌', 'Kẹo cu đơ', 'Ha Tinh peanut candy', '河静花生糖'],
  'Quảng Trị': ['Di sản hang động Phong Nha–Kẻ Bàng', '峰牙—格邦洞穴遗产', 'Cháo bột Quảng Bình', 'Quang Binh thick rice-noodle soup', '广平粗米粉汤'],
  'Huế': ['Nhã nhạc cung đình Huế', '顺化宫廷雅乐', 'Bún bò Huế', 'Hue beef noodle soup', '顺化牛肉粉'],
  'Đà Nẵng': ['Nghề làm đèn lồng và lễ hội đèn lồng Hội An', '会安灯笼制作与灯会', 'Mì Quảng', 'Quang noodles', '广南面'],
  'Quảng Ngãi': ['Không gian văn hóa cồng chiêng Tây Nguyên', '西原锣钲文化', 'Bún don', 'Don clam noodle soup', 'Don 蛤蜊汤粉'],
  'Gia Lai': ['Không gian văn hóa cồng chiêng Tây Nguyên', '西原锣钲文化', 'Phở khô Gia Lai', 'Gia Lai dry pho', '嘉莱干河粉'],
  'Khánh Hòa': ['Lễ hội và di sản Kate của người Chăm', '占族 Kate 节与文化遗产', 'Bún chả cá Nha Trang', 'Nha Trang fish-cake noodle soup', '芽庄鱼饼米粉'],
  'Lâm Đồng': ['Không gian văn hóa cồng chiêng Tây Nguyên', '西原锣钲文化', 'Bánh căn Đà Lạt', 'Da Lat bánh căn', '大叻小煎米饼'],
  'Đắk Lắk': ['Văn hóa nhà dài Ê Đê và trình diễn cồng chiêng', '埃地族长屋文化与锣钲表演', 'Bún đỏ Buôn Ma Thuột', 'Buon Ma Thuot red noodle soup', '邦美蜀红汤粉'],
  'TP. Hồ Chí Minh': ['Cải lương Nam Bộ', '南部 cải lương 戏曲', 'Cơm tấm', 'Broken rice', '碎米饭'],
  'Đồng Nai': ['Văn hóa miệt vườn Nam Bộ', '南部果园文化', 'Gỏi cá Biên Hòa', 'Bien Hoa fish salad', '边和生鱼沙拉'],
  'Tây Ninh': ['Nghi lễ và kiến trúc tôn giáo Cao Đài', '高台教仪式与建筑', 'Bánh tráng phơi sương', 'Dew-dried rice paper', '露晒米纸'],
  'Cần Thơ': ['Chợ nổi Cái Răng', '丐冷水上集市', 'Bánh cống Sóc Trăng', 'Soc Trang bánh cống', '朔庄炸糕'],
  'Vĩnh Long': ['Lễ hội Ok Om Bok của người Khmer', '高棉 Ok Om Bok 节', 'Kẹo dừa Bến Tre', 'Ben Tre coconut candy', '槟椥椰子糖'],
  'Đồng Tháp': ['Làng hoa Sa Đéc', '沙沥花村', 'Hủ tiếu Mỹ Tho', 'My Tho rice-noodle soup', '美拖米粉汤'],
  'Cà Mau': ['Nghệ thuật Đờn ca tài tử Nam Bộ', '南部才子乐', 'Cua muối Rạch Gốc', 'Rach Goc fermented mud crab', '沥角盐渍泥蟹'],
  'An Giang': ['Lễ hội đua bò Bảy Núi', '七山斗牛节', 'Bún cá Châu Đốc', 'Chau Doc fish noodle soup', '朱笃鱼汤粉'],
};

const reviewedReferences = {
  'Hà Nội': { cuisine: [{ title: 'Vietnam Tourism: Famous Ha Noi Food', url: 'https://vietnam.travel/things-to-do/famous-hanoi-food-and-international-fine-dining' }] },
  'Cao Bằng': {
    culture: [{ title: 'UNESCO: Practices of Then by Tày, Nùng and Thái', url: 'https://ich.unesco.org/en/RL/practices-of-then-by-tay-nung-and-thai-ethnic-groups-in-viet-nam-01379' }],
    cuisine: [{ title: 'Vietnam Tourism: Cao Bang travel guide', url: 'https://www.vietnamtourism.com/en/cao-bang-vietnam' }],
  },
  'Tuyên Quang': { cuisine: [{ title: 'Viet Nam National Authority of Tourism: Thắng cố of Đồng Văn', url: 'https://dantoc.vietnamtourism.gov.vn/thang-co-nguoi-mong-net-am-thuc-rieng-co-tren-cao-nguyen-da-dong-van/' }] },
  'Điện Biên': {
    culture: [{ title: 'UNESCO: Xòe dance of the Tai people', url: 'https://ich.unesco.org/en/RL/art-of-xoe-dance-of-the-tai-people-in-viet-nam-01575' }],
    cuisine: [{ title: 'Viet Nam National Authority of Tourism: Điện Biên cuisine', url: 'https://vietnamtourism.vn/en/index.php/news/items/18553' }],
  },
  'Sơn La': {
    culture: [{ title: 'UNESCO: Xòe dance of the Tai people', url: 'https://ich.unesco.org/en/RL/art-of-xoe-dance-of-the-tai-people-in-viet-nam-01575' }],
    cuisine: [{ title: 'Viet Nam National Authority of Tourism: Pa pỉnh tộp', url: 'https://dantoc.vietnamtourism.gov.vn/en/pa-pinh-top-the-renowned-grilled-fish-specialty-in-the-culinary-culture-of-the-thai-people/' }],
  },
  'Bắc Ninh': { culture: [{ title: 'UNESCO: Quan Họ Bắc Ninh folk songs', url: 'https://ich.unesco.org/en/RL/quan-h-bc-ninh-folk-songs-00183' }] },
  'Phú Thọ': { culture: [{ title: 'UNESCO: Worship of Hùng kings in Phú Thọ', url: 'https://ich.unesco.org/en/RL/worship-of-hung-kings-in-phu-th-00735' }] },
  'Huế': { culture: [{ title: 'UNESCO: Nha Nhac, Vietnamese court music', url: 'https://ich.unesco.org/en/RL/nha-nhac-vietnamese-court-music-00074' }] },
  'Nghệ An': { culture: [{ title: 'UNESCO: Ví and Giặm folk songs of Nghệ Tĩnh', url: 'https://ich.unesco.org/en/RL/vi-and-giam-folk-songs-of-nghe-tinh-01008' }] },
  'Hà Tĩnh': { culture: [{ title: 'UNESCO: Ví and Giặm folk songs of Nghệ Tĩnh', url: 'https://ich.unesco.org/en/RL/vi-and-giam-folk-songs-of-nghe-tinh-01008' }] },
  'Đắk Lắk': { culture: [{ title: 'UNESCO: Space of gong culture', url: 'https://ich.unesco.org/en/RL/space-of-gong-culture-00120' }] },
  'Gia Lai': { culture: [{ title: 'UNESCO: Space of gong culture', url: 'https://ich.unesco.org/en/RL/space-of-gong-culture-00120' }] },
  'Lâm Đồng': { culture: [{ title: 'UNESCO: Space of gong culture', url: 'https://ich.unesco.org/en/RL/space-of-gong-culture-00120' }] },
  'Cà Mau': { culture: [{ title: 'UNESCO: Đờn ca tài tử music and song in southern Viet Nam', url: 'https://ich.unesco.org/en/RL/art-of-n-ca-tai-t-music-and-song-in-southern-viet-nam-00733' }] },
};

// First content batch: text below is grounded in the linked primary tourism /
// UNESCO references. Images and videos are still pending separate rights/media checks.
const reviewedText = {
  'Hà Nội': {
    cuisine: {
      story: {
        vi: 'Phở là một dấu ấn ẩm thực của Hà Nội: bánh phở mềm và thịt được chan nước dùng trong, thơm; món ăn hiện diện từ bữa sáng đến tối trong nhịp sống phố phường.',
        zh: '河粉是河内饮食的重要代表：柔软米粉与肉片浸在清澈鲜香的汤中，从早餐到晚餐都融入街巷日常。',
      },
      ingredients: ['Bánh phở / Rice noodles / 米粉', 'Nước dùng / Broth / 汤底', 'Thịt bò hoặc gà / Beef or chicken / 牛肉或鸡肉', 'Hành lá / Spring onion / 葱'],
      preparation: {
        vi: 'Nấu nước dùng đến khi thơm và trong, chần bánh phở, xếp thịt cùng hành lên trên rồi chan nước dùng nóng.',
        zh: '将汤底熬至清香，烫熟米粉，铺上肉片与葱，再浇入热汤。',
      },
      localConnection: {
        vi: 'Vietnam Tourism gọi phở là món ăn tiêu biểu của bản sắc ẩm thực Hà Nội; đây là một món ăn phổ biến tại các quán phố suốt ngày.',
        zh: '越南旅游局将河粉视为河内饮食文化的代表；它也是当地街头全天常见的日常餐食。',
      },
    },
  },
  'Cao Bằng': {
    culture: {
      intro: {
        vi: 'Then là thực hành nghi lễ của người Tày, Nùng và Thái. Thầy Then hát và gảy đàn tính để dẫn dắt hành trình tâm linh, gửi lời cầu an, sức khỏe và mùa màng.',
        zh: '天曲是岱依族、侬族和泰族的仪式实践。天师一边歌唱、一边弹奏弹簧琴，引领精神旅程并祈愿平安、健康与丰收。',
      },
      significance: {
        vi: 'Nghi lễ kết hợp lời hát, nhạc cụ và tri thức được truyền qua nhiều thế hệ; UNESCO ghi danh thực hành Then vào Danh sách Di sản văn hóa phi vật thể đại diện của nhân loại năm 2019.',
        zh: '仪式结合歌唱、乐器与代际传承的知识；联合国教科文组织于2019年将天曲实践列入人类非物质文化遗产代表作名录。',
      },
    },
    cuisine: {
      story: {
        vi: 'Bánh cuốn Cao Bằng có cách ăn riêng: bánh tráng mỏng, mềm được dùng cùng bát nước dùng nóng thay cho chén nước chấm thường thấy ở nhiều nơi.',
        zh: '高平蒸米卷有独特吃法：柔软薄米卷搭配热汤，而非许多地方常见的蘸汁。',
      },
      ingredients: ['Bột gạo / Rice batter / 米浆', 'Nước dùng nóng / Hot broth / 热汤'],
      preparation: {
        vi: 'Tráng lớp bột gạo mỏng bằng hơi nước, cuộn bánh khi còn mềm rồi dùng nóng với nước dùng.',
        zh: '将米浆薄薄蒸熟，趁柔软时卷起，并配热汤食用。',
      },
      localConnection: {
        vi: 'Cổng thông tin du lịch Việt Nam giới thiệu bánh cuốn ăn với nước dùng như một đặc sản của Cao Bằng; nguồn địa phương mô tả đây là bữa sáng quen thuộc.',
        zh: '越南旅游信息将配汤米卷列为高平特色；当地旅游资料也将其描述为常见早餐。',
      },
    },
  },
  'Tuyên Quang': {
    cuisine: {
      story: {
        vi: 'Thắng cố gắn với các phiên chợ vùng cao của cộng đồng H’Mông. Ở Đồng Văn, món hầm này được nấu theo nhiều biến thể thịt địa phương và thường là món ăn quây quần giữa phiên chợ.',
        zh: '马肉杂碎汤与赫蒙族高地集市相连。在同文，这道炖菜也有采用当地不同肉类的版本，常成为赶集时围坐分享的食物。',
      },
      ingredients: ['Thịt và nội tạng / Meat and offal / 肉类与内脏', 'Thảo quả / Black cardamom / 草果', 'Gừng, sả / Ginger and lemongrass / 姜与香茅', 'Gia vị rừng / Highland spices / 山地香料'],
      preparation: {
        vi: 'Thịt và nội tạng được làm nóng trước, sau đó hầm lâu trong nồi lớn cùng gia vị cho nước dùng đậm đà.',
        zh: '先将肉类与内脏煸热，再与香料一起放入大锅长时间炖煮，使汤味浓郁。',
      },
      localConnection: {
        vi: 'Nguồn tham khảo ghi nhận thắng cố tại chợ Đồng Văn thuộc tỉnh Tuyên Quang mới (khu vực Hà Giang trước sáp nhập), giúp món ăn gắn với một phần cụ thể của tỉnh hiện nay.',
        zh: '参考资料将同文集市的马肉杂碎汤定位于新设的宣光省（原河江地区），说明这道菜代表的是现省份中的特定区域。',
      },
    },
  },
  'Điện Biên': {
    culture: {
      intro: {
        vi: 'Xòe là điệu múa của cộng đồng người Thái, xuất hiện trong nghi lễ, đám cưới, lễ hội bản và sinh hoạt cộng đồng; điệu xòe vòng là hình thức phổ biến nhất.',
        zh: 'Xòe 是泰族社区的舞蹈，见于仪式、婚礼、村寨节庆与社区活动；圆圈舞是最常见的形式。',
      },
      significance: {
        vi: 'Những động tác nắm tay thành vòng tròn biểu đạt sự hòa hợp và gắn kết cộng đồng. UNESCO ghi danh nghệ thuật Xòe của người Thái năm 2021; Điện Biên là một trong những trung tâm thực hành được hồ sơ nêu tên.',
        zh: '人们手拉手围成圆圈，象征和谐与社区联结。联合国教科文组织于2021年列名泰族 Xòe 舞；奠边也是申报资料列出的实践中心之一。',
      },
    },
    cuisine: {
      story: {
        vi: 'Pa pỉnh tộp là cá suối nhồi gia vị, gập lại rồi nướng theo lối của người Thái vùng Tây Bắc. Tại Điện Biên, đây là một trong những món tiêu biểu trong giới thiệu ẩm thực Thái địa phương.',
        zh: 'Pa pỉnh tộp 是西北泰族将香料填入溪鱼、折叠后烤制的传统做法；它也是奠边当地泰族饮食介绍中的代表菜之一。',
      },
      ingredients: ['Cá suối / Stream fish / 溪鱼', 'Sả, gừng, rau thơm / Lemongrass, ginger and herbs / 香茅、姜与香草', 'Mắc khén / Mắc khén pepper / 马告'],
      preparation: {
        vi: 'Ướp cá với gia vị và rau thơm, nhồi phần gia vị vào bụng cá, gập cá lại rồi nướng trên than đến khi chín thơm.',
        zh: '用香料与香草腌鱼，将调料填入鱼腹，折叠后以炭火烤至熟透并散发香气。',
      },
      localConnection: {
        vi: 'Cơ quan du lịch quốc gia giới thiệu pa pỉnh tộp trong nhóm món phổ biến của ẩm thực người Thái ở Điện Biên; món ăn cũng hiện diện tại các tỉnh Tây Bắc lân cận.',
        zh: '越南国家旅游机构将 pa pỉnh tộp 列入奠边泰族常见菜肴；这道菜也流行于邻近的西北省份。',
      },
    },
  },
  'Sơn La': {
    culture: {
      intro: {
        vi: 'Xòe là điệu múa của cộng đồng người Thái, được thực hành trong nghi lễ, đám cưới, lễ hội và sinh hoạt cộng đồng; xòe vòng là hình thức phổ biến nhất.',
        zh: 'Xòe 是泰族社区的舞蹈，见于仪式、婚礼、节庆与社区活动；圆圈舞是最常见的形式。',
      },
      significance: {
        vi: 'Điệu múa truyền tải tinh thần cộng đồng, sự hiếu khách và bản sắc người Thái Tây Bắc. UNESCO ghi danh nghệ thuật Xòe của người Thái năm 2021; Sơn La là một trong những trung tâm thực hành được nêu trong hồ sơ.',
        zh: '舞蹈传递社区精神、好客之情与西北泰族身份。联合国教科文组织于2021年列名泰族 Xòe 舞；山罗是申报资料列出的实践中心之一。',
      },
    },
  },
};

export const PROVINCE_STORIES = Object.fromEntries(Object.entries(drafts).map(([provinceId, draft]) => {
  const [cultureVi, cultureZh, dishVi, dishEn, dishZh] = draft;
  const references = reviewedReferences[provinceId] ?? {};
  const facts = reviewedText[provinceId] ?? {};
  const media = mediaByProvince.get(provinceId) ?? {};
  return [provinceId, {
    provinceId,
    names: CULTURAL_CONTENT[provinceId].name,
    verificationStatus: 'needs-review',
    culture: {
      title: media.cultureTitle ?? { vi: cultureVi, zh: cultureZh }, intro: media.cultureIntro ?? null,
      significance: facts.culture?.significance ?? null,
      image: media.cultureImages?.[0]?.image, video: media.cultureVideo, images: media.cultureImages ?? [],
      mediaConfigPath: media.configPath,
      references: media.cultureVideo?.documentSource ? [{ title: 'Tư liệu chương trình · 活动资料', url: media.cultureVideo.documentSource }] : references.culture ?? [],
      status: facts.culture ? 'text-source-checked-video-pending' : references.culture ? 'source-found-story-review-pending' : 'needs-review',
    },
    cuisine: {
      name: { vi: dishVi, en: dishEn, zh: dishZh }, story: facts.cuisine?.story ?? { vi: null, zh: null },
      ingredients: facts.cuisine?.ingredients?.map((value) => {
        const [vi, en, zh] = value.split(' / '); return { vi, en, zh };
      }) ?? [],
      preparation: facts.cuisine?.preparation ?? { vi: null, zh: null },
      localConnection: facts.cuisine?.localConnection ?? { vi: null, zh: null },
      items: media.cuisineItems ?? [],
      image: (media.cuisineItems ?? []).find(pair => pair?.image?.url?.trim())?.image,
      mediaConfigPath: media.configPath,
      references: references.cuisine ?? [],
      status: facts.cuisine ? 'text-source-checked-image-pending' : references.cuisine ? 'source-found-image-and-story-review-pending' : 'needs-review',
    },
  }];
}));

export const STORY_CONTENT_REVIEW = 'needs-review';
