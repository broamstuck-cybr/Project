# Coastal Sanctuary · Bàn giao 18/12/2026

Đọc [bản Hải trình](TIDELIGHTS.md) trước khi sửa. Nhánh [codex/tidelights](https://github.com/broamstuck-cybr/Project/tree/codex/tidelights) có mã game [e6a1bb8](https://github.com/broamstuck-cybr/Project/commit/e6a1bb8f134628c3020a287342e18b647d400aea) trên nền [dot/coastal-geological-release](https://github.com/broamstuck-cybr/Project/tree/dot/coastal-geological-release) tại `c86706f`. Bản dựng `e3d31aedcb59`. Lúc bàn giao, `main` ở `d64a82b` và Pages ở `e92ba05`. Hai nơi đó vẫn là bản cũ.

## Chơi và kiểm

1. Node 26, `npm ci` nếu chưa cài thư viện, rồi `npm run play:hub`. Trên máy đang chạy bản thử, mở [trò chơi](http://127.0.0.1:4173/hub.html?lang=vi). **J → Đến cổng → F → Vào trận**. Sau khi thắng nhấn F tại cổng. Nhấn M ngoài trận để khám phá bảy điểm.
2. [Ghi nhận từ trình duyệt](../qa/tidelights/run.json) cho cả ba ải và [kiểm tra lưu, nâng cấp, rút lui](../qa/tidelights/controls.json). Chiến dịch ngắn có 11 đợt, 3 trùm. Giữ trận 70005 từ dự án và hai nhân vật hiện có. Hai sân ngoài khơi, địch và cơ chế mới được dựng cho Sanctuary.
3. [Ánh sáng trước và sau](TIDELIGHTS.md) dùng cùng máy quay và thời tiết. Giữ nguyên 96 mẫu, 5 lần dội. Không đổi tệp trong public/lighting/hub khi chỉ so vật liệu. Dùng `node scripts/capture-tidelights.mjs` sau khi dựng.
4. [Nguồn và phiên bản](TIDELIGHTS_SOURCES.json) gồm hai thư viện MIT, bản lưu Afterlight và bảng giờ, thời tiết Silver Palace. Kiểm tra quyền cho từng tệp trước khi nhập thêm. Không đưa ảnh tham khảo, dữ liệu trích xuất hoặc tệp riêng vào game.

## Việc tiếp theo

- Thử điện thoại thật và đo thời gian mỗi khung trên cấu hình thấp. Kiểm cảnh nhiều địch sát máy quay và chân người chơi trên sàn.
- Khi có nhân vật GLB/VRM có xương và quyền sử dụng rõ, thử riêng ở cận mặt, đi, chạy, quay người, chạm đất, chuyển động tóc và vải. [Kế hoạch nhân vật](CHARACTER_PLAN.md).
- Kiểm tra nhánh và các thay đổi đang làm trên GitHub trước khi nối tiếp. Giữ mốc review riêng cho tới khi được duyệt. Đèo ánh trăng ở pass.html vẫn tách khỏi sảnh.
