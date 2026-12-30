import { prisma } from '../../src'

interface LegalDocumentSeed {
  slug: 'terms' | 'privacy'
  title: string
  titleEn: string
  subtitle: string
  subtitleEn: string
  effectiveDate: Date
  content: string
  contentEn: string
}

const DEFAULT_LEGAL_DOCUMENTS: LegalDocumentSeed[] = [
  {
    slug: 'terms',
    title: 'Điều khoản sử dụng',
    titleEn: 'Terms of Use',
    subtitle:
      'Vui lòng đọc kỹ các điều khoản dưới đây trước khi tạo tài khoản, đặt mua hoặc đặt may áo dài tại Thiên Canh.',
    subtitleEn:
      'Please read these terms carefully before creating an account, placing an order or booking a bespoke ao dai at Thiên Canh.',
    effectiveDate: new Date('2026-12-30T00:00:00+07:00'),
    content: [
      '## 1. Điều khoản chung',
      'Khi truy cập website, tạo tài khoản hoặc đặt hàng tại Thiên Canh, bạn xác nhận đã đọc, hiểu và đồng ý với toàn bộ điều khoản trong trang này.',
      'Chúng tôi có thể cập nhật điều khoản theo thời gian để phù hợp với quy định pháp luật và hoạt động kinh doanh. Phiên bản mới có hiệu lực kể từ ngày công bố; việc bạn tiếp tục sử dụng dịch vụ đồng nghĩa với việc chấp nhận các thay đổi đó.',
      '## 2. Tài khoản thành viên',
      'Bạn có thể đăng ký bằng email, số điện thoại hoặc tài khoản Google. Thông tin đăng ký cần chính xác, đầy đủ và được cập nhật khi có thay đổi.',
      '- Bạn chịu trách nhiệm bảo mật mật khẩu và mã OTP; không chia sẻ cho bất kỳ ai, kể cả người tự xưng là nhân viên của chúng tôi.\n- Mọi hoạt động phát sinh từ tài khoản được xem là do chính chủ tài khoản thực hiện.\n- Hãy thông báo ngay cho chúng tôi nếu phát hiện tài khoản bị truy cập trái phép.\n- Chúng tôi có quyền tạm khóa tài khoản có dấu hiệu gian lận, lạm dụng khuyến mãi hoặc vi phạm điều khoản.',
      '## 3. Đặt hàng & Giá cả',
      'Giá sản phẩm được niêm yết bằng Việt Nam Đồng (VND) và đã bao gồm thuế giá trị gia tăng, chưa bao gồm phí vận chuyển (nếu có).',
      'Đơn hàng chỉ được xác nhận khi bạn nhận được thông báo xác nhận từ hệ thống. Trong trường hợp sản phẩm hết hàng hoặc có sai sót về giá, chúng tôi sẽ liên hệ để bạn lựa chọn điều chỉnh hoặc hủy đơn và hoàn tiền đầy đủ.',
      '## 4. Dịch vụ may đo theo số đo',
      'Áo dài may đo được cắt may riêng theo số đo bạn cung cấp hoặc số đo do thợ may của chúng tôi trực tiếp lấy.',
      '- Bạn chịu trách nhiệm về độ chính xác của số đo tự gửi. Hãy làm theo hướng dẫn đo hoặc liên hệ tư vấn viên nếu chưa chắc chắn.\n- Thời gian hoàn thiện thông thường từ 7 đến 14 ngày làm việc kể từ khi chốt số đo, mẫu và chất liệu; mùa cao điểm (Tết, mùa cưới) có thể kéo dài hơn.\n- Đơn may đo yêu cầu đặt cọc theo tỷ lệ hiển thị tại bước thanh toán trước khi cắt vải. Tiền cọc không hoàn lại sau khi vải đã được cắt.\n- Mỗi đơn may đo được chỉnh sửa miễn phí tối đa 2 lần trong vòng 15 ngày kể từ khi nhận hàng nếu chưa vừa vặn.',
      '## 5. Thanh toán',
      'Chúng tôi chấp nhận thanh toán khi nhận hàng (COD cho sản phẩm may sẵn), chuyển khoản ngân hàng qua VietQR và các phương thức thanh toán được hiển thị tại bước thanh toán.',
      'Chúng tôi không lưu trữ thông tin thẻ thanh toán của bạn; mọi giao dịch trực tuyến được xử lý qua ngân hàng hoặc đối tác thanh toán đạt chuẩn bảo mật.',
      '## 6. Giao hàng & Nhận hàng',
      'Thời gian giao hàng dự kiến từ 2 đến 5 ngày làm việc tùy khu vực đối với sản phẩm may sẵn. Phí và thời gian giao cụ thể được hiển thị trước khi bạn xác nhận đơn.',
      'Vui lòng kiểm tra tình trạng gói hàng khi nhận. Nếu gói hàng có dấu hiệu bị móp, rách hoặc không đúng sản phẩm, bạn có thể từ chối nhận và báo ngay cho chúng tôi.',
      '## 7. Đổi trả & Hoàn tiền',
      '- Sản phẩm may sẵn được đổi size hoặc đổi mẫu trong vòng 7 ngày kể từ khi nhận hàng, còn nguyên tem mác, chưa qua sử dụng hoặc giặt ủi.\n- Sản phẩm lỗi do sản xuất được đổi mới hoặc hoàn tiền 100%, chúng tôi chịu phí vận chuyển hai chiều.\n- Sản phẩm may đo theo số đo riêng và sản phẩm khuyến mãi xả kho không áp dụng đổi trả, trừ trường hợp lỗi từ phía chúng tôi.\n- Tiền hoàn được chuyển về phương thức thanh toán ban đầu trong vòng 5 đến 10 ngày làm việc sau khi xác nhận đổi trả.',
      '## 8. Quyền sở hữu trí tuệ',
      'Toàn bộ hình ảnh, thiết kế, họa tiết, bài viết và nhận diện thương hiệu trên website thuộc quyền sở hữu của Thiên Canh. Mọi hình thức sao chép, sử dụng cho mục đích thương mại khi chưa có sự đồng ý bằng văn bản đều bị nghiêm cấm.',
      '## 9. Giới hạn trách nhiệm & Giải quyết tranh chấp',
      'Màu sắc sản phẩm thực tế có thể chênh lệch nhẹ so với hình ảnh do điều kiện ánh sáng và thiết bị hiển thị; đây không được xem là lỗi sản phẩm.',
      'Việc thu thập và bảo vệ dữ liệu cá nhân được quy định chi tiết tại trang Chính sách bảo mật riêng của Thiên Canh.',
      'Mọi tranh chấp phát sinh sẽ được ưu tiên giải quyết bằng thương lượng. Trường hợp không đạt được thỏa thuận, tranh chấp được giải quyết theo pháp luật nước Cộng hòa Xã hội Chủ nghĩa Việt Nam.',
    ].join('\n\n'),
    contentEn: [
      '## 1. General terms',
      'By visiting the website, creating an account or placing an order at Thiên Canh, you confirm that you have read, understood and agreed to all of the terms on this page.',
      'We may update these terms from time to time to reflect legal requirements and our business operations. A new version takes effect on the published effective date; continuing to use our services means you accept those changes.',
      '## 2. Member accounts',
      'You can sign up with an email address, a phone number or a Google account. Your registration details must be accurate, complete and kept up to date.',
      '- You are responsible for keeping your password and OTP codes secret; never share them with anyone, including people claiming to be our staff.\n- All activity on your account is deemed to be carried out by the account owner.\n- Let us know immediately if you notice any unauthorised access to your account.\n- We may suspend accounts showing signs of fraud, promotion abuse or breach of these terms.',
      '## 3. Orders & Pricing',
      'Prices are listed in Vietnamese Dong (VND), include VAT and exclude shipping fees (if any).',
      'An order is only confirmed once you receive a confirmation from our system. If a product is out of stock or a pricing error occurs, we will contact you to adjust or cancel the order with a full refund.',
      '## 4. Bespoke tailoring',
      'Bespoke ao dai are cut and sewn individually from the measurements you provide or that our tailors take in person.',
      '- You are responsible for the accuracy of self-submitted measurements. Follow our measuring guide or contact a consultant if you are unsure.\n- Standard completion time is 7 to 14 working days after measurements, design and fabric are finalised; peak seasons (Tet, wedding season) may take longer.\n- Bespoke orders require a deposit at the rate displayed at checkout before the fabric is cut. The deposit is non-refundable once cutting has begun.\n- Each bespoke order includes up to 2 free alterations within 15 days of delivery if the fit is not right.',
      '## 5. Payment',
      'We accept cash on delivery (COD for ready-to-wear items), VietQR bank transfer and the payment methods shown at checkout.',
      'We never store your card details; all online transactions are processed by banks or certified, secure payment partners.',
      '## 6. Delivery',
      'Ready-to-wear items are usually delivered within 2 to 5 working days depending on your area. Exact fees and timing are shown before you confirm your order.',
      'Please check the package on delivery. If it appears dented, torn or contains the wrong item, you may refuse it and notify us right away.',
      '## 7. Returns & Refunds',
      '- Ready-to-wear items can be exchanged for another size or design within 7 days of delivery, with tags attached and unworn, unwashed and unironed.\n- Items with manufacturing defects are replaced or refunded in full, and we cover shipping both ways.\n- Bespoke items made to your measurements and clearance items are not eligible for return, except for faults on our side.\n- Refunds are sent to the original payment method within 5 to 10 working days after the return is approved.',
      '## 8. Intellectual property',
      'All images, designs, patterns, articles and brand assets on this website belong to Thiên Canh. Copying or commercial use without our written consent is strictly prohibited.',
      '## 9. Limitation of liability & Disputes',
      'Actual product colours may differ slightly from photos due to lighting and display settings; this is not considered a product defect.',
      'How we collect and protect your personal data is detailed separately on our Privacy Policy page.',
      'Any dispute will first be resolved through negotiation. If no agreement is reached, it will be settled under the laws of the Socialist Republic of Vietnam.',
    ].join('\n\n'),
  },
  {
    slug: 'privacy',
    title: 'Chính sách bảo mật',
    titleEn: 'Privacy Policy',
    subtitle:
      'Cách Thiên Canh thu thập, sử dụng, lưu trữ và bảo vệ thông tin cá nhân cùng số đo cơ thể của bạn khi mua sắm và đặt may.',
    subtitleEn:
      'How Thiên Canh collects, uses, stores and protects your personal details and body measurements when you shop or commission bespoke tailoring.',
    effectiveDate: new Date('2026-12-30T00:00:00+07:00'),
    content: [
      '## 1. Phạm vi áp dụng',
      'Chính sách này mô tả cách Thiên Canh xử lý dữ liệu cá nhân của bạn khi truy cập website, đăng ký tài khoản, đặt mua sản phẩm may sẵn, đặt may đo theo số đo, đăng ký nhận bản tin hoặc liên hệ tư vấn với chúng tôi.',
      '## 2. Thông tin chúng tôi thu thập',
      'Chúng tôi chỉ thu thập các nhóm thông tin cần thiết để cung cấp dịch vụ đặt hàng và may đo chính xác:',
      '- Thông tin định danh và liên hệ: họ tên, địa chỉ email, số điện thoại, địa chỉ giao hàng và ngày sinh (nếu bạn tự nguyện cung cấp).\n- Hồ sơ số đo cơ thể: chiều cao, cân nặng, số đo các vòng và ghi chú dáng người phục vụ cắt may áo dài.\n- Thông tin giao dịch và lịch sử đơn hàng: mã đơn, sản phẩm, phương thức thanh toán, ảnh chụp tiến độ may đo và yêu cầu sửa đồ hoặc đổi trả.\n- Thông tin đăng nhập bên thứ ba: khi bạn chọn đăng nhập bằng Google, chúng tôi chỉ nhận họ tên, email và ảnh đại diện cơ bản từ Google.\n- Dữ liệu kỹ thuật và bảo mật: địa chỉ IP, loại trình duyệt, phiên đăng nhập và nhật ký thao tác nhằm chống gian lận và bảo vệ tài khoản.',
      '## 3. Mục đích sử dụng thông tin',
      '- Xác nhận đơn hàng, cắt may theo số đo, giao hàng và hỗ trợ bảo hành, chỉnh sửa hoặc đổi trả.\n- Gửi mã xác thực OTP, email xác nhận đơn hàng, đường dẫn theo dõi tiến độ xưởng may và thông báo quan trọng về tài khoản.\n- Tư vấn chọn chất liệu, kích cỡ hoặc phản hồi câu hỏi của bạn qua kênh liên hệ và trợ lý tư vấn.\n- Gửi tin bộ sưu tập mới hoặc ưu đãi khi bạn chủ động đăng ký nhận bản tin (bạn có thể hủy đăng ký bất cứ lúc nào).\n- Ngăn chặn truy cập trái phép, bảo vệ an toàn hệ thống và tuân thủ nghĩa vụ pháp luật.',
      '## 4. Chia sẻ thông tin với bên thứ ba',
      'Thiên Canh không bán, cho thuê hay trao đổi dữ liệu cá nhân của bạn cho bất kỳ bên nào vì mục đích thương mại. Thông tin chỉ được chia sẻ trong phạm vi tối thiểu cần thiết cho:',
      '- Đơn vị vận chuyển để giao nhận hàng hóa đến địa chỉ của bạn.\n- Ngân hàng hoặc đối tác thanh toán để đối soát giao dịch và hoàn tiền.\n- Hạ tầng kỹ thuật vận hành dịch vụ (lưu trữ cơ sở dữ liệu, gửi email xác thực, lưu trữ hình ảnh) theo cam kết bảo mật.\n- Cơ quan nhà nước có thẩm quyền khi có yêu cầu hợp pháp theo quy định pháp luật Việt Nam.',
      '## 5. Cookie & Phiên đăng nhập',
      'Website sử dụng cookie bảo mật (HttpOnly, Secure) để duy trì phiên đăng nhập an toàn, lưu lựa chọn ngôn ngữ (Tiếng Việt / Tiếng Anh) và ghi nhớ giỏ hàng.',
      'Bạn có thể tắt cookie trong cài đặt trình duyệt, tuy nhiên một số tính năng như đăng nhập tài khoản hoặc theo dõi đơn hàng có thể không hoạt động đầy đủ.',
      '## 6. Thời gian lưu trữ & Biện pháp bảo vệ',
      '- Mật khẩu được băm một chiều bằng thuật toán bảo mật; phiên đăng nhập và mã xác thực có thời hạn rõ ràng và tự động thu hồi khi đổi mật khẩu hoặc đăng xuất.\n- Toàn bộ kết nối giữa trình duyệt và máy chủ được mã hóa qua HTTPS.\n- Dữ liệu đơn hàng và hồ sơ số đo được lưu trữ trong thời gian tài khoản còn hoạt động hoặc theo thời hạn lưu chứng từ kế toán, bảo hành theo quy định pháp luật.',
      '## 7. Quyền của bạn đối với dữ liệu cá nhân',
      'Theo quy định pháp luật về bảo vệ dữ liệu cá nhân, bạn có quyền:',
      '- Xem, chỉnh sửa thông tin cá nhân, sổ địa chỉ và hồ sơ số đo ngay tại trang Tài khoản.\n- Rút lại sự đồng ý nhận email tiếp thị bất cứ lúc nào.\n- Yêu cầu cung cấp bản sao, hạn chế xử lý hoặc xóa tài khoản và dữ liệu cá nhân (ngoại trừ các chứng từ đơn hàng bắt buộc lưu theo quy định thuế và kế toán).',
      '## 8. Cập nhật chính sách & Liên hệ',
      'Khi có thay đổi quan trọng về cách xử lý dữ liệu, chúng tôi sẽ cập nhật ngày hiệu lực và phiên bản ngay đầu trang này.',
      'Nếu bạn có câu hỏi hoặc yêu cầu liên quan đến quyền riêng tư và dữ liệu cá nhân, vui lòng gửi yêu cầu qua trang Liên hệ hoặc email hỗ trợ của Thiên Canh.',
    ].join('\n\n'),
    contentEn: [
      '## 1. Scope of this policy',
      'This Privacy Policy explains how Thiên Canh collects, uses, stores and safeguards your personal information and body measurements when you visit our website, create an account, buy ready-to-wear items, order bespoke tailoring, subscribe to our newsletter or contact us.',
      '## 2. Information we collect',
      'We only collect the information needed to fulfil orders, tailor garments accurately and support you:',
      '- Contact and identity details: full name, email address, phone number, delivery address and date of birth (if optionally provided).\n- Body measurement profile: height, weight, garment measurements and fit notes used to cut and sew your ao dai.\n- Transaction and order records: order codes, purchased items, payment method, tailoring progress photos and alteration or return requests.\n- Third-party sign-in data: if you sign in with Google, we receive only your basic profile name, email address and avatar.\n- Technical and security logs: IP address, browser metadata, active sessions and security events used to prevent abuse and protect accounts.',
      '## 3. How we use your information',
      '- Confirm orders, cut and sew bespoke garments, arrange delivery and process alterations, warranty or returns.\n- Send OTP verification codes, order confirmations, secure tailoring tracking links and essential account security notices.\n- Assist with fabric selection, sizing advice and customer care inquiries.\n- Send collection updates and offers only when you opt in to our newsletter (you may unsubscribe at any time).\n- Prevent unauthorised access, maintain platform integrity and meet legal obligations.',
      '## 4. Sharing with third parties',
      'Thiên Canh never sells or rents your personal information. Data is shared strictly on a need-to-know basis with:',
      '- Delivery carriers to ship orders to your address.\n- Banks and payment providers to reconcile transfers and process refunds.\n- Trusted infrastructure providers (database hosting, transactional email delivery and image storage) bound by confidentiality obligations.\n- Competent authorities when legally required under Vietnamese law.',
      '## 5. Cookies & Sessions',
      'We use secure cookies (HttpOnly, Secure) to maintain authenticated sessions, remember your preferred language (Vietnamese or English) and preserve your shopping cart.',
      'You may disable cookies in your browser settings, though features such as signing in or managing orders may not function properly.',
      '## 6. Retention & Security measures',
      '- Passwords are stored using one-way cryptographic hashing; authentication tokens and verification codes expire automatically and are revoked upon password reset or sign-out.\n- All traffic between your browser and our servers is encrypted over HTTPS.\n- Order and measurement records are retained while your account remains active or for the statutory period required for accounting, tax and warranty obligations.',
      '## 7. Your data rights',
      'Under applicable personal data protection laws, you have the right to:',
      '- View and update your profile, saved addresses and body measurements directly on your Account page.\n- Withdraw consent to marketing emails at any time.\n- Request a copy, restriction or deletion of your account and personal data (subject to statutory order and accounting retention requirements).',
      '## 8. Policy updates & Contact',
      'Whenever we make material changes to how we handle personal data, we will update the version and effective date shown at the top of this page.',
      'If you have any questions or privacy requests, please reach out through our Contact page or customer support email.',
    ].join('\n\n'),
  },
]

/** Khởi tạo sẵn 2 văn bản pháp lý mặc định (Điều khoản sử dụng & Chính sách bảo mật) — không ghi đè bản Admin đã chỉnh sửa */
export async function seedLegalDocuments(updatedById?: string) {
  for (const doc of DEFAULT_LEGAL_DOCUMENTS) {
    await prisma.legalDocument.upsert({
      where: { slug: doc.slug },
      update: {},
      create: {
        slug: doc.slug,
        title: doc.title,
        titleEn: doc.titleEn,
        subtitle: doc.subtitle,
        subtitleEn: doc.subtitleEn,
        content: doc.content,
        contentEn: doc.contentEn,
        version: 1,
        effectiveDate: doc.effectiveDate,
        updatedById: updatedById ?? null,
      },
    })
  }
  console.log(`   ⚖️  ${DEFAULT_LEGAL_DOCUMENTS.length} văn bản pháp lý mặc định (terms, privacy)`)
}
