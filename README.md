# Tam Quốc Truyền Kỳ – Hoa Linh

Webgame chiến thuật Tam Quốc theo lượt, phát triển độc lập. Trải nghiệm người chơi sử dụng phong cách lịch sử 2.5D; dữ liệu nhân vật, đội hình, chiến đấu, lãnh thổ và phần thưởng được xử lý ở backend.

## Công nghệ

- Node.js 22+ và npm workspaces
- Frontend: React 19, TypeScript, Vite, Phaser 3
- Backend: Express 5, TypeScript, MySQL 8 / InnoDB
- Shared: TypeScript contracts dùng chung giữa frontend và backend

## Các hệ thống hiện có

- Tài khoản, đăng nhập, máy chủ và tạo nhân vật.
- Bốn thế lực: Ngụy, Thục, Ngô, Quần.
- Danh tướng, bộ sưu tập, trang bị và cường hóa.
- Ba đội quân; bố trận sáu vị trí theo kiểu lẻ/chẵn.
- Chiến đấu tự động PvE chiến dịch, công thành và PvP liên quốc.
- Nhật ký chiến đấu có thể phát lại theo từng hành động, bao gồm HP, nộ khí, khống chế và hồi sinh tại từng mốc.
- Bản đồ lãnh thổ, ảnh hưởng quốc gia, bảng xếp hạng, sự kiện và chức quan.
- Nhiệm vụ, túi đồ và hộp thư thông báo kết quả trận đấu.
- Thành trì Phaser, bản đồ thế giới Phaser và giao diện thích ứng desktop/mobile.

Một số hệ thống CTXD mở rộng như cửa hàng giao dịch, bang hội/liên minh, kinh tế tiền tệ hoàn chỉnh, hệ thống âm thanh và vận hành live-service vẫn cần thiết kế dữ liệu/quy tắc riêng; không được giả lập bằng nút bấm không có backend.

## Yêu cầu môi trường

- Node.js 22 trở lên
- npm 10 trở lên
- MySQL 8.0 trở lên

## Cài đặt lần đầu

1. Tạo/cấu hình MySQL và chạy toàn bộ migration SQL theo thứ tự từ `001` đến `018`. Với cơ sở dữ liệu đã có dữ liệu, chỉ chạy các migration chưa áp dụng; không chạy lại các migration cũ.
2. Sao chép `backend/.env.example` thành `backend/.env`, sau đó sửa `DATABASE_URL` theo thông tin MySQL trên máy.
3. Tại thư mục gốc dự án:

```powershell
npm install
npm run typecheck
npm run build
```

## Khởi chạy

Tại thư mục gốc:

```powershell
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3000
- Health check: http://localhost:3000/api/health

Vite proxy các request `/api` sang backend. Backend đọc cấu hình từ `backend/.env`.

## Kiểm tra

```powershell
npm run typecheck
npm run build
npm run test -w backend
```

## Database migrations

Các migration nằm trong `backend/migrations`, đánh số tuần tự. Bản hiện tại có migration đến `018_character_notification_center.sql`. Những thay đổi giao diện không cần migration; các thay đổi schema được ghi thành file SQL mới, không sửa ngược migration đã phát hành.

## Nhánh phát triển

Đợt phát triển hiện tại nằm trên nhánh `fix/army-formation-foundation` và PR #1 đang ở trạng thái draft, chưa merge vào `main`. Chỉ dùng nhánh này để nghiệm thu cho đến khi có quyết định merge.
