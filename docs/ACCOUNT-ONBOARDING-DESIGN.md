# Thiết kế luồng tài khoản và khởi tạo nhân vật

## Trạng thái nghiệm thu
Các quy tắc dưới đây đã được người dùng xác nhận và là cơ sở cho prototype cũng như thiết kế backend.

## Luồng người chơi
1. **Tài khoản**: đăng ký hoặc đăng nhập.
2. **Máy chủ**: chọn một server. Mỗi server là một thế giới có dữ liệu nhân vật và quốc gia độc lập.
3. **Quốc gia**: chọn Ngụy, Thục hoặc Ngô trước khi đặt tên nhân vật.
4. **Nhân vật**: nhập tên dài 3–16 ký tự.
5. **Xác nhận**: hiển thị máy chủ, quốc gia và tên nhân vật; quốc gia được khóa sau khi tạo.

## Quy tắc nghiệp vụ đã chốt
- **Một nhân vật trên mỗi tài khoản trên mỗi server**: ràng buộc duy nhất theo cặp `(account_id, server_id)`. Không giới hạn một tài khoản tham gia nhiều server; mỗi server có một hồ sơ nhân vật độc lập.
- **Quốc gia bất biến**: nhân vật chọn đúng một trong ba quốc gia Ngụy (`WEI`), Thục (`SHU`) hoặc Ngô (`WU`) trong quá trình tạo. Sau khi tạo thành công, không hỗ trợ đổi quốc gia.
- **Cân bằng dân số mềm**: giai đoạn đầu không áp quota cứng khi chọn quốc gia. Backend cần ghi nhận dân số từng phe theo server để về sau hỗ trợ phe yếu bằng cơ chế được thiết kế riêng; không tự động đổi quốc gia của người chơi.
- **Đổi tên bằng vật phẩm**: cho phép đổi tên khi người chơi sở hữu/sử dụng vật phẩm đổi tên. Việc đổi tên không làm thay đổi tài khoản, server hoặc quốc gia. Cần kiểm tra tính duy nhất tên theo phạm vi server khi đổi tên.
- **Thứ tự tạo nhân vật**: tài khoản → server → quốc gia → tên nhân vật → xác nhận tạo.

## Yêu cầu kỹ thuật cho backend/database
- Bảng nhân vật cần có khóa ngoại tới tài khoản và server.
- Tạo unique constraint trên `(account_id, server_id)` để bảo đảm mỗi tài khoản chỉ có một nhân vật trong một server.
- Tên nhân vật cần unique theo server (ví dụ unique `(server_id, normalized_name)`), tránh trùng do khác chữ hoa/thường hoặc khoảng trắng theo quy tắc chuẩn hóa thống nhất.
- Quốc gia phải được kiểm tra và ghi ở backend trong cùng transaction tạo nhân vật; client không được tự ghi hoặc sửa quốc gia sau khi tạo.
- Đổi tên phải được xử lý phía backend trong transaction: xác thực vật phẩm, kiểm tra tên hợp lệ/trùng, trừ vật phẩm và cập nhật tên đồng bộ.
- Ghi audit event cho tạo nhân vật và đổi tên; lưu lịch sử tên cũ nếu cần phục vụ kiểm tra và hỗ trợ.
- Theo dõi số lượng nhân vật từng quốc gia theo server để phục vụ cơ chế cân bằng mềm. Không dùng số liệu phía client làm nguồn sự thật.
- Việc tạo nhân vật cần idempotency hoặc cơ chế chống gửi lặp để tránh tạo hai nhân vật do double-click/retry.

## Ngoài phạm vi của prototype hiện tại
- Xác thực backend hoàn chỉnh, email verification, hash mật khẩu, session/refresh token và chống brute-force.
- Database MySQL, migrations/schema và API tạo nhân vật thật.
- Cơ chế vật phẩm đổi tên trong kho đồ.
- Thuật toán/chính sách hỗ trợ phe yếu; hiện chỉ chốt nguyên tắc không quota cứng và theo dõi dân số.
