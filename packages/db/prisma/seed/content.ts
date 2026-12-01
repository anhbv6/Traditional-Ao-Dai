import { prisma } from '../../src'

interface ArticleSeed {
  slug: string
  title: string
  titleEn: string | null
  excerpt: string
  excerptEn: string | null
  content: string
  contentEn: string | null
  thumbnail: string | null
  isPublished: boolean
}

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
  },
  {
    slug: 'cach-do-ba-vong-tai-nha-truoc-khi-dat-may',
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
  },
  {
    slug: 'cau-chuyen-gam-det-thu-cong-va-hoa-van-sen',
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
 * Dữ liệu mẫu Nội dung & FAQ (bài viết tin tức + câu hỏi thường gặp cho admin)
 */
export async function seedContent(authorId: string) {
  for (const article of DEMO_ARTICLES) {
    await prisma.article.upsert({
      where: { slug: article.slug },
      update: { ...article, authorId },
      create: { ...article, authorId },
    })
  }

  for (const faq of DEMO_FAQS) {
    const { id, ...data } = faq
    await prisma.faq.upsert({
      where: { id },
      update: data,
      create: { id, ...data },
    })
  }

  console.log(`   📰 ${DEMO_ARTICLES.length} bài viết & ${DEMO_FAQS.length} câu hỏi FAQ mẫu`)
}
