# Mã phản hồi & lỗi — Module `assistant`

| Mã KEY | HTTP | Ý nghĩa |
| :--- | :---: | :--- |
| `ASSISTANT_REPLY_SUCCESS` | 200 | Trợ lý AI trả lời thành công |
| `VALIDATION_ERROR` | 400 | Tin nhắn rỗng hoặc vượt quá độ dài cho phép |
| `TOO_MANY_REQUESTS` | 429 | Vượt giới hạn tần suất (6 lượt/phút/IP, 25 lượt/ngày/IP hoặc trần 200 lượt/ngày toàn storefront) |
| `ASSISTANT_REQUEST_FAILED` | 502 | Không thể kết nối hoặc nhận phản hồi từ Gemini API |
| `ASSISTANT_NOT_CONFIGURED` | 503 | Máy chủ chưa cấu hình `GEMINI_API_KEY` |
