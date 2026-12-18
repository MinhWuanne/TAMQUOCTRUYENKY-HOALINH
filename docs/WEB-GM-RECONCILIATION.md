# Đối chiếu Web GM với HT GM gốc

**Phạm vi:** Web GM hiện tại, HT GM đóng gói trong `QQSG-SERVER-RESEARCH`, và schema snapshot `package/qqsg/空数据库/s1.sql`.

## 1. Kết luận hiện tại

Web GM đã có đăng nhập GM riêng, RBAC, audit, quản lý tài khoản GM riêng, dashboard và các trang đọc CTXD chỉ đọc. Không có API ghi vào bảng game CTXD. Các endpoint chỉ được coi là dữ liệu thật sau khi cấu hình CTXD reader bằng tài khoản MySQL SELECT-only và kiểm tra với đúng schema triển khai.

## 2. Phạm vi HT GM gốc

### Menu được bật trong HT
- `User`: quản lý tài khoản/nhân vật.
- `Qs`: quản lý vòng quay.
- `Month`: quản lý thẻ tháng.
- `Vip` và `Car` có controller/model/view nhưng mục menu đang bị comment trong `view/template/menu.html`; đây không phải phân hệ đang hiển thị mặc định trong HT snapshot.
- `Index::login` dùng một GM secret hard-code trong controller rồi đặt session `gm=yzok`. Không port cơ chế này sang Web GM.

### Controller/model đã đối chiếu

| Phân hệ | Source HT | Logic đọc đã xác minh | Logic ghi gốc chưa port |
|---|---|---|---|
| Account | `controller/User.php`, `model/User.php` | `player`, sort `player_id DESC`, search name, filter status | `off` đặt `status=1` và `player_lv=1`; `on` đặt `status=0`; đổi force cập nhật thêm `player_official` và `player_contend_core` |
| Roulette | `controller/Qs.php`, `model/Qs.php` | JOIN `turntable_info.player_id` với `player.player_id`; đọc `total_times`, `has_times` | sửa `has_times`; clear đặt `total_times=0` |
| Month card | `controller/Month.php`, `model/Month.php` | list toàn bộ `player`; tìm theo tên; lấy chi tiết `player_month_card` theo `player_id` | `card_id=1` là 7 ngày, `card_id=2` là 30 ngày; chặn kích hoạt lại nếu còn ngày; insert/update ngày kích hoạt và nhận thưởng |
| Month1 | `controller/Month1.php` | Bản gần trùng Month | Có typo `plaer_id` trong nhánh update; không dùng làm chuẩn |
| VIP | `controller/Vip.php`, `model/Vip.php` | list/search bảng `player`, đọc `vip_lv` | cập nhật `player.vip_lv` |
| Chariot | `controller/Car.php`, `model/Car.php` | JOIN `player_chariot.unique_id` với `player.unique_id`, lọc `improvement_lv=50`, trả `bag_vid`, `star_lv`, ba aptitude | đặt `att_aptitude`, `def_aptitude`, `hp_aptitude` thành 1200 |
| Server opening date | `controller/User.php::servertime` | đọc `server_config.id=1.time` | `editTime` ghi lại timestamp mở server |

### Ghi chú nghiệp vụ
- `player.status` là trạng thái tài khoản 0/1, không phải online/offline.
- HT `User::off` có side effect reset level về 1; tuyệt đối không rút gọn thành khóa tài khoản đơn giản.
- Đổi quốc gia ghi nhiều bảng và reset `official_id=1994`; chưa chứng minh có transaction bao trọn hoặc đồng bộ Java runtime.
- `player_month_card` không có unique key trên `player_id`; HT `find()` không chỉ định thứ tự. Web adapter chọn `MIN(vid)` cho tính xác định và trả số record liên quan để đối chiếu.
- Web adapter tính ngày còn lại bằng `DATEDIFF(CURDATE(), DATE(last_active_date))`; cần xác nhận DB timezone tương ứng với PHP host. HT ghi ngày kích hoạt ở dạng date nên thường khớp ở mức ngày.

## 3. Web GM đã triển khai

| Phân hệ | API / nguồn | Trạng thái UI |
|---|---|---|
| Dashboard | `/api/admin/overview`, `/health` | Thống kê CTXD khi reader kết nối; không dựng online/JVM metrics |
| Players | `/api/admin/players` | Live read-only, search, phân trang, chi tiết, CSV |
| VIP | `/api/admin/vip` | Live read-only `player.vip_lv`; không sửa VIP |
| Month card | `/api/admin/month` | Live read-only player list + thẻ, ngày kích hoạt/nhận, ngày còn lại |
| Roulette | `/api/admin/roulette` | Live read-only tổng lượt và lượt còn |
| Chariot | `/api/admin/chariot` | Live read-only chiến xa cải tạo cấp 50 và aptitude |
| Server | `/api/admin/server-config`, `/health` | Ngày mở server và kết nối DB; không điều khiển Java process |
| Audit | `/api/admin/audit` | GM audit riêng, tìm kiếm theo action/email/IP và phân trang |
| GM accounts | `/api/admin/admins` và mutation tương ứng | SUPER_ADMIN-only; quản lý tài khoản trong GM DB riêng |

## 4. Ranh giới database và bảo mật

- `DATABASE_URL`: prototype player/game; không dùng làm GM DB hoặc CTXD reader.
- `ADMIN_DATABASE_URL`: database riêng cho GM users/sessions/audit; chỉ chạy `backend/migrations/gm/001_admin_schema.sql` ở đây.
- `CTXD_READONLY_SERVERS` + `CTXD_READONLY_DATABASE_URL_<KEY>`: allowlist nhiều shard, mỗi shard có pool riêng và tài khoản MySQL chỉ có SELECT; legacy single URL vẫn hỗ trợ. Không chạy migration.
- GM password dùng scrypt với salt ngẫu nhiên; session token lưu dạng SHA-256 hash; cookie HttpOnly, SameSite=Strict, 8 giờ.
- Chỉ SUPER_ADMIN quản lý tài khoản GM. UI/API không cho tạo hoặc gán SUPER_ADMIN; tài khoản này khởi tạo bằng bootstrap.
- Tắt tài khoản hoặc reset mật khẩu sẽ thu hồi session. Không cho tự khóa, tự đổi role, tự reset mật khẩu; không cho khóa SUPER_ADMIN hoạt động cuối cùng.
- Các thao tác quản lý GM ghi audit event. Các thao tác này chỉ ghi vào GM DB, không ghi vào game DB.
- Chưa có MFA, failed-login audit hoặc live DB integration test.

## 5. Chưa được xác minh / chưa triển khai

- Chưa kết nối CTXD database thực tế; schema trong package là snapshot 2020 và cần so sánh với deployment.
- Chưa có online count, JVM/process health, CPU/RAM, game port, restart/maintenance controls.
- Multi-server routing đã được thêm theo danh sách allowlist ở backend. Mỗi shard có pool riêng và UI có bộ chọn server; chưa có live database connection test.
- Ngoại lệ mutation duy nhất hiện tại là gửi thư phần thưởng vào bảng mail theo đường PHP GM gốc. Các thao tác account, VIP, month, roulette, chariot và server time vẫn bị khóa.
- Chưa chứng minh browser client có thể giao tiếp trực tiếp với HTTP gateway của Java game server.

## 6. Hướng tiếp theo

1. Khi sẵn sàng, đối chiếu schema deployment và cấu hình một MySQL reader SELECT-only trên môi trường thử nghiệm.
2. So sánh từng trang Web GM với HT gốc bằng cùng server, bộ lọc và nhân vật; đặc biệt kiểm tra player_month_card có duplicate rows.
3. Tiếp tục nghiên cứu Java gateway/session/runtime để xác định cách quan sát trạng thái online và side effects.
4. Với các thao tác khác, chỉ thiết kế write API sau khi có transaction plan, validation, Java cache/push, rollback và audit cho từng nghiệp vụ.


## 7. Shard topology evidence

The package-level server mapping is documented in `CTXD-SHARD-TOPOLOGY.md`: three game instances use `s1/s2/s3` with server IDs `910001/910002/910003`; the List service is a separate `qqsg_list` database. HT PHP points to `s1` by default. The Web GM multi-shard registry uses explicit backend allowlisting and does not expose DB credentials to the browser.


## 8. Write-operation safety review

See GM-WRITE-OPERATIONS-SAFETY.md for the source-backed mutation matrix. The only implemented game-data write is the constrained legacy GM reward-mail path; all other CTXD game-data modules remain read-only.


## 9. Original GM reward catalog integrated into Web GM

- Added a real Web GM catalog page backed by the original `gm/item.txt` allowlist. The list includes entries classified as hero, item, currency and technology points.
- The Web GM endpoint is authenticated and read-only; it does not depend on the CTXD player database.
- Catalog IDs and names are preserved as packaged, including original Chinese labels. The list is not claimed to be the complete static game configuration.
- Sending mail/rewards remains disabled until Java mail handling is traced and tested. The PHP source alone proves a direct insert into `mail`, not that every attachment format is accepted or delivered correctly by the live game runtime.

## 10. GM reward mail delivery

- UI page: Phát thưởng qua thư; visible only to ADMIN and SUPER_ADMIN.
- Recipient search uses the selected shard's live player table. No sample player records are created.
- Item/hero/technology expressions are composed from the original GM allowlist; diamond and gold use the special PHP expressions. diamond1 and the malformed item,21 source line are not sendable.
- POST /api/admin/rewards/mail inserts into the selected shard's mail table using the legacy PHP field values and an 80-hour expiry. A dedicated writer URL is required; the read-only URL is never reused for writes.
- gm_reward_mail_deliveries stores operator, target, attachment, mail VID and UUID idempotency state in the GM database. Apply backend/migrations/gm/002_reward_mail_deliveries.sql to that GM database and run npm run gm:check -w backend.
- This path does not call Java MailService.sendGmMail() or emit MessageHelper.sendPlayerMailChangeMessage(). Mail persistence is confirmed by the insert result; live mailbox visibility and refresh behavior must be tested with a controlled player on the intended shard.