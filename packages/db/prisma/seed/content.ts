import { prisma } from '../../src'

interface ArticleCategorySeed {
  code: string
  name: string
  nameEn: string
  order: number
}

const DEMO_ARTICLE_CATEGORIES: ArticleCategorySeed[] = [
  { code: 'guide', name: 'Cẩm nang', nameEn: 'Guide', order: 0 },
  { code: 'tips', name: 'Kinh nghiệm', nameEn: 'Tips', order: 1 },
  { code: 'culture', name: 'Văn hóa', nameEn: 'Culture', order: 2 },
  { code: 'trends', name: 'Xu hướng', nameEn: 'Trends', order: 3 },
  { code: 'tailoring', name: 'May đo', nameEn: 'Tailoring', order: 4 },
]

interface ArticleSeed {
  slug: string
  category: string
  title: string
  titleEn: string | null
  excerpt: string
  excerptEn: string | null
  content: string
  contentEn: string | null
  thumbnail: string | null
  isPublished: boolean
  isFeatured: boolean
  publishedAt: Date | null
}

interface FaqTopicSeed {
  code: string
  name: string
  nameEn: string
  order: number
}

const DEFAULT_FAQ_TOPICS: FaqTopicSeed[] = [
  { code: 'sizing', name: 'Số đo & size', nameEn: 'Sizing & measurements', order: 0 },
  { code: 'shipping', name: 'Giao hàng', nameEn: 'Shipping', order: 1 },
  { code: 'materials', name: 'Chất liệu & bảo quản', nameEn: 'Fabrics & care', order: 2 },
  { code: 'refunds', name: 'Đổi trả & hoàn tiền', nameEn: 'Returns & refunds', order: 3 },
]

interface FaqSeed {
  id: string
  category: 'sizing' | 'shipping' | 'materials' | 'refunds'
  order: number
  isActive: boolean
  question: string
  questionEn: string | null
  answer: string
  answerEn: string | null
}

const DEMO_ARTICLES: ArticleSeed[] = [
  {
    slug: 'giu-nep-lua-to-tam-trong-mua-am',
    category: 'guide',
    title: 'Giữ nếp lụa tơ tằm trong những ngày ẩm gió Tây Bắc',
    titleEn: 'Caring for Mulberry Silk Ao Dai in Humid Highland Weather',
    excerpt:
      'Vài thói quen nhỏ khi giặt tay, phơi râm và treo áo lụa trên mắc gỗ bọc vải để tà áo giữ được độ rủ dịu dàng qua nhiều mùa.',
    excerptEn:
      'Simple habits for handwashing, shade-drying and storing mulberry silk Ao Dai so every drape stays soft season after season.',
    content: [
      '## Lắng nghe thớ tơ trước khi chạm nước',
      'Lụa tơ tằm dệt tay ở vùng cao có độ bóng trầm và hơi thở riêng của sợi tự nhiên. Sau mỗi buổi lễ hoặc dịp mặc ngắn, chị chỉ cần giũ nhẹ bụi rồi treo ở nơi thoáng gió vài giờ, không nhất thiết phải giặt ngay nếu áo chưa vương mồ hôi hay vết bẩn.',
      '> Lụa sợ nắng gắt và nước nóng hơn bất cứ điều gì — càng nhẹ tay, mặt vải càng bền màu theo năm tháng.',
      '## Giặt tay với nước mát và dầu gội dịu nhẹ',
      'Khi cần giặt, pha vài giọt nước giặt trung tính hoặc dầu gội thảo mộc vào chậu nước mát dưới ba mươi độ. Nhúng áo và bóp nhẹ từ thân xuống tà trong khoảng hai phút, tuyệt đối không vò xoắn hay dùng bàn chải chà lên phần cổ và tay áo.',
      'Xả lại hai lần bằng nước sạch rồi đặt áo lên khăn bông dày, cuộn tròn và ấn nhẹ cho thấm bớt nước. Phơi ngang trên sào bọc vải dưới mái hiên râm mát, tránh ánh nắng trực tiếp làm sợi tơ giòn và ngả màu.',
      '## Là hơi mặt trái và cất giữ theo mùa',
      'Ủi khi áo còn hơi ẩm nhẹ ở chế độ nhiệt thấp nhất, luôn lót thêm một lớp vải cotton mỏng hoặc là từ mặt trái. Cuối mùa, gói áo trong túi vải cotton thoáng khí cùng một túi thơm gỗ tuyết tùng nhỏ thay vì bọc kín bằng túi ni lông.',
    ].join('\n\n'),
    contentEn: [
      '## Listen to the weave before washing',
      'Hand-loomed mulberry silk carries a quiet lustre that responds best to gentle care. After a short outing without visible marks, airing the garment on a wide padded hanger for a few hours is often enough before returning it to your wardrobe.',
      '> Silk fears harsh sunlight and hot water above all — the gentler your touch, the longer the natural sheen endures.',
      '## Cool water and a light press',
      'When washing is needed, dissolve a few drops of pH-neutral detergent in cool water below thirty degrees Celsius. Submerge and press softly for two minutes without wringing or scrubbing around the collar and seams.',
      'Rinse twice in clean water, then roll the Ao Dai inside a thick cotton towel to lift excess moisture. Dry flat or over a padded bar in deep shade so direct sun never dulls the dye.',
      '## Steam from the reverse and store in cotton',
      'Press while slightly damp at the lowest heat setting, always from the inside or through a thin pressing cloth. Between seasons, keep the dress in a breathable cotton bag rather than sealed plastic.',
    ].join('\n\n'),
    thumbnail: '/images/ex1.jpg',
    isPublished: true,
    isFeatured: true,
    publishedAt: new Date('2026-11-18T08:00:00+07:00'),
  },
  {
    slug: 'cach-do-ba-vong-tai-nha-truoc-khi-dat-may',
    category: 'tailoring',
    title: 'Cách tự lấy số đo áo dài tại nhà chuẩn như thợ tiệm',
    titleEn: 'How to Take Accurate Ao Dai Measurements at Home',
    excerpt:
      'Hướng dẫn từng bước đo vòng ngực, eo, mông, rộng vai và dài tà chỉ với một sợi thước dây mềm để chiếc áo may từ xa vẫn ôm vừa vặn.',
    excerptEn:
      'Step-by-step home measuring notes for bust, waist, hips, shoulder and length so remote bespoke orders drape cleanly.',
    content: [
      '## Chuẩn bị trước khi cầm thước dây',
      'Để số đo phản ánh đúng phom người khi mặc áo dài, chị nên mặc đúng loại nội y sẽ dùng hôm mặc áo và đứng thẳng tự nhiên trước gương. Nếu có người thân cầm thước giúp, kết quả sẽ chính xác hơn tự xoay người nhìn số.',
      '> Đừng hóp bụng hay kéo căng thước dây quá mức — thợ may luôn trừ hao theo độ giãn riêng của từng chất liệu.',
      '## Bốn số đo cốt lõi quyết định phom áo',
      'Đo vòng ngực qua điểm đầy nhất giữ thước song song với mặt sàn. Đo vòng eo tại phần thắt nhỏ nhất trên rốn khoảng hai đến ba phân. Vòng mông lấy ở điểm nở nhất để tà áo khi bước đi không bị căng kéo.',
      'Với rộng vai, đặt thước từ điểm gồ xương vai bên trái sang bên phải men theo đường cong sau gáy. Chiều dài áo đo từ đốt sống cổ gáy xuống độ dài mong muốn khi đã mang giày gót vừa ý.',
      '## Gửi kèm ghi chú dáng người cho thợ cắt',
      'Ngoài các con số cơ bản, nếu chị có vai hơi xuôi, bắp tay tròn hoặc thích cổ cao hai phân hay ba phân, hãy ghi chú thêm trong hồ sơ số đo. Xưởng Thiên Canh sẽ đối chiếu lại và gọi xác nhận trước khi xuống kéo cắt vải.',
    ].join('\n\n'),
    contentEn: [
      '## Before picking up the measuring tape',
      'Wear the exact undergarments you plan to pair with your Ao Dai and stand relaxed in front of a mirror. Having a family member read the tape prevents twisting your shoulders and skewing the numbers.',
      '> Keep the tape level and snug without pulling tight — our tailors already account for each fabric drape and ease.',
      '## Four core measurements for a clean silhouette',
      'Measure the bust across its fullest point keeping the tape parallel to the floor. Take the waist around the narrowest natural crease, and the hips around the widest curve so both panels fall smoothly while walking.',
      'Measure shoulder width from one shoulder bone tip across the base of the neck to the other, and dress length from the nape down while wearing your intended heel height.',
      '## Share posture notes with our cutters',
      'If you prefer a lower mandarin collar, extra ease around the upper arm or have sloped shoulders, note that in your measurement profile so our pattern maker confirms every detail before cutting.',
    ].join('\n\n'),
    thumbnail: '/images/ex3.jpg',
    isPublished: true,
    isFeatured: false,
    publishedAt: new Date('2026-11-15T08:00:00+07:00'),
  },
  {
    slug: 'chon-mau-ao-dai-cuoi-ton-da-va-dang-nguoi',
    category: 'tips',
    title: 'Cách chọn sắc áo dài cưới hài hòa với làn da và không gian lễ',
    titleEn: 'Choosing Wedding Ao Dai Hues for Skin Tone and Venue',
    excerpt:
      'Gợi ý chọn sắc đỏ đô trầm, vàng kem ngà hay hồng phấn dịu từ chất liệu gấm và lụa để tà áo ăn ảnh trong cả lễ gia tiên lẫn tiệc tối.',
    excerptEn:
      'Notes on pairing deep crimson, ivory gold and soft blush across brocade and silk for morning ceremonies and evening receptions.',
    content: [
      '## Ánh sáng lễ gia tiên khác với đèn tiệc tối',
      'Buổi sáng làm lễ tại nhà thường có ánh sáng tự nhiên dịu, giúp các gam đỏ son trầm, hồng phấn hay kem ngà lên màu rất thật và giữ được độ mềm của nếp lụa. Với tiệc tối nhiều ánh đèn vàng ấm, bề mặt gấm nổi hoa hoặc thêu chỉ tơ mảnh lại giúp bắt sáng vừa đủ mà không bị chói.',
      '> Một sắc áo đẹp là sắc áo khiến gương mặt cô dâu sáng lên tự nhiên ngay cả khi chưa trang điểm đậm.',
      '## Cân bằng họa tiết theo vóc dáng',
      'Với dáng người nhỏ nhắn, hoa văn nhỏ thêu rải dọc thân hoặc điểm nhẹ ở ngực và tay lỡ tạo cảm giác thanh thoát hơn họa tiết bản lớn chạy ngang tà.',
    ].join('\n\n'),
    contentEn: [
      '## Morning daylight versus warm evening lighting',
      'Natural daylight in morning family ceremonies flatters muted crimson, blush and warm ivory silk without harsh glare. Under warm evening lights, subtle jacquard weaves and fine silk embroidery catch light softly.',
      '> The right hue brightens your complexion naturally without overpowering delicate heirloom accessories.',
      '## Balancing motifs with silhouette',
      'Petite silhouettes shine with delicate vertical floral vines along the placket and cuffs rather than heavy horizontal borders.',
    ].join('\n\n'),
    thumbnail: '/images/ex2.jpg',
    isPublished: true,
    isFeatured: false,
    publishedAt: new Date('2026-11-12T08:00:00+07:00'),
  },
  {
    slug: 'ao-dai-tay-lo-va-phom-suong-nhip-song-hien-dai',
    category: 'trends',
    title: 'Áo dài tay lỡ và phom suông: nét thanh lịch cho ngày thường',
    titleEn: 'Three-Quarter Sleeves and Relaxed Drape for Everyday Wear',
    excerpt:
      'Cổ thuyền thấp, tay lỡ thoáng mát cùng chất vải tơ tằm pha linen đang đưa áo dài trở lại trong những buổi dạo phố và gặp gỡ đầu năm.',
    excerptEn:
      'Low boat necklines, airy three-quarter sleeves and silk-linen blends bring the Ao Dai gracefully into everyday outings.',
    content: [
      '## Phom dáng nhẹ vai, thoáng cổ cho ngày nắng',
      'Không còn bó buộc trong hàng khuy cổ cao cứng, nhiều mẫu áo dài may mặc thường ngày chuyển sang cổ tròn viền mảnh hoặc cổ trụ thấp hai phân. Phần eo thả nhẹ theo dáng suông truyền thống giúp chị em thoải mái di chuyển suốt cả ngày.',
      '> Vẻ đẹp của tà áo hiện đại nằm ở sự tự nhiên khi bước đi chứ không phải những đường chiết eo quá gắt.',
      '## Phối cùng guốc mộc và túi cói thủ công',
      'Chỉ cần thêm một đôi guốc gỗ quai nhung hoặc túi vải thô dệt tay, tà áo dài tay lỡ đã đủ chỉn chu cho buổi trà chiều hay sự kiện nghệ thuật.',
    ].join('\n\n'),
    contentEn: [
      '## Breathable necklines and gentle waist ease',
      'Stepping away from stiff high collars, everyday Ao Dai favor slender boat necklines and soft stand collars with an unrestrictive drape through the waist.',
      '> Modern elegance lies in effortless movement rather than tight tailoring.',
      '## Pairing with wooden clogs and woven accessories',
      'A pair of velvet-strap wooden clogs or a handwoven linen pouch completes the look for gallery visits and afternoon tea.',
    ].join('\n\n'),
    thumbnail: '/images/ex4.jpg',
    isPublished: true,
    isFeatured: false,
    publishedAt: new Date('2026-11-08T08:00:00+07:00'),
  },
  {
    slug: 'hoa-tiet-chim-hac-va-hoa-sen-tren-ta-ao-truyen-thong',
    category: 'culture',
    title: 'Ý nghĩa họa tiết hạc trắng và hoa sen trên từng mũi thêu tay',
    titleEn: 'Symbolism of Cranes and Lotus Motifs in Hand Embroidery',
    excerpt:
      'Mỗi đồ án sen, hạc hay vân mây cổ không chỉ để trang trí mà còn gửi gắm lời chúc an yên và bền chặt của người thợ gửi qua từng đường chỉ.',
    excerptEn:
      'How lotus blossoms, cranes and cloud scrolls carry wishes of quiet grace and longevity across every hand-stitched panel.',
    content: [
      '## Từng đường chỉ tơ nhuộm thảo mộc',
      'Trước khi đặt mũi kim đầu tiên lên tà áo, nghệ nhân thêu phải chọn độ mảnh của sợi chỉ sao cho cánh sen chuyển sắc êm mà không làm co rút mặt lụa mỏng. Mỗi bông sen hoàn chỉnh có thể cần ba đến năm sắc hồng và trắng ngà chuyển tiếp.',
      '> Chỉ thêu tay có độ óng tự nhiên theo góc sáng — điều mà mũi thêu công nghiệp khó lòng lặp lại.',
      '## Họa tiết cổ trong bối cảnh đương đại',
      'Khi đưa lên áo dài Thiên Canh, các họa tiết hạc trắng và vân mây được tiết chế mật độ vừa phải để tôn khoảng thở thanh tịnh của nền vải trơn.',
    ].join('\n\n'),
    contentEn: [
      '## Natural dye transitions in fine silk thread',
      'Before stitching onto delicate silk, embroiderers split each thread finely so petals blend across three to five soft tones without puckering the fabric.',
      '> Hand embroidery shifts lustre with every step in daylight — a depth machine stitches rarely capture.',
      '## Ancient motifs with room to breathe',
      'Across our collections, cranes and cloud scrolls are placed with generous negative space so the woven silk remains the quiet centerpiece.',
    ].join('\n\n'),
    thumbnail: '/images/ex6.jpg',
    isPublished: true,
    isFeatured: false,
    publishedAt: new Date('2026-11-04T08:00:00+07:00'),
  },
  {
    slug: 'cau-chuyen-gam-det-thu-cong-va-hoa-van-sen',
    category: 'culture',
    title: 'Chuyện khung cửi dệt gấm hoa sen và những đường kim chậm rãi',
    titleEn: 'Behind the Lotus Brocade Loom and Unhurried Tailoring',
    excerpt:
      'Gấm tơ truyền thống cần nhiều ngày lên sợi mới ra một tấm vải nổi hoa chìm tinh tế, hợp với những tà áo mặc trong dịp sum họp.',
    excerptEn:
      'Traditional jacquard brocade takes days on the loom before reaching our cutting table for celebratory Ao Dai.',
    content: [
      '## Mặt vải nổi hoa từ những sợi chỉ đan chéo',
      'Khác với vải in bề mặt, hoa văn trên tấm gấm hiện lên nhờ cách nâng hạ từng nhóm sợi dọc ngang ngay trên khung cửi. Khi ánh sáng nghiêng qua tà áo, cánh sen chìm lúc ẩn lúc hiện tạo chiều sâu rất dịu cho người mặc.',
      '> Một khúc gấm đẹp không vội vàng — thợ cắt phải canh đúng chiều hoa rơi từ ngực xuống gấu trước khi đặt phấn.',
      '## Cắt may và thêu đính tại xưởng Thiên Canh',
      'Với vải gấm có độ đứng vừa phải, người thợ thường giữ đường sườn thanh gọn và khâu tay phần cổ đứng cùng hàng khuy bấm giấu bên sườn. Những chi tiết cườm nhỏ nếu có cũng chỉ điểm nhẹ dọc vai áo để giữ trọn vẻ nền nã của mặt gấm.',
    ].join('\n\n'),
    contentEn: null,
    thumbnail: '/images/ex5.jpg',
    isPublished: false,
    isFeatured: false,
    publishedAt: null,
  },
]

const DEMO_FAQS: FaqSeed[] = [
  {
    id: '7f1c2a30-0000-4000-8000-000000000001',
    category: 'sizing',
    order: 0,
    isActive: true,
    question: 'Mình ở xa không qua tiệm đo trực tiếp thì đặt may đo thế nào?',
    questionEn: 'How can I order a made-to-measure Ao Dai if I live far from the atelier?',
    answer:
      'Chị chỉ cần chọn mục May theo số đo khi đặt hàng và điền chiều cao, cân nặng cùng 3 vòng hoặc lưu sẵn trong Hồ sơ số đo.\nTrong 24 giờ sau khi nhận đơn, thợ tư vấn của Thiên Canh sẽ gọi xác nhận lại từng số đo và gửi video hướng dẫn đo bổ sung nếu cần trước khi cắt vải.',
    answerEn:
      'Select Custom Fit at checkout and enter your height, weight and core measurements in your profile.\nWithin 24 hours, our fitter will call to double-check each figure and send a short measuring guide if anything needs adjustment before we cut the fabric.',
  },
  {
    id: '7f1c2a30-0000-4000-8000-000000000002',
    category: 'sizing',
    order: 1,
    isActive: true,
    question: 'Áo may sẵn và áo may theo số đo có chênh lệch giá nhiều không?',
    questionEn: 'Is there a price difference between ready-to-wear and made-to-measure?',
    answer:
      'Áo may theo số đo tiêu chuẩn không tính thêm phụ phí công may riêng; chỉ trường hợp số đo vượt ngưỡng bigsize (theo bảng size của từng dáng áo) mới cộng thêm phần vải phát sinh và luôn hiển thị rõ trước khi chị xác nhận đơn.',
    answerEn:
      'Standard custom-fit orders carry no extra tailoring fee. Only measurements above a garment’s plus-size threshold include a fabric surcharge, always shown clearly before checkout.',
  },
  {
    id: '7f1c2a30-0000-4000-8000-000000000003',
    category: 'shipping',
    order: 0,
    isActive: true,
    question: 'Đơn may đo mất bao lâu mới hoàn thiện và giao tới tay khách?',
    questionEn: 'How long does a bespoke order take to tailor and deliver?',
    answer:
      'Áo may sẵn giao trong 2–4 ngày làm việc. Đơn may đo thường hoàn thiện tại xưởng sau 7–10 ngày (với mẫu thêu đính tay cầu kỳ có thể 12–14 ngày), sau đó chuyển phát nhanh 2–3 ngày.\nChị có thể xem tiến độ từng công đoạn (cắt vải, may ráp, thêu đính, kiểm form) ngay trong mục Đơn hàng của tôi.',
    answerEn:
      'Ready-to-wear orders ship within 2–4 working days. Made-to-measure garments take 7–10 days in the workshop (12–14 days for intricate hand embroidery), plus 2–3 days for courier delivery.\nYou can follow every workshop step live on your order tracking page.',
  },
  {
    id: '7f1c2a30-0000-4000-8000-000000000004',
    category: 'materials',
    order: 0,
    isActive: true,
    question: 'Vải lụa tơ tằm và tơ linen có bị co sau lần giặt đầu không?',
    questionEn: 'Do silk and linen fabrics shrink after the first wash?',
    answer:
      'Trước khi đưa lên bàn cắt, toàn bộ cây vải tự nhiên tại Thiên Canh đều được xử lý xả nước mát và hấp ổn định thớ sợi nên độ co gần như không đáng kể.\nKhi về nhà, chị chỉ cần giặt tay với nước mát và phơi râm là phom áo giữ ổn định lâu dài.',
    answerEn:
      'All natural fabrics at Thiên Canh are pre-washed and steamed before pattern cutting, keeping subsequent shrinkage minimal when handwashed in cool water and dried in the shade.',
  },
  {
    id: '7f1c2a30-0000-4000-8000-000000000005',
    category: 'refunds',
    order: 0,
    isActive: true,
    question: 'Áo may đo nhận về bị chật hoặc rộng một chút thì có được sửa miễn phí không?',
    questionEn: 'Can a custom-fit Ao Dai be altered for free if the fit feels slightly tight or loose?',
    answer:
      'Tất cả áo dài may đo của Thiên Canh đều được nới/bóp chỉnh sửa hoàn toàn miễn phí trong 30 ngày kể từ ngày nhận hàng.\nMỗi đường sườn luôn được chừa biên vải khoảng 2 cm để thợ có thể điều chỉnh lại vừa vặn mà không ảnh hưởng dáng tà.',
    answerEn:
      'Every made-to-measure Ao Dai includes complimentary alterations within 30 days of delivery. Each side seam is sewn with a 2 cm allowance so we can tailor the fit cleanly.',
  },
  {
    id: '7f1c2a30-0000-4000-8000-000000000006',
    category: 'refunds',
    order: 1,
    isActive: false,
    question: 'Chương trình thu đổi áo dài cũ dịp Tết (tạm ẩn ngoài mùa)',
    questionEn: null,
    answer:
      'Thông tin tạm ẩn để cập nhật lịch tiếp nhận mùa mới vào tháng Chạp.',
    answerEn: null,
  },
]

/**
 * Dữ liệu mẫu Nội dung & FAQ (bài viết tin tức, đánh giá/bình luận mẫu + câu hỏi thường gặp cho admin)
 */
export async function seedContent(authorId: string, customerId?: string | null) {
  for (const cat of DEMO_ARTICLE_CATEGORIES) {
    await prisma.articleCategory.upsert({
      where: { code: cat.code },
      update: { name: cat.name, nameEn: cat.nameEn, order: cat.order },
      create: cat,
    })
  }

  for (const topic of DEFAULT_FAQ_TOPICS) {
    await prisma.faqTopic.upsert({
      where: { code: topic.code },
      update: { name: topic.name, nameEn: topic.nameEn, order: topic.order, isSystem: false },
      create: { ...topic, isSystem: false },
    })
  }

  const seededArticles: Record<string, string> = {}
  for (const article of DEMO_ARTICLES) {
    const saved = await prisma.article.upsert({
      where: { slug: article.slug },
      update: { ...article, authorId },
      create: { ...article, authorId },
      select: { id: true, slug: true },
    })
    seededArticles[saved.slug] = saved.id
  }

  if (customerId) {
    const silkCareId = seededArticles['giu-nep-lua-to-tam-trong-mua-am']
    const measureId = seededArticles['cach-do-ba-vong-tai-nha-truoc-khi-dat-may']

    if (silkCareId) {
      await prisma.articleFeedback.upsert({
        where: { articleId_userId: { articleId: silkCareId, userId: customerId } },
        update: { vote: 'LIKE', rating: 5 },
        create: {
          id: '7f1c2a70-0000-4000-8000-000000000001',
          articleId: silkCareId,
          userId: customerId,
          vote: 'LIKE',
          rating: 5,
        },
      })

      const rootCommentId = '7f1c2a80-0000-4000-8000-000000000001'
      const shopReplyId = '7f1c2a80-0000-4000-8000-000000000002'
      await prisma.articleComment.upsert({
        where: { id: rootCommentId },
        update: { likeCount: 1, dislikeCount: 0 },
        create: {
          id: rootCommentId,
          articleId: silkCareId,
          userId: customerId,
          content: 'Bài viết rất chi tiết và dễ hiểu. Mình đã áp dụng cách phơi trong bóng râm, áo lụa giữ màu tốt hơn hẳn.',
          status: 'APPROVED',
          likeCount: 1,
          dislikeCount: 0,
        },
      })

      await prisma.articleComment.upsert({
        where: { id: shopReplyId },
        update: { replyToUserId: customerId, replyToCommentId: rootCommentId },
        create: {
          id: shopReplyId,
          articleId: silkCareId,
          parentId: rootCommentId,
          replyToUserId: customerId,
          replyToCommentId: rootCommentId,
          userId: authorId,
          isAuthorReply: true,
          content: 'Cảm ơn chị đã chia sẻ! Chúc chị luôn giữ được tà áo đẹp như mới.',
          status: 'APPROVED',
        },
      })

      await prisma.articleComment.upsert({
        where: { id: '7f1c2a80-0000-4000-8000-000000000005' },
        update: {},
        create: {
          id: '7f1c2a80-0000-4000-8000-000000000005',
          articleId: silkCareId,
          parentId: rootCommentId,
          replyToUserId: authorId,
          replyToCommentId: shopReplyId,
          userId: customerId,
          isAuthorReply: false,
          content: 'Cảm ơn tiệm, sắp tới mình sẽ ghé đặt thêm một chiếc màu cốm nhạt ạ!',
          status: 'PENDING',
        },
      })

      await prisma.articleComment.upsert({
        where: { id: '7f1c2a80-0000-4000-8000-000000000003' },
        update: {},
        create: {
          id: '7f1c2a80-0000-4000-8000-000000000003',
          articleId: silkCareId,
          userId: customerId,
          content: 'Có thể làm thêm bài về cách chọn chất liệu cho mùa hè không ạ? Mình hay bị nóng khi mặc gấm.',
          status: 'PENDING',
        },
      })

      await prisma.articleCommentLike.upsert({
        where: { commentId_userId: { commentId: rootCommentId, userId: authorId } },
        update: { vote: 'LIKE' },
        create: {
          id: '7f1c2a90-0000-4000-8000-000000000001',
          commentId: rootCommentId,
          userId: authorId,
          vote: 'LIKE',
        },
      })
    }

    if (measureId) {
      await prisma.articleFeedback.upsert({
        where: { articleId_userId: { articleId: measureId, userId: customerId } },
        update: { vote: 'LIKE', rating: 4 },
        create: {
          id: '7f1c2a70-0000-4000-8000-000000000002',
          articleId: measureId,
          userId: customerId,
          vote: 'LIKE',
          rating: 4,
        },
      })

      await prisma.articleComment.upsert({
        where: { id: '7f1c2a80-0000-4000-8000-000000000004' },
        update: {},
        create: {
          id: '7f1c2a80-0000-4000-8000-000000000004',
          articleId: measureId,
          userId: customerId,
          content: 'Nhờ hướng dẫn đo đốt sống cổ gáy mình đã tự đo cho mẹ khá chuẩn.',
          status: 'APPROVED',
        },
      })
    }

    // Đồng bộ bộ đếm cache theo dữ liệu thực tế trong DB
    for (const articleId of Object.values(seededArticles)) {
      const [likeCount, dislikeCount, ratingAgg, commentCount] = await Promise.all([
        prisma.articleFeedback.count({ where: { articleId, vote: 'LIKE' } }),
        prisma.articleFeedback.count({ where: { articleId, vote: 'DISLIKE' } }),
        prisma.articleFeedback.aggregate({
          where: { articleId, rating: { not: null } },
          _sum: { rating: true },
          _count: { rating: true },
        }),
        prisma.articleComment.count({
          where: {
            articleId,
            status: 'APPROVED',
            deletedAt: null,
            OR: [{ parentId: null }, { parent: { status: 'APPROVED', deletedAt: null } }],
          },
        }),
      ])
      await prisma.article.update({
        where: { id: articleId },
        data: {
          likeCount,
          dislikeCount,
          ratingSum: ratingAgg._sum.rating ?? 0,
          ratingCount: ratingAgg._count.rating,
          commentCount,
        },
      })
    }
  }

  for (const faq of DEMO_FAQS) {
    const { id, ...data } = faq
    await prisma.faq.upsert({
      where: { id },
      update: data,
      create: { id, ...data },
    })
  }

  // Seed đánh giá sản phẩm mẫu (gồm APPROVED có media + phản hồi 1 cấp @tag, PENDING chờ duyệt, HIDDEN)
  if (customerId) {
    const sampleProducts = await prisma.product.findMany({
      take: 2,
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    })
    const firstProduct = sampleProducts[0]
    const secondProduct = sampleProducts[1] ?? firstProduct

    if (firstProduct) {
      const approvedReviewId = '7f1c2b10-0000-4000-8000-000000000001'
      const pendingReviewId = '7f1c2b10-0000-4000-8000-000000000002'
      const hiddenReviewId = '7f1c2b10-0000-4000-8000-000000000003'
      const shopReplyId = '7f1c2b20-0000-4000-8000-000000000001'
      const customerFollowupId = '7f1c2b20-0000-4000-8000-000000000002'

      await prisma.review.upsert({
        where: { id: approvedReviewId },
        update: {},
        create: {
          id: approvedReviewId,
          productId: firstProduct.id,
          userId: customerId,
          rating: 5,
          title: 'May đo vừa vặn, đường kim mũi chỉ rất tinh tế',
          comment:
            'Mình đặt may theo số đo để chụp ảnh gia đình, nhận áo mặc vừa như in không phải sửa lại chút nào. Vải lụa mềm rủ, lên màu ngoài đời trầm ấm và sang hơn ảnh.',
          status: 'APPROVED',
          isVerifiedPurchase: true,
          variantLabel: 'Đỏ đô · May đo',
          isCustomFit: true,
          likeCount: 6,
          dislikeCount: 0,
          replyCount: 1,
          repliedById: authorId,
          repliedAt: new Date(),
          moderatedById: authorId,
          moderatedAt: new Date(),
        },
      })

      await prisma.reviewMedia.upsert({
        where: { id: '7f1c2b30-0000-4000-8000-000000000001' },
        update: {},
        create: {
          id: '7f1c2b30-0000-4000-8000-000000000001',
          reviewId: approvedReviewId,
          type: 'IMAGE',
          url: '/images/ex1.jpg',
          position: 0,
        },
      })

      await prisma.reviewReply.upsert({
        where: { id: shopReplyId },
        update: {},
        create: {
          id: shopReplyId,
          reviewId: approvedReviewId,
          userId: authorId,
          isShopReply: true,
          replyToUserId: customerId,
          content: 'Thiên Canh cảm ơn chị đã tin chọn may đo ạ! Chúc chị và gia đình có những khung hình thật đẹp cùng tà áo.',
          status: 'APPROVED',
          moderatedById: authorId,
          moderatedAt: new Date(),
        },
      })

      await prisma.reviewReply.upsert({
        where: { id: customerFollowupId },
        update: {},
        create: {
          id: customerFollowupId,
          reviewId: approvedReviewId,
          userId: customerId,
          isShopReply: false,
          replyToUserId: authorId,
          replyToReplyId: shopReplyId,
          content: 'Cảm ơn tiệm nhiều, sắp tới dịp cưới em gái mình sẽ quay lại đặt thêm 2 bộ nữa nhé!',
          status: 'PENDING',
        },
      })

      await prisma.reviewVote.upsert({
        where: { reviewId_userId: { reviewId: approvedReviewId, userId: authorId } },
        update: { vote: 'LIKE' },
        create: {
          id: '7f1c2b40-0000-4000-8000-000000000001',
          reviewId: approvedReviewId,
          userId: authorId,
          vote: 'LIKE',
        },
      })

      await prisma.review.upsert({
        where: { id: pendingReviewId },
        update: {},
        create: {
          id: pendingReviewId,
          productId: secondProduct.id,
          userId: customerId,
          rating: 4,
          title: 'Vải đẹp nhưng giao trễ hơn hẹn 1 ngày',
          comment:
            'Chất liệu mặc mát và đứng phom, họa tiết thêu tay sắc nét. Trừ 1 sao vì đơn vị vận chuyển giao chậm hơn dự kiến một ngày nhưng tiệm có gọi báo trước.',
          status: 'PENDING',
          isVerifiedPurchase: true,
          variantLabel: 'Vàng đồng · Size M',
          isCustomFit: false,
          likeCount: 0,
          dislikeCount: 0,
          replyCount: 0,
        },
      })

      await prisma.review.upsert({
        where: { id: hiddenReviewId },
        update: {},
        create: {
          id: hiddenReviewId,
          productId: firstProduct.id,
          userId: customerId,
          rating: 2,
          title: 'Nội dung thử nghiệm (đã ẩn)',
          comment: 'Bình luận thử nghiệm chứa liên kết quảng cáo ngoài cửa hàng.',
          status: 'HIDDEN',
          isVerifiedPurchase: false,
          moderationNote: 'Chứa nội dung không liên quan tới sản phẩm.',
          moderatedById: authorId,
          moderatedAt: new Date(),
        },
      })

      const touchedProductIds = Array.from(new Set(sampleProducts.map((item) => item.id)))
      for (const productId of touchedProductIds) {
        const agg = await prisma.review.aggregate({
          where: { productId, status: 'APPROVED', deletedAt: null },
          _sum: { rating: true },
          _count: { rating: true },
        })
        await prisma.product.update({
          where: { id: productId },
          data: { ratingSum: agg._sum.rating ?? 0, ratingCount: agg._count.rating },
        })
      }
    }
  }

  console.log(`   📰 ${DEMO_ARTICLES.length} bài viết & ${DEMO_FAQS.length} câu hỏi FAQ mẫu`)
}
