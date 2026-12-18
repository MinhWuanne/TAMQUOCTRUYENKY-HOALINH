# Web GM — gửi tướng/vật phẩm qua thư

## Hành vi đã đối chiếu với gói gốc

- PHP GM gốc tra cứu `player.player_id` theo tên nhân vật rồi ghi một bản ghi vào bảng `mail`.
- Attachment dùng biểu thức gốc: `hero,686,1`, `item,6053,5`, `tech,100`, `diamond,500`, `gold,250`. Nhiều attachment trong Java được phân tách bằng dấu chấm phẩy; giao diện hiện tại gửi một loại mỗi lần.
- Thư gốc đặt `type=1`, `from_id=0`, `from_name=T_COMM_10005`, `has_read=0`, `has_deleted=0`, `attachment_attribute=GM2`, và `item=attachment`.
- PHP GM gốc đặt thời hạn 80 giờ. Web GM giữ nguyên mốc này và dùng thời gian của MySQL đích qua `NOW()`.
- Danh mục gửi là allowlist từ `gm/item.txt`. Dòng lỗi `item,21,：战功册` và mã `diamond1` không được bật để gửi; `diamond` và `gold` dùng biểu thức đặc biệt của PHP GM.
- Số lượng bị giới hạn ở 1–9.999 cho mọi loại để tránh nhập nhầm số lượng quá lớn.

## Đường ghi và ranh giới

Web GM không dùng tài khoản CTXD reader. Mỗi shard phải có `CTXD_GM_WRITE_DATABASE_URL_<KEY>` riêng. Backend chỉ dùng truy vấn có tham số để:
1. Đọc `player_id, player_name` từ `player`.
2. Đọc `vid, to_id, guid, attachment` từ `mail` để khôi phục yêu cầu gửi bị ngắt giữa hai database.
3. Thêm một bản ghi vào `mail` với các cột đã xác định.

Tài khoản writer không cần UPDATE, DELETE, ALTER, DROP hoặc quyền quản trị. Schema audit/idempotency `gm_reward_mail_deliveries` nằm trong GM database riêng, không phải CTXD.

## Cấp quyền MySQL 5.6

Ví dụ cho shard S1; thay mật khẩu bằng mật khẩu ngẫu nhiên riêng và giữ bí mật. Thực hiện bằng tài khoản MySQL quản trị trên đúng MySQL 5.6:

```sql
CREATE USER 'ctxd_mail_writer'@'127.0.0.1' IDENTIFIED BY 'REPLACE_WITH_LONG_RANDOM_PASSWORD';
GRANT SELECT (player_id, player_name) ON s1.player TO 'ctxd_mail_writer'@'127.0.0.1';
GRANT SELECT (vid, to_id, guid, attachment) ON s1.mail TO 'ctxd_mail_writer'@'127.0.0.1';
GRANT INSERT (mail_time, expire_time, type, from_id, from_name, to_id, title, content, attachment, has_read, has_deleted, attachment_attribute, start_time, guid, item)
ON s1.mail TO 'ctxd_mail_writer'@'127.0.0.1';
FLUSH PRIVILEGES;
SHOW GRANTS FOR 'ctxd_mail_writer'@'127.0.0.1';
```

Lặp lại cho từng shard, thay tên database. Không cấp quyền trên database GM hoặc các bảng game khác.

## Cấu hình backend

Thêm URL writer tương ứng vào backend `.env`, ví dụ:

```env
CTXD_GM_WRITE_DATABASE_URL_S1=mysql://ctxd_mail_writer:URL_ENCODED_PASSWORD@127.0.0.1:3307/s1
```

Giữ nguyên `CTXD_READONLY_DATABASE_URL_S1` với tài khoản reader SELECT-only. Nếu mật khẩu có ký tự đặc biệt, URL-encode phần username/password. Không đưa URL vào frontend hoặc Git.

Chạy migration `backend/migrations/gm/002_reward_mail_deliveries.sql` trên database GM đã cấu hình bằng `ADMIN_DATABASE_URL`. Tuyệt đối không chạy migration này trên database CTXD.

## Giới hạn đã biết

- Đây là đường gửi tương thích với PHP GM gốc: ghi vào bảng `mail`. Nó không gọi trực tiếp Java `MailService.sendGmMail()` và không phát Java push `MessageHelper.sendPlayerMailChangeMessage()`. Thư được lưu trong database; người chơi đang online có thể cần làm mới hộp thư hoặc đăng nhập lại để thấy thư.
- Không gửi vật phẩm nếu chưa cấu hình writer riêng. Không có fallback sang reader account.
- Idempotency key UUID được lưu trong `mail.guid` và GM ledger. Khi backend bị ngắt sau khi ghi mail nhưng trước khi ghi audit, lần retry cùng request ID sẽ đối chiếu thư hiện có thay vì tạo thư trùng.
- Không chạy thử gửi vào người chơi thật khi chưa được chủ server cho phép. Kiểm tra trước bằng tài khoản thử nghiệm do chủ server tạo.