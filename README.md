# CTXD Web — Hoa Linh

Dự án đưa hệ thống CTXD gốc lên nền tảng website, ưu tiên **Web GM trước**, đồng thời giữ nguyên định hướng tái sử dụng Java game server và database gốc.

## Mục tiêu kiến trúc

- **Web GM:** giao diện quản trị trên trình duyệt; thay thế giao diện cũ, tái sử dụng nghiệp vụ đã xác minh.
- **Original Java Server:** tiếp tục là authoritative game engine; không viết lại gameplay bằng Node.js/TypeScript.
- **Original Database:** giữ schema và dữ liệu gốc trong giai đoạn tích hợp; mọi thao tác quản trị phải đi qua API có kiểm soát.
- **Web Game Client:** chưa triển khai lại gameplay. Đang khảo sát client gốc, runtime và giao thức để chọn cách nhúng/tích hợp phù hợp.
- **Gateway/Adapter:** chỉ bổ sung khi cần để chuyển đổi transport, session, payload và push cho trình duyệt.

## Công nghệ hiện có

- Frontend: React + TypeScript + Vite.
- Backend scaffold: Node.js + Express + TypeScript.
- Shared: TypeScript workspace.
- Monorepo: npm workspaces.

Backend scaffold hiện tại chưa phải Admin API tích hợp server gốc. Không đưa credential hoặc kết nối trực tiếp database game vào trình duyệt.

## Chạy dự án

Yêu cầu Node.js 22+ và npm 10+.

```bash
npm install
npm run dev
```

Frontend: http://localhost:5173  
Backend scaffold: http://localhost:3000

## Trạng thái hiện tại

### Web GM foundation v0.1

Đã dựng giao diện nền:
- Dashboard tổng quan.
- Tài khoản và nhân vật.
- VIP.
- Thẻ tháng.
- Vòng quay.
- Chiến xa.
- Máy chủ và cấu hình.
- Nhật ký quản trị.

**Lưu ý:** dữ liệu đang là dữ liệu minh họa, giao diện read-only. Chưa kết nối database/server gốc và chưa thực hiện mutation thật.

### Việc tiếp theo

1. Chuẩn hóa layout, component và phân quyền Admin.
2. Truy vết từng thao tác GM đến Java service/DAO/cache/message.
3. Thiết kế Admin API có RBAC, CSRF protection, validation và audit log.
4. Tích hợp read-only với server/database gốc trong môi trường cô lập.
5. Mở từng thao tác thay đổi dữ liệu sau khi xác minh side effect và consistency.
6. Tiếp tục xác định runtime/client gốc và khả năng chạy trong browser.

Tài liệu triển khai ban đầu: [docs/WEB-GM-FOUNDATION.md](docs/WEB-GM-FOUNDATION.md)
