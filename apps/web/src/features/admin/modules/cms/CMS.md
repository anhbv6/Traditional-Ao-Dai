# 📖 Tài liệu Nghiệp vụ & Kiến trúc Cơ sở Dữ liệu — Phân hệ Nội dung & FAQs (CMS)

> **Dự án:** Thương mại điện tử Áo Dài cao cấp — **Thiên Canh**  
> **Khu vực:** Quản trị nội bộ (`apps/web` — Admin Portal)  
> **Đường dẫn module:** `apps/web/src/features/admin/modules/cms`  
> **Đường dẫn router:** `/admin/cms` (`?tab=faqs`), `/admin/cms/articles/new`, `/admin/cms/articles/[id]`  
> **Quyền hạn truy cập (`Permission`):** `MANAGE_CONTENT` (hoặc vai trò `ADMIN` / Super Admin)  
> **Ngày cập nhật:** 02/12/2026

---

## 1. Tổng quan Nghiệp vụ Phân hệ Nội dung & FAQs

Phân hệ **Nội dung & FAQs (`cms`)** quản lý hai loại nội dung biên tập cốt lõi của tiệm **Thiên Canh**, đều hỗ trợ song ngữ **Tiếng Việt (`vi` — bắt buộc)** và **Tiếng Anh (`en` — tùy chọn)**:

1. **Bài viết chuyên mục *"Chuyện Của Lụa & Mây"* (`Article`)**:
   - Phục vụ trang Tin tức (`/news`, `/news/[slug]`) và slider tin tức ngoài trang chủ (`ArticleNews`).
   - Soạn thảo với định dạng tối giản (tiêu đề mục `## `, lời trích `> `, đoạn văn ngăn bằng dòng trống), tự động kiểm tra chất lượng trước khi xuất bản (`articleIssues`), xem trước hiển thị Google và tự sinh mục lục.
   - Bài đang đăng (`isPublished = true`) không được xóa trực tiếp — bắt buộc gỡ về bản nháp trước để tránh làm hỏng liên kết đã chia sẻ.
2. **Câu hỏi thường gặp (`Faq`)**:
   - Phục vụ trang Giải đáp thắc mắc (`/faqs`), gom nhóm theo đúng 4 chủ đề của cửa hàng (`FAQ_TOPICS`: `sizing`, `shipping`, `materials`, `refunds`).
   - Soạn trên bàn hai khung (`FaqDesk`): bên trái là danh sách theo chủ đề có nút lên/xuống (`↑`/`↓`) đổi thứ tự hiển thị; bên phải là khung soạn kèm bản xem trước dạng accordion giống trải nghiệm khách hàng.

> [!NOTE]
> **Hiện trạng nối dữ liệu Storefront:** Toàn bộ thao tác ở Admin CMS đã lưu trực tiếp vào PostgreSQL qua Prisma (`Article`, `Faq`, `FaqTopic`, `AuditLog`). Phần **Câu hỏi thường gặp** (`/faqs` và khối FAQ trên `/contact`) đã nối trực tiếp qua Express API `GET /api/cms/faqs` (SSR + cache tag `cms-faqs` + `FAQPage` JSON-LD + hỗ trợ `?topic=<code>` và ghim câu hỏi nổi bật `isFeatured`). Phần Tin tức (`/news`) dùng `GET /api/cms/articles`.

---

## 2. Mô hình Cơ sở Dữ liệu & Mối quan hệ (Prisma Database Models)

```mermaid
erDiagram
    User ||--o{ Article : "tác giả bài viết (authorId)"
    User ||--o{ AuditLog : "thực hiện thao tác (actorId)"
    Article ||--o{ AuditLog : "ghi nhận biến động (ARTICLE)"
    Article ||--o{ ArticleFeedback : "đánh giá hữu ích & sao (articleId)"
    Article ||--o{ ArticleComment : "bình luận & phản hồi (articleId)"
    ArticleComment ||--o{ ArticleComment : "phản hồi 1 cấp (parentId)"
    ArticleComment ||--o{ ArticleCommentLike : "lượt thích bình luận (commentId)"
    User ||--o{ ArticleFeedback : "người đánh giá (userId)"
    User ||--o{ ArticleComment : "tác giả bình luận (userId)"
    User ||--o{ ArticleCommentLike : "người thích (userId)"
    ArticleCategory ||--o{ AuditLog : "ghi nhận biến động (ARTICLE_CATEGORY)"
    ArticleCategory ||--o{ Article : "phân loại theo code (category)"
    Faq ||--o{ AuditLog : "ghi nhận biến động (FAQ)"
    FaqTopic ||--o{ AuditLog : "ghi nhận biến động (FAQ_TOPIC)"
    FaqTopic ||--o{ Faq : "gom nhóm theo code (category)"

    ArticleCategory {
        string id PK "UUID"
        string code UK "Mã chuyên mục (guide, tips, culture, trends, tailoring, ...)"
        string name "Tên chuyên mục tiếng Việt"
        string nameEn "Tên chuyên mục tiếng Anh"
        int order "Thứ tự hiển thị"
        boolean isActive "Cho phép chọn chuyên mục khi gán bài viết"
        datetime createdAt "Ngày tạo"
        datetime updatedAt "Ngày cập nhật"
    }

    Article {
        string id PK "UUID"
        string title "Tiêu đề tiếng Việt (bắt buộc)"
        string titleEn "Tiêu đề tiếng Anh"
        string slug UK "Đường dẫn SEO duy nhất (/news/<slug>)"
        string category "Mã chuyên mục khớp ArticleCategory.code"
        string excerpt "Mô tả ngắn tiếng Việt"
        string excerptEn "Mô tả ngắn tiếng Anh"
        text content "Thân bài tiếng Việt (## heading, > quote)"
        text contentEn "Thân bài tiếng Anh"
        string thumbnail "URL ảnh bìa (khuyến nghị 16:9)"
        boolean isPublished "Trạng thái đã đăng / bản nháp"
        boolean isFeatured "Ghim bài nổi bật đầu trang tin"
        datetime publishedAt "Thời điểm công bố chính thức"
        string authorId FK "Tác giả (User.id)"
        datetime createdAt "Ngày tạo"
        datetime updatedAt "Ngày cập nhật"
    }

    FaqTopic {
        string id PK "UUID"
        string code UK "Mã chủ đề (sizing, shipping, materials, refunds, ...)"
        string name "Tên chủ đề tiếng Việt"
        string nameEn "Tên chủ đề tiếng Anh"
        int order "Thứ tự hiển thị chủ đề"
        boolean isSystem "4 chủ đề gốc hệ thống"
        datetime createdAt "Ngày tạo"
        datetime updatedAt "Ngày cập nhật"
    }

    Faq {
        string id PK "UUID"
        string question "Câu hỏi tiếng Việt (bắt buộc)"
        string questionEn "Câu hỏi tiếng Anh"
        text answer "Câu trả lời tiếng Việt (bắt buộc)"
        text answerEn "Câu trả lời tiếng Anh"
        string category "Mã chủ đề khớp FaqTopic.code"
        int order "Thứ tự hiển thị trong chủ đề (0..n)"
        boolean isActive "Hiện / ẩn trên trang FAQs"
        boolean isFeatured "Ghim nổi bật (ưu tiên hiện ở trang Liên hệ)"
        datetime createdAt "Ngày tạo"
        datetime updatedAt "Ngày cập nhật"
    }

    User {
        string id PK "UUID"
        string name "Tên hiển thị tác giả"
        string email "Email dự phòng nếu chưa có tên"
    }

    AuditLog {
        string id PK "UUID"
        string actorId FK "ID quản trị viên thao tác"
        string action "ARTICLE_* | FAQ_*"
        string targetType "ARTICLE | FAQ"
        string targetId "ID bài viết hoặc câu hỏi"
        json metadata "Thông tin bổ sung (slug trước/sau, bản gốc...)"
        datetime createdAt "Thời điểm ghi log"
    }
```

### 2.1. Bảng `ArticleCategory`
Lưu các chuyên mục bài viết do admin quản lý. Chuyên mục ẩn vẫn giữ liên kết với bài cũ và bị loại khỏi danh sách gán mới. Có thể xóa chuyên mục khi không còn bài viết liên kết.

### 2.2. Bảng `Article`
- **Khóa chính & Duy nhất:** `id` (`UUID`), `slug` (`@unique`).
- **Phân loại & Hiển thị:**
  - `category`: `String?` tham chiếu `ArticleCategory.code`. Bài mới có thể để trống. Server Action chỉ cho gán mới vào chuyên mục đang hiện.
  - `isPublished`: mặc định `false` (tạo mới / nhân bản luôn là bản nháp).
  - `isFeatured`: mặc định `false`, đánh dấu bài nổi bật đầu trang Tin tức / trang chủ.
  - `publishedAt`: `DateTime?`, lưu mốc công bố bài viết để sắp xếp bài mới → cũ mà không bị nhảy ngày khi sửa lỗi chính tả (`updatedAt`).
- **Tác giả (`authorId`):** Khóa ngoại trỏ tới `User.id` (`@relation("AuthorArticles")`), gán tự động từ `auth.user.id` của phiên đăng nhập ở server.
- **Chỉ mục tối ưu hóa:**
  - `@@index([isPublished, publishedAt])`: phục vụ truy vấn danh sách bài đã đăng sắp mới nhất trên Storefront.
  - `@@index([isPublished, category])`: phục vụ lọc bài đã đăng theo chuyên mục và lấy bài viết liên quan.
  - *(Không đặt `@@index([slug])` vì `slug` đã có `@unique`.)*

### 2.3. Bảng `FaqTopic` & `Faq`
- **`FaqTopic` (`id`, `code @unique`, `name`, `nameEn`, `order`, `isSystem`):** lưu danh sách chủ đề FAQ (4 chủ đề gốc `sizing`, `shipping`, `materials`, `refunds` đánh dấu `isSystem = true` cùng các chủ đề mới do admin tạo qua dialog `+`).
- **`Faq` (`id`, `category`, `order`, `isActive`):**
  - `category`: `String?` lưu mã khớp `FaqTopic.code`. Server Action luôn kiểm tra tồn tại trong bảng `FaqTopic` trước khi tạo, sửa hoặc sắp xếp.
  - `order`: số nguyên `0..n` tính riêng trong từng `category`. Câu hỏi mới hoặc chuyển sang chủ đề khác được xếp xuống cuối (`max(order) + 1`).
  - `isActive`: mặc định `true`; admin có thể tạm ẩn câu hỏi ngoài mùa mà không mất nội dung.
  - Chỉ mục tối ưu hóa: `@@index([category, order])` và `@@index([isActive, category, order])`.

---

## 3. Quy chuẩn Nghiệp vụ & Luật Nội dung (`utils/cmsRules.ts`)

### 3.1. Giới hạn độ dài & Ngưỡng SEO
| Đối tượng | Trường | Giới hạn (`ARTICLE_LIMITS` / `FAQ_LIMITS`) | Ghi chú |
| :--- | :--- | :--- | :--- |
| **Article** | `title`, `titleEn` | Tối đa `120` ký tự | `title` bắt buộc khi lưu |
| **Article** | `slug` | Tối đa `80` ký tự | Regex `^[a-z0-9]+(?:-[a-z0-9]+)*$` |
| **Article** | `excerpt`, `excerptEn` | Tối đa `300` ký tự | Khoảng chuẩn Google: `80–160` ký tự |
| **Article** | `content`, `contentEn` | Tối đa `30.000` ký tự | Tối thiểu `120` từ để công bố |
| **Article** | `thumbnail` | URL `http(s)` hoặc `/...`, tối đa `500` ký tự | Khuyến nghị ngang `16:9`, dung lượng ≤ `5MB` (`MAX_IMAGE_BYTES`) |
| **Faq** | `question`, `questionEn` | Tối đa `200` ký tự | `question` bắt buộc |
| **Faq** | `answer`, `answerEn` | Tối đa `2.000` ký tự | `answer` bắt buộc, giữ nguyên xuống dòng |

### 3.2. Định dạng thân bài tối giản (`parseContent`) & Thời gian đọc
Thân bài lưu chuỗi thuần trong `content` / `contentEn`, chia đoạn bằng một dòng trống (`\n\s*\n`):
- Dòng bắt đầu bằng `"## "` → block `{ type: "heading", text }` (dùng để sinh **Mục lục** tự động).
- Dòng bắt đầu bằng `"> "` → block `{ type: "quote", text }` (lời trích).
- Các khối còn lại → block `{ type: "paragraph", text }` (gộp xuống dòng đơn thành khoảng trắng).

Số từ (`countWords`) tách theo `\s+`; thời gian đọc ước tính theo tốc độ `WORDS_PER_MINUTE = 200`, tối thiểu `1` phút (`readingMinutes`).

### 3.3. Bộ kiểm tra trước khi đăng (`articleIssues`)
Dùng chung một hàm ở cả Client (`ArticleEditor`) lẫn Server (`createArticleAction`, `updateArticleAction`, `toggleArticlePublishAction` qua `canPublish`):

| Mã lỗi/cảnh báo | Mức độ | Điều kiện kích hoạt |
| :--- | :--- | :--- |
| `TITLE` | `block` (chặn đăng) | Tiêu đề tiếng Việt trống |
| `SLUG` | `block` (chặn đăng) | Đường dẫn không khớp `ARTICLE_SLUG_REGEX` |
| `SLUG_TAKEN` | `block` (chặn đăng) | Trùng `slug` với bài khác (kiểm tra ở UI và DB) |
| `EXCERPT` | `block` (chặn đăng) | Mô tả ngắn tiếng Việt trống |
| `THUMBNAIL` | `block` (chặn đăng) | Chưa có ảnh bìa |
| `CONTENT_SHORT` | `block` (chặn đăng) | Thân bài tiếng Việt dưới `120` từ |
| `NO_HEADING` | `warn` (cho đăng) | Thân bài đủ dài nhưng chưa có tiêu đề mục `## ` |
| `EXCERPT_LENGTH` | `warn` (cho đăng) | Độ dài mô tả ngoài khoảng `80–160` ký tự |
| `NO_ENGLISH` | `warn` (cho đăng) | Thiếu `titleEn` hoặc `contentEn` |

### 3.4. Nhân bản bài viết & Chủ đề FAQ
- **Nhân bản bài viết (`duplicateArticleAction`):** luôn tạo bản nháp (`isPublished: false`), `authorId` là người thực hiện thao tác nhân bản, tiêu đề gắn hậu tố `" (bản sao)"`, slug gắn `-ban-sao`, `-ban-sao-2`, ... (cắt giữ trong giới hạn `80` ký tự của `slug` và `120` ký tự của `title`).
- **Chủ đề FAQ (`CMS_FAQ_TOPICS`):** import trực tiếp từ `@/features/faqs` (`FAQ_TOPICS = ["sizing", "shipping", "materials", "refunds"]`) để bảo đảm mã và thứ tự chủ đề giữa Admin và Storefront luôn đồng nhất.

---

## 4. Kiến trúc Module, API Nội bộ & Bảo mật

### 4.1. Cấu trúc thư mục
```text
apps/web/src/features/admin/modules/cms/
├── actions/cms.actions.ts               # 19 Server Actions (Article, ArticleCategory, Comment, FAQ, FaqTopic)
├── hooks/useModerateComment.ts          # Hook ẩn / hiện bình luận dùng chung
├── queries/cms.queries.ts               # 2 Prisma read queries (CmsBoard + ArticleEditor)
├── schemas/cms.schemas.ts               # Zod validation schemas (không export qua index.ts)
├── types/cms.types.ts                   # AdminArticleRow, AdminArticle, AdminArticleComment, AdminFaq, FormValues
├── utils/cmsRules.ts                    # Luật nội dung, parser, articleIssues, FAQ topics
├── components/
│   ├── board/CmsBoard.tsx               # Khung chung 3 tab (?tab=comments | ?tab=faqs) + bộ lọc + các dialog tạo mới
│   ├── articles/ArticlesTable.tsx       # Bảng bài viết (bấm mở preview) + menu ⋯ + xóa
│   ├── comments/
│   │   ├── CommentsBoard.tsx            # Bảng quản lý tập trung bình luận trên CmsBoard
│   │   └── ArticleCommentsCard.tsx      # Thống kê đánh giá & danh sách bình luận trong chi tiết bài viết
│   ├── dialog/
│   │   ├── CreateArticleCategoryDialog.tsx # Dialog tạo chuyên mục bài viết mới
│   │   ├── CreateArticleDialog.tsx      # Dialog tạo nhanh bài viết nháp
│   │   ├── ArticlePreviewDialog.tsx     # Dialog xem trước bài viết kiểu storefront
│   │   ├── ReplyCommentDialog.tsx       # Dialog trả lời bình luận với tư cách Thiên Canh
│   │   ├── DeleteCommentDialog.tsx      # Dialog xác nhận xóa bình luận / phản hồi
│   │   ├── CreateFaqDialog.tsx          # Dialog thêm câu hỏi mới
│   │   ├── CreateFaqTopicDialog.tsx     # Dialog tạo chủ đề FAQ mới
│   │   └── TaxonomyManagerDialog.tsx    # Dialog quản lý chuyên mục / chủ đề FAQ
│   ├── editor/ArticleEditor.tsx         # Màn soạn/chỉnh sửa bài viết 2 cột + preview
│   └── faqs/FaqDesk.tsx                 # Bàn soạn FAQ 2 khung + nút + tạo chủ đề + sắp xếp ↑↓
├── index.ts                             # Barrel duy nhất: xuất CmsBoard, ArticleEditor, queries, types
└── CMS.md                               # Tài liệu nghiệp vụ & kiến trúc module
```

### 4.2. Queries (`queries/cms.queries.ts`)
- **`getCmsBoardQuery()`**: đọc song song toàn bộ `Article` (kèm `author.name`/`email`, sắp nháp lên trước rồi mới sửa lên trước), `ArticleCategory`, `Faq` (sắp theo `category asc`, `order asc`, `createdAt asc`) và `FaqTopic`. Danh sách nhận `words` và `missingTranslations` thay cho toàn bộ thân bài. Bộ lọc Thiếu nội dung dùng danh sách trường thiếu để lọc bài và hiển thị trong cột Trạng thái.
- **`getArticleEditorQuery(articleId)`**: khi `articleId === null` trả về `{ article: null, takenSlugs, articleCategories }`; khi sửa trả về bài đầy đủ kèm danh sách `slug` của các bài khác để báo trùng ngay khi gõ.

### 4.3. Server Actions (`actions/cms.actions.ts`)
Mọi action đều kiểm tra `authorizeAdminAction(ADMIN_MODULE_ACCESS.cms)` (`MANAGE_CONTENT`) và `parseActionInput(...)` ngay đầu hàm:

| Action | Schema | Kiểm tra nghiệp vụ & Giao dịch | AuditLog (`targetType`) |
| :--- | :--- | :--- | :--- |
| `createArticleCategoryAction` | `createArticleCategorySchema` | Kiểm tra trùng `code`, tạo `ArticleCategory` mới cuối danh sách (`order = max + 1`) | `ARTICLE_CATEGORY_CREATED` (`ARTICLE_CATEGORY`) |
| `updateArticleCategoryAction` | `updateArticleCategorySchema` | Đổi tên tiếng Việt / tiếng Anh của chuyên mục | `ARTICLE_CATEGORY_UPDATED` (`ARTICLE_CATEGORY`) |
| `setArticleCategoryVisibilityAction` | `articleCategoryVisibilitySchema` | Ẩn hoặc hiện chuyên mục, giữ liên kết của bài đã gán | `ARTICLE_CATEGORY_UPDATED` (`ARTICLE_CATEGORY`) |
| `deleteArticleCategoryAction` | `articleCategoryIdSchema` | Chặn nếu đang có bài viết thuộc chuyên mục đó | `ARTICLE_CATEGORY_DELETED` (`ARTICLE_CATEGORY`) |
| `createArticleAction` | `createArticleSchema` | Kiểm tra chuyên mục khi có gán, `canPublish` nếu đăng ngay, kiểm tra trùng `slug`, gán `authorId = auth.user.id` | `ARTICLE_CREATED` (`ARTICLE`) |
| `updateArticleAction` | `updateArticleSchema` | Kiểm tra tồn tại, kiểm tra chuyên mục khi đổi, `canPublish` nếu đăng, tự gán `publishedAt` khi đăng lần đầu, kiểm tra trùng `slug` khi đổi | `ARTICLE_PUBLISHED` / `ARTICLE_UNPUBLISHED` / `ARTICLE_UPDATED` (`ARTICLE`) |
| `toggleArticlePublishAction` | `toggleArticlePublishSchema` | Chạy `articleIssues` trước khi cho chuyển `isPublished = true` | `ARTICLE_PUBLISHED` / `ARTICLE_UNPUBLISHED` (`ARTICLE`) |
| `duplicateArticleAction` | `articleIdSchema` | Tạo bản nháp mới từ bài gốc, tự giải quyết trùng `slug` `-ban-sao[-n]` | `ARTICLE_CREATED` với `metadata.duplicatedFrom` (`ARTICLE`) |
| `deleteArticleAction` | `articleIdSchema` | Chặn xóa nếu `isPublished = true` (`ARTICLE_DELETE_PUBLISHED`) | `ARTICLE_DELETED` (`ARTICLE`) |
| `createFaqTopicAction` | `createFaqTopicSchema` | Kiểm tra trùng `code`, tạo `FaqTopic` mới cuối danh sách (`order = max + 1`) | `FAQ_TOPIC_CREATED` (`FAQ_TOPIC`) |
| `updateFaqTopicAction` | `updateFaqTopicSchema` | Đổi tên tiếng Việt / tiếng Anh của chủ đề FAQ | `FAQ_TOPIC_UPDATED` (`FAQ_TOPIC`) |
| `reorderFaqTopicsAction` | `reorderFaqTopicsSchema` | Kiểm tra không trùng ID, đủ chủ đề hợp lệ, cập nhật `order = 0..n` trong `$transaction` | `FAQ_TOPIC_REORDERED` (`FAQ_TOPIC`) |
| `deleteFaqTopicAction` | `faqTopicIdSchema` | Chặn nếu `isSystem = true` hoặc đang có câu hỏi thuộc chủ đề đó | `FAQ_TOPIC_DELETED` (`FAQ_TOPIC`) |
| `createFaqAction` | `createFaqSchema` | Kiểm tra `topicExists(category)`, gán `order = max(order) + 1` trong chủ đề | `FAQ_CREATED` (`FAQ`) |
| `updateFaqAction` | `updateFaqSchema` | Kiểm tra `topicExists(category)`, đổi chủ đề thì đưa xuống cuối chủ đề mới | `FAQ_UPDATED` (`FAQ`) |
| `toggleFaqActiveAction` | `toggleFaqActiveSchema` | Đổi trạng thái `isActive` kèm metadata `activeBefore` / `activeAfter` | `FAQ_UPDATED` (`FAQ`) |
| `reorderFaqsAction` | `reorderFaqsSchema` | Kiểm tra không trùng ID, đủ số lượng thuộc đúng `category` (`topicExists`), cập nhật `order = 0..n` trong `prisma.$transaction` | `FAQ_REORDERED` (`FAQ`) |
| `deleteFaqAction` | `faqIdSchema` | Xóa vĩnh viễn FAQ theo ID | `FAQ_DELETED` (`FAQ`) |
| `replyArticleCommentAction` | `replyArticleCommentSchema` | Kiểm tra bình luận gốc (`parentId === null`), tạo phản hồi `isAuthorReply = true` với `userId = auth.user.id` và đồng bộ `Article.commentCount` trong `$transaction` | `ARTICLE_COMMENT_REPLIED` (`ARTICLE_COMMENT`) |
| `moderateArticleCommentAction` | `moderateArticleCommentSchema` | Đổi trạng thái `APPROVED` / `HIDDEN`, ghi `moderatedById`/`moderatedAt` và đồng bộ `Article.commentCount` trong `$transaction` | `ARTICLE_COMMENT_APPROVED` / `ARTICLE_COMMENT_HIDDEN` (`ARTICLE_COMMENT`) |
| `deleteArticleCommentAction` | `articleCommentIdSchema` | Xóa vĩnh viễn bình luận (cascade reply con) và đồng bộ `Article.commentCount` trong `$transaction` | `ARTICLE_COMMENT_DELETED` (`ARTICLE_COMMENT`) |

Tất cả action gọi `revalidateCms(articleId?)` để làm mới cache Next.js (`updateTag("cms-faqs")`, `/admin/cms`, `/[locale]/faqs`, `/[locale]/contact` và `/admin/cms/articles/[id]`).

---

## 5. Giao diện Quản trị & Luồng Thao tác (`UI`)

1. **Màn danh sách (`CmsBoard` — `/admin/cms`)**:
   - Hai tab `articles` và `faqs` đồng bộ với URL `?tab=faqs` để quay lại đúng tab sau khi soạn bài; bộ lọc không hiển thị tổng số lượng gây rối.
   - Nút **Quản lý chuyên mục** và **Quản lý chủ đề FAQ** (`TaxonomyManagerDialog`) đặt ở góc phải đầu màn cạnh nút **Viết bài mới** / **Thêm câu hỏi** để sửa tên VI/EN hoặc xóa mục tạo thêm (`!isSystem` và chưa có bài viết/câu hỏi sử dụng).
   - Tab **Bài viết (`ArticlesTable`)**: nút **Viết bài mới** mở `CreateArticleDialog` (khi tạo ở ngôn ngữ `en` tự điền đồng thời `titleEn` / `excerptEn`); bộ lọc **Chuyên mục** có dòng cuối **`+ Thêm chuyên mục mới`** mở `CreateArticleCategoryDialog` (1 ô nhập tên theo ngôn ngữ giao diện); bấm trực tiếp vào dòng bài viết hoặc chọn **Xem trước** ở menu `⋯` mở `ArticlePreviewDialog` (trạng thái sau `/news/<slug>`, công tắc VI/EN ở góc trên phải khung đầu bài, ảnh bìa liền với thân bài trong khung góc vuông); **Đăng bài / Gỡ xuống** và **Xóa** đều có dialog xác nhận; chỉ **Sửa bài** mới điều hướng sang `/admin/cms/articles/[id]`.
   - Tab **FAQs (`FaqDesk`)**: nút **Thêm câu hỏi** mở `CreateFaqDialog` (**Chủ đề** và **Câu hỏi** cùng 1 hàng, công tắc **Hiện trên trang FAQs** ở cuối, tự điền bản `en` nếu đang tạo ở locale `en`); bộ lọc **Chủ đề** và dropdown chủ đề đều có dòng cuối **`+ Thêm chủ đề mới`** mở `CreateFaqTopicDialog` (1 ô nhập tên theo ngôn ngữ giao diện); bàn hai khung (`@3xl:grid-cols-[5fr_7fr]`): trái đóng/mở từng chủ đề (không hiện total) & sắp xếp `↑`/`↓`, phải mặc định trống cho tới khi bấm chọn câu hỏi — có cảnh báo xác nhận nếu chuyển sang câu hỏi khác hoặc quay lại khi đang có sửa đổi chưa lưu; khi sửa, **Chủ đề** & **Câu hỏi** nằm cùng 1 dòng, góc phải tiêu đề có nút `⋯` mở popover chứa công tắc `VI/EN`, công tắc **Hiện trên trang FAQs** và **Xóa câu hỏi**; lưu thay đổi & xóa đều có dialog xác nhận.
2. **Màn soạn bài viết (`ArticleEditor` — `/admin/cms/articles/[id]`)**:
   - Thanh `AdminDetailHeader` dính đầu trang chứa trạng thái, icon `ⓘ` (`AdminNoticeHint` — tự ẩn khi bài đã đủ điều kiện đăng), nút **Hoàn tác** (chỉ hiện khi có chỉnh sửa), và nút **Lưu chỉnh sửa** (mở dialog xác nhận trước khi lưu/đăng/gỡ).
   - Thẻ **Thông tin chung**: bộ chọn VI/EN trong ô **Tiêu đề** áp dụng cho tiêu đề và mô tả ngắn. **Nội dung bài viết** và dialog **Xem trước SEO** có lựa chọn ngôn ngữ riêng.
   - Thẻ **Thân bài**: đầu thẻ có nút **Mục lục** dạng tooltip/popover (`TocHint`) + công tắc Soạn/Xem trước; thanh công cụ có nút chèn `## ` / `> ` và chú thích cú pháp gọn gàng.
   - Cột phải: tác giả, lần cập nhật và đường dẫn; bên dưới có dialog **Xem trước SEO** cùng hai công tắc **Bài nổi bật** và **Đăng bài**. Ảnh bìa 16:9 (`/api/upload`, folder `articles`) nằm dưới thẻ **Thông tin bài viết** ở cột phải.

---

## 6. Mã phản hồi & Lỗi (`Error & Response Keys`)

Các mã lỗi dưới đây được khai báo trong `cms.schemas.ts` / `cms.actions.ts` và dịch song ngữ tại `apps/web/messages/{vi,en}/errors.json`:

- **Bài viết & Chuyên mục:** `ARTICLE_TITLE_REQUIRED`, `ARTICLE_SLUG_INVALID`, `ARTICLE_SLUG_TAKEN`, `ARTICLE_CATEGORY_UNAVAILABLE`, `ARTICLE_CATEGORY_CODE_INVALID`, `ARTICLE_CATEGORY_CODE_TAKEN`, `ARTICLE_CATEGORY_NAME_REQUIRED`, `ARTICLE_CATEGORY_NOT_FOUND`, `ARTICLE_CATEGORY_IN_USE`, `ARTICLE_CATEGORY_CREATE_FAILED`, `ARTICLE_CATEGORY_UPDATE_FAILED`, `ARTICLE_CATEGORY_DELETE_FAILED`, `ARTICLE_PUBLISH_INCOMPLETE`, `ARTICLE_SAVE_INVALID`, `ARTICLE_NOT_FOUND`, `ARTICLE_DELETE_PUBLISHED`, `ARTICLE_CREATE_FAILED`, `ARTICLE_UPDATE_FAILED`, `ARTICLE_DELETE_FAILED`.
- **FAQ & Chủ đề:** `FAQ_TOPIC_REQUIRED`, `FAQ_TOPIC_CODE_INVALID`, `FAQ_TOPIC_CODE_TAKEN`, `FAQ_TOPIC_NAME_REQUIRED`, `FAQ_TOPIC_NOT_FOUND`, `FAQ_TOPIC_SYSTEM_LOCKED`, `FAQ_TOPIC_IN_USE`, `FAQ_TOPIC_CREATE_FAILED`, `FAQ_TOPIC_UPDATE_FAILED`, `FAQ_TOPIC_DELETE_FAILED`, `FAQ_TOPIC_REORDER_FAILED`, `FAQ_QUESTION_REQUIRED`, `FAQ_ANSWER_REQUIRED`, `FAQ_NOT_FOUND`, `FAQ_CREATE_FAILED`, `FAQ_UPDATE_FAILED`, `FAQ_REORDER_FAILED`, `FAQ_DELETE_FAILED`.
- **Chung & Upload:** `TEXT_TOO_LONG`, `INVALID_URL`, `VALIDATION_ERROR`, `ONLY_IMAGE_FILES_ALLOWED`, `FILE_TOO_LARGE`, `IMAGE_UPLOAD_FAILED`.

---

## 7. Nợ kỹ thuật & Hạng mục cần làm tiếp

- **Kết nối Storefront qua Express API (`/api/*`):**
  - Theo quy chuẩn kiến trúc (§1 `AGENTS.md`), Storefront (`/news`, `/news/[slug]`, `/faqs`, và bản tin Trang chủ) gọi Express API qua `apiClient` thay vì đọc Prisma trực tiếp.
  - Hiện đã hoàn tác phần Storefront về trạng thái mẫu cũ; khi triển khai backend module nội dung (`apps/api/src/modules/cms` hoặc `articles`) sẽ nối `GET /api/articles`, `GET /api/articles/:slug` cùng các endpoint `feedback`, `comments`, `like` cho tài khoản đã đăng nhập.
  - Bổ sung `revalidatePath("/news")`, `revalidatePath("/news/[slug]", "page")`, `revalidatePath("/faqs")` và trang chủ vào `revalidateCms()` khi Storefront đã đọc DB.
