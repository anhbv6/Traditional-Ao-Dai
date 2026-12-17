# Mã phản hồi & lỗi — Module `chat`

| Mã KEY | HTTP | Ý nghĩa |
| :--- | :---: | :--- |
| `CHAT_CONVERSATION_FOUND` | 200 | Lấy hội thoại chat với cửa hàng thành công |
| `CHAT_MESSAGE_SENT` | 201 | Gửi tin nhắn tới cửa hàng thành công |
| `CHAT_MESSAGE_REQUIRED` | 400 | Tin nhắn trống và không có ảnh đính kèm |
| `VALIDATION_ERROR` | 400 | Dữ liệu gửi lên không hợp lệ |
| `TOO_MANY_REQUESTS` | 429 | Gửi tin nhắn quá nhanh (giới hạn 15 tin/phút/IP) |
