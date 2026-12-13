# Thiết kế luồng tài khoản và khởi tạo nhân vật

## Mục tiêu nghiệm thu
Bản này là prototype frontend có thể tương tác, dùng để duyệt UX trước khi xây API và cơ sở dữ liệu. Không có thông tin đăng nhập nào được gửi hoặc lưu.

## Luồng người chơi
1. **Tài khoản**: chuyển đổi giữa tab tạo tài khoản và đăng nhập; kiểm tra email và độ dài mật khẩu ở phía giao diện.
2. **Máy chủ**: chọn Hoa Linh · Khởi Nguyên. Thiết kế hỗ trợ danh sách nhiều máy chủ sau này; hiện chỉ hiển thị một server mẫu.
3. **Nhân vật**: nhập tên 3–16 ký tự; tên được hiển thị ở bước xác nhận.
4. **Quốc gia**: chọn Ngụy, Thục hoặc Ngô. Mỗi thẻ có biểu trưng, định hướng và mô tả riêng; không gán bonus chỉ số ở giai đoạn thiết kế vì cần cân bằng gameplay trước.
5. **Xác nhận**: hiển thị tóm tắt máy chủ, nhân vật, quốc gia và trạng thái khóa lựa chọn.

## Quy tắc nghiệp vụ dự kiến
- Một hồ sơ nhân vật thuộc về một máy chủ cụ thể.
- Quốc gia được chọn một lần khi khởi tạo nhân vật; sau khi xác nhận thì bất biến.
- Nếu cho phép một tài khoản tạo nhiều nhân vật trên cùng server hay chỉ một nhân vật, cần chốt trước khi thiết kế unique constraint.
- Server là nguồn thời gian và nguồn sự thật; client không được tự ghi quốc gia hoặc tự bỏ khóa.
- Các thao tác tạo nhân vật và gán quốc gia phải được xử lý trong transaction phía backend.
- Nên lưu audit event cho hành động tạo nhân vật và chọn quốc gia.

## Câu hỏi cần nghiệm thu
1. Một tài khoản được tạo **một nhân vật hay nhiều nhân vật trên cùng server**?
2. Người chơi có được tạo nhân vật ở nhiều server không? Đề xuất: có, mỗi server là một hồ sơ độc lập.
3. Quốc gia có cần giới hạn số lượng người chơi hoặc cơ chế cân bằng dân số không? Đề xuất: chưa khóa bằng quota cứng ở giai đoạn đầu; theo dõi dân số và dùng cơ chế hỗ trợ phe yếu về sau.
4. Có cho phép đổi tên nhân vật không? Đề xuất: có điều kiện, qua vật phẩm đổi tên; không ảnh hưởng quốc gia.
5. Có cần màn hình chọn quốc gia sau phần tạo nhân vật, hay muốn chọn quốc gia trước khi đặt tên? Prototype hiện đặt tên trước, chọn quốc gia sau.

## Ngoài phạm vi
- Xác thực thật, email verification, mã hóa mật khẩu, refresh token, chống brute-force.
- Lưu dữ liệu MySQL, Prisma schema và API.
- Tích hợp OAuth hoặc thanh toán.
