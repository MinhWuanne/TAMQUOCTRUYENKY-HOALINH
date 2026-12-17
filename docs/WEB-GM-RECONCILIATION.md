# Đối chiếu Web GM với HT GM gốc

**Nhánh đối chiếu:** `fix/army-formation-foundation`  
**Phạm vi:** Web GM hiện có và phần HT GM gốc đã được đưa vào repo nghiên cứu.  
**Kết luận:** Web GM có login/session/RBAC và audit riêng; Players và Roulette đã có adapter API chỉ đọc theo logic HT và schema snapshot đã kiểm tra. Các trang này chỉ hiển thị dữ liệu thật khi cấu hình riêng CTXD_READONLY_DATABASE_URL bằng tài khoản SELECT-only. Các phân hệ còn lại vẫn là demo; chưa có kết nối Java runtime hay thao tác ghi.

## Tình trạng triển khai Admin mới nhất

Các hạng mục UI đã bổ sung trong đợt gần nhất và những phần còn chặn tích hợp dữ liệu thật được theo dõi tại [ADMIN-DELIVERY-STATUS.md](./ADMIN-DELIVERY-STATUS.md).

## 1. Trạng thái kiến trúc hiện tại

| Thành phần | Trạng thái đã xác minh | Kết luận |
|---|---|---|
| `frontend/src/App.tsx` | Render `AdminAuthGate`; chỉ mở `AdminApp` sau khi xác minh phiên GM | Entry point có đăng nhập riêng |
| `frontend/src/AdminApp.tsx` | 8 phân hệ; bảng nghiệp vụ vẫn demo; audit gọi Admin API | Không coi số liệu demo là live |
| `frontend/src/admin.css` | Giao diện GM responsive | Có thể tiếp tục hoàn thiện UI |
| `backend/src/server.ts` | Express, CORS, Helmet, rate limit, health check, mount `/api/admin` | Admin API tách namespace player |
| `backend/src/auth.ts` | Đăng ký/đăng nhập tài khoản người chơi bằng `accounts` và `auth_sessions` | Không phải GM operator auth; không tái sử dụng cho quản trị |
| `backend/src/routes.ts` | API gameplay người chơi; các route được bảo vệ bởi `requireAuth` | Không dùng player auth cho GM |
| `backend/src/db.ts` | MySQL pool lấy từ `DATABASE_URL` | Chưa chứng minh đang trỏ đến DB gốc |
| `backend/migrations/001-018` | Schema prototype cho account/character/gameplay/world | Không chạy các migration này lên DB CTXD gốc |
| GM audit | Trang audit đọc tối đa 100 sự kiện từ GM DB; hiện ghi login/logout thành công | Chưa ghi failed login hoặc mutation nghiệp vụ |

### Adapter đọc CTXD: Players và Roulette

- Đã xác minh schema snapshot `package/qqsg/空数据库/s1.sql`: bảng `player` có `player_id`, `player_name`, `player_lv`, `status`, `vip_lv`, `force_id`; bảng `turntable_info` có `player_id`, `total_times`, `day_times`, `has_times` và unique key trên `player_id`.
- HT `UserModel::getall/allfind` đọc bảng `player`; `QsModel::alldata/finddata` JOIN `turntable_info a` với `player b` theo `player_id` và trả `player_name`, `total_times`, `has_times`, `player_id`.
- Web API `GET /api/admin/players` và `GET /api/admin/roulette` đã được triển khai với selected columns, prepared values, giới hạn phân trang, tìm kiếm tên/ID và RBAC.
- `GET /api/admin/overview` trả tổng nhân vật, tài khoản bị khóa (`status=1`) và VIP 5+ (`vip_lv>=5`). Không suy diễn online count từ trường status.
- `GET /api/admin/vip` dùng `player.vip_lv`; UI VIP đã gọi API này.
- `GET /api/admin/server-config` đọc `server_config.time`, tương ứng HT `User::servertime()`; UI hiển thị ngày mở server.
- Dashboard và trang Server hiển thị trạng thái kết nối DB thực tế; trang Server đọc ngày mở từ `server_config.time`, không dựng số online, port hoặc CPU/JVM load giả.
- Adapter dùng pool riêng `CTXD_READONLY_DATABASE_URL`; không dùng `DATABASE_URL` hoặc `ADMIN_DATABASE_URL`. Database user phải được cấp SELECT-only ở MySQL.
- Mỗi instance hiện cấu hình một DB game bằng `CTXD_SERVER_LABEL`; chưa có routing nhiều server.
- `player.status` là trạng thái tài khoản (0 bình thường, 1 bị khóa), không phải trạng thái online.
- Schema snapshot thuộc package nghiên cứu, không chứng minh schema deployed server không thay đổi. Phải đối chiếu đúng server trước khi kết nối.

### Xác thực GM

- Tài khoản GM nằm trong database riêng qua ADMIN_DATABASE_URL, không dùng bảng accounts của prototype.
- Cookie gm_session là HttpOnly, SameSite=Strict, thời hạn 8 giờ; token thô không lưu trong database.
- RBAC được kiểm tra ở backend cho từng endpoint. VIEWER không có audit.read.
- Browser Origin được kiểm tra với CLIENT_ORIGIN trên login/logout khi request có Origin.
- GM migration chỉ được áp dụng trên database GM riêng; tuyệt đối không chạy trên database CTXD gốc.

## 2. Đối chiếu từng phân hệ

| Phân hệ Web GM | Bằng chứng HT GM đã kiểm tra | Phần có thể làm trước | Chưa được mở |
|---|---|---|---|
| Dashboard | Chưa có nguồn số liệu GM được xác minh đầy đủ | Khung dashboard, hiển thị trạng thái nguồn dữ liệu | Không dùng số liệu demo như số liệu live |
| Tài khoản & nhân vật | `User.php`, `UserModel.php`; bảng `player`; list, status, find theo tên | API tra cứu read-only, phân trang, tìm theo tên/ID sau khi xác minh schema và kết nối | Khóa/mở khóa, đổi quốc gia |
| VIP | `Vip.php` có trong inventory rà soát sơ bộ, chưa được đồng bộ vào repo nghiên cứu hiện tại | Giữ UI, chuẩn bị DTO/filter sau khi lấy lại source đầy đủ | Thay VIP level |
| Thẻ tháng | `Month.php` và `Month1.php` có trong inventory sơ bộ; Month1 gần trùng Month nhưng có typo `plaer_id` | Giữ UI; xác minh controller/model/view và bảng/cột trước khi làm API | Kích hoạt/gia hạn/claim |
| Vòng quay | `Qs.php`, `QsModel.php`; join `turntable_info` với `player`; đọc `total_times`, `has_times` | API danh sách và tìm kiếm read-only | Sửa `has_times`, reset `total_times` |
| Chiến xa | `Car.php` có trong inventory rà soát sơ bộ, chưa có source đầy đủ trong repo nghiên cứu hiện tại | Giữ UI; cần controller/model/view và schema để xác minh field | Sửa tư chất/chỉ số |
| Máy chủ & cấu hình | `User.php` đọc `server_config.id=1.time`; sửa thời gian mở server | Xác minh bảng/cấu hình và trình bày read-only | Sửa thời gian, restart/reload |
| Nhật ký quản trị | Chưa xác minh được audit log gốc đáng tin cậy | Thiết kế audit mới cho mọi hành động Admin | Không hiển thị log demo như log thật |

## 3. Rủi ro nghiệp vụ đã xác minh

### 3.1 Tài khoản/người chơi

HT `User::off` không chỉ đổi trạng thái. Nó đặt:
- `player.status = 1`
- `player.player_lv = 1`

HT `User::on` đặt `player.status = 0`.

Các thao tác đổi quốc gia cập nhật nhiều bảng:
- `player.force_id`
- `player_official.force_id` và `player_official.official_id = 1994`
- `player_contend_core.force_id`

Các đoạn controller đã xem không thể hiện transaction bao trọn các cập nhật này, kiểm tra trạng thái online, audit trail hoặc invalidation/push tới Java runtime. Không port nguyên trạng các mutation này sang Web GM.

### 3.2 Vòng quay

HT `Qs::editfile` đọc `turntable_info` theo `player_id`.  
HT `Qs::editnew` ghi `has_times`.  
HT `Qs::clear` đặt `total_times = 0`.

Danh sách dùng join `turntable_info.player_id = player.player_id`, hiển thị tên, tổng lượt và lượt hiện có. Có thể tái tạo phần read-only sau khi xác minh schema và quyền truy cập. Không bật mutation trước khi hiểu counter semantics và side effects.

### 3.3 VIP, thẻ tháng, chiến xa

Inventory trước đó ghi nhận:
- `Car.php`: chỉnh sửa thuộc tính chiến xa.
- `Month.php`: kích hoạt thẻ tuần/tháng.
- `Month1.php`: gần trùng `Month.php`, có typo `plaer_id`.
- `Vip.php`: chỉnh VIP level.

Đây mới là kết quả rà soát sơ bộ; source đầy đủ chưa có trong repo nghiên cứu GitHub tại thời điểm đối chiếu này. Không tự suy diễn tên cột, công thức, thời hạn, điều kiện hoặc transaction.

## 4. Trạng thái tích hợp hiện tại

- Đã có màn hình login, restore session, logout, backend role checks và trang audit xác thực.
- Players và Roulette đã có API chỉ đọc; UI tự gọi API và chỉ dùng dữ liệu CTXD khi kết nối thành công. Nếu chưa cấu hình CTXD reader, API trả 503 và UI giữ dữ liệu demo có cảnh báo.
- VIP đã đọc dữ liệu player.vip_lv. Month card và chariot vẫn là demo do source/schema chưa đủ bằng chứng. Server page đọc ngày mở server và trạng thái DB, nhưng chưa phải giám sát tiến trình Java.
- Adapter hiện chỉ nhắm tới một database/server mỗi backend instance; chưa triển khai multi-server routing.
- Chưa có thao tác ghi nào vào database game gốc.

## 5. Kế hoạch hoàn thiện theo thứ tự an toàn

### Giai đoạn A — hoàn thiện UI nền

1. Chuẩn hóa layout, table, pagination, search/filter và loading/empty/error states.
2. Tách demo data khỏi component; đánh dấu demo ở một nguồn cấu hình duy nhất.
3. Thay ngày giờ hard-code bằng thời gian hệ thống/API.
4. Bổ sung trang chi tiết người chơi dạng read-only.
5. Dashboard chỉ tổng hợp số liệu khi API đã trả nguồn và timestamp rõ ràng.

### Giai đoạn B — nền tảng GM backend

1. Tạo identity riêng cho GM operator; không dùng `accounts` của người chơi.
2. Thiết kế session an toàn, logout/expiry, RBAC theo từng quyền.
3. Bảo vệ mutation bằng CSRF/origin validation; kiểm tra quyền ở server trên từng endpoint.
4. Tạo audit event append-only, ghi operator, action, target, timestamp, result và correlation ID.
5. Tách Admin API khỏi route gameplay hiện tại bằng namespace `/api/admin`.

### Giai đoạn C — read-only integration

1. Xác minh topology và bản sao DB dùng cho kiểm thử.
2. Hoàn thiện Player Search/List trước.
3. Hoàn thiện Roulette List sau đó.
4. Lấy lại source đầy đủ của Car/Month/Vip và đối chiếu với schema.
5. Đối chiếu kết quả API với HT gốc trên dữ liệu thử nghiệm.

### Giai đoạn D — mutation có kiểm soát

Chỉ xem xét từng thao tác sau khi đã có đặc tả: quyền, validation, transaction, trạng thái online, Java cache/push, rollback, audit và test trên môi trường cô lập.

## 6. Quy tắc không được vi phạm

- Không kết nối trình duyệt trực tiếp tới MySQL.
- Không đưa credential DB hoặc legacy GM secret vào frontend.
- Không trỏ migrations prototype 001-018 vào database CTXD gốc.
- Không tái sử dụng player login làm GM login.
- Không bật mutation chỉ vì HT cũ có nút thao tác.
- Không coi số liệu hard-code trong `AdminApp.tsx` là trạng thái server thật.

## 7. Tiêu chí hoàn thành đợt Admin foundation

- UI phân biệt rõ demo/live và có loading/error/empty state.
- GM operator login/session hoạt động độc lập với player account.
- RBAC được thực thi ở backend, không chỉ ẩn nút trên frontend.
- Player lookup và roulette lookup đọc từ nguồn đã xác minh.
- Audit log là dữ liệu backend append-only.
- Chưa có mutation nào được mở khi chưa có đặc tả side-effect Java/cache/push.


## 5. Month-card and Chariot read-only adapters

The packaged HT source and SQL snapshot have now been checked directly:

- Month page: HT lists all rows from `player`, then fetches month-card information separately by player ID. The adapter preserves the player-list behavior and adds the associated card metadata. Since the source table has no unique key on `player_id` and HT `find()` has no explicit ordering, the adapter selects the lowest `vid` deterministically and includes the number of rows for that player.
- Chariot page: HT joins `player_chariot.unique_id` to `player.unique_id`, filters `improvement_lv=50`, and returns `bag_vid`, `star_lv`, `improvement_lv` and three aptitude fields. The adapter follows this read path and does not expose the HT action that changes aptitudes to 1200.
- Both pages now use server-side pagination/search, refresh, CSV export and LIVE READ ONLY detail view. Demo rows remain only as fallback when the CTXD reader is unavailable.

The bundled SQL is a 2020 snapshot. Validate it against the deployed database and confirm DB/PHP timezone alignment before connecting. No game database has been modified.
