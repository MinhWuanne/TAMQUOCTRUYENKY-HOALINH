# Kiến trúc nền tảng

## Tổng quan
Dự án sử dụng monorepo với ba workspace:
- `frontend`: React/Vite cho giao diện game.
- `backend`: Express API, nơi xử lý luật chơi và xác thực dữ liệu.
- `shared`: kiểu dữ liệu và hợp đồng API dùng chung.

## Nguyên tắc thiết kế
1. Backend là nguồn dữ liệu có thẩm quyền; client không tự quyết định kết quả chiến đấu, phần thưởng hoặc quyền sở hữu thành trì.
2. Mọi dữ liệu gameplay gắn với `serverId` để hỗ trợ nhiều máy chủ trong tương lai.
3. Quốc gia được lưu ở hồ sơ nhân vật trong server và khóa sau khi người chơi xác nhận lựa chọn.
4. Các tác vụ theo ngày dùng thời gian máy chủ và múi giờ cấu hình, không dùng đồng hồ từ trình duyệt.
5. Thay đổi lãnh thổ, tài nguyên và phần thưởng phải có transaction, kiểm tra điều kiện và nhật ký sự kiện.

## Các phân hệ dự kiến
- Identity & Player Profile
- General Collection & Progression
- Formation & Turn-based Battle
- Inventory, Equipment & Skills
- Quest, Event & Reward
- Nation, Office & Contribution
- Territory & Siege
- Guild, PvP & Leaderboards

## Thứ tự triển khai
1. Hoàn thiện cấu trúc dự án và quy trình chạy/build.
2. Thiết kế mô hình dữ liệu và API nền.
3. Xây dựng vòng lặp gameplay PvE: sưu tập tướng → lập đội hình → chiến đấu → nhận thưởng.
4. Bổ sung nhiệm vụ, phát triển tướng và sự kiện.
5. Triển khai quốc gia, chức quan và chiến trường lãnh thổ.
