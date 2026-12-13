# Tam Quốc Truyền Kỳ – Hoa Linh

Webgame chiến thuật Tam Quốc theo lượt, phát triển độc lập.

## Công nghệ nền
- Frontend: React + TypeScript + Vite
- Backend: Node.js + Express + TypeScript
- Shared: TypeScript types dùng chung giữa client/server
- Monorepo: npm workspaces

## Yêu cầu
- Node.js 22+
- npm 10+

## Chạy dự án
```bash
npm install
npm run dev
```

Frontend mặc định chạy tại http://localhost:5173  
Backend API mặc định chạy tại http://localhost:3000

## Scripts
- `npm run dev`: chạy frontend và backend
- `npm run build`: build toàn bộ workspace
- `npm run typecheck`: kiểm tra TypeScript

## Trạng thái
Đây là bộ khung ban đầu. Gameplay, đăng nhập, dữ liệu tướng, chiến đấu và thế giới Tam Quốc sẽ được triển khai theo từng giai đoạn.
