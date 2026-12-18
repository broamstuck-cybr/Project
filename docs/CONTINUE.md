# Project · Bàn giao cho người tiếp tục

Cập nhật ngày 17/12/2026, giờ Việt Nam. Đây là trang đọc đầu tiên khi đổi phiên. Dùng [lịch sử trang này](https://github.com/broamstuck-cybr/Project/commits/main/docs/CONTINUE.md) để tìm mốc mới nhất. Đọc trạng thái trên nhánh `main` trước khi sửa.

## Mục tiêu hiện tại

Chỉ nâng chất lượng hình ảnh môi trường. Ưu tiên ánh sáng xiên, bóng tiếp xúc, mặt đá ướt và phản chiếu nhìn thấy khi xoay camera thật. Giữ nguyên nhân vật, hệ thống kỹ năng, chỉ số, nhiệm vụ và giao diện trong đợt này. Chủ dự án đã tạm bỏ mục tiêu FPS. Không mở nhiều trình duyệt hoặc tính lại GI nặng khi máy đang bận.

## Mốc đã xác nhận

- [Mã nguồn 9e464ea](https://github.com/broamstuck-cybr/Project/commit/9e464ea) và [trang chơi e92ba05](https://github.com/broamstuck-cybr/Project/commit/e92ba05) cùng bản dựng `06b3a857bca0`. [Chơi thử](https://broamstuck-cybr.github.io/Project/play/?v=06b3a857bca0) · [6 ảnh trước và sau](COASTAL_LIGHT.md) · [Kết quả WebGL2](../qa/sky/review.json).
- Bản dựng này có bầu trời bốn khoảng giờ, hai đuôi sao chổi, xoáy lõm, ánh kim và nước chảy. Dữ liệu GI đang dùng có 96 mẫu và 5 lần dội. Các phép thử bằng phần mềm chỉ xác nhận hình ảnh và lỗi WebGL.
- [League of Stickman 1](../src/data/roster.json) dùng dữ liệu 6.1.6 trong bản 3D của Project. Cổng dẫn tới 70005 và 2204. [Đèo ánh trăng](MOONLIT_PASS.md) là cảnh riêng qua `pass.html`. Kho Android khác chưa được thay đổi.

- **Nhánh review, chưa merge/deploy (18/12):** [76ed537](https://github.com/broamstuck-cybr/Project/commit/76ed537a0dafde5f829bef8ff0a12fcdbe7f23aa) ghép vách đá, mép sóng và sương đêm với bake 96 mẫu/5 lần dội. 14 bộ kiểm CPU, 4 góc WebGL2 không lỗi, 2 ảnh 4K gốc; Low trên trình dựng phần mềm qua 4 đợt/boss, tải lại vẫn ghi thưởng đúng một lần. Đây không phải kết quả FPS hay bản đang chạy trên Pages.

## Đang làm

1. Đã ghép bãi đá 3D và bọt sóng theo giao tuyến của lưới đá với mực biển −11,4 m. `npm run test:light` và `npm run build:hub` đều đạt. Hai góc thử 768 × 432 cho `coast` và `sea` có 336 và 232 lệnh vẽ, không lỗi WebGL. Chưa phát hành web cho mốc này. Chạy `node scripts/check-coastal-light.mjs --terrain` sau khi dựng để kiểm tra đủ sáu góc.
2. Cây ven hồ. Đối chiếu ảnh phố đêm và tán cây ở quảng trường. Kiểm tra ánh sáng xuyên lá ở mặt khuất và phản chiếu trong nước.
3. Dùng chung xử lý ánh sáng phù hợp ở đèo ánh trăng. Chụp trước và sau bằng đúng góc máy. Phân biệt kết quả ở hub với kết quả của đèo.

4. Kiểm nền ướt ở lối café: dùng cùng bản bake, góc máy, giờ và exposure; quan sát phản chiếu đèn lồng chuyển qua mặt đá ẩm, đứt ở mạch vữa và rõ hơn trong vũng nước. Không đổi bake trong lượt so sánh vật liệu này.

## Nguồn và phạm vi

- [Bản lưu Afterlight 14e40ad](https://github.com/broamstuck-cybr/shoptify-winter-reverser-engine/tree/14e40ad5516f6f6954007a317b2ac6f50a56c78b/afterlight-piscine-des-ormes) nằm ở nhánh `afterlight-piscine-des-ormes`. Đọc danh mục vật liệu và các mô-đun ánh sáng trên GitHub. Không tải toàn bộ kho xuống máy. [Khảo sát ngoại tuyến](environment-survey.json) ghi 293 ảnh và 2.054 vùng UV ánh sáng. Dùng hình học và ánh sáng của đúng cảnh Project.
- [Bảng thời gian Silver Palace và hai nguồn shader MIT](COASTAL_LIGHT.md) đã ghi rõ phiên bản. [Chi tiết môi trường](ENVIRONMENT_DESIGN.md) · [Nhật ký](SANCTUARY_LOG.md).
- Ảnh tham khảo chỉ dùng để so sánh ngoại tuyến. Không đưa APK, tài nguyên trích xuất, dữ liệu riêng, thông tin đăng nhập hoặc ảnh mẫu vào kho công khai.

## Cách tiếp tục

- Kiểm tra `git status`, `git fetch origin main gh-pages` rồi so `HEAD` với `origin/main`. Nếu có người khác cùng làm, bảo toàn phần đang sửa của họ.
- Mỗi phần đã kiểm tra cần ghi trong trang này và đưa lên `main`. Ghi riêng bản web nếu đã triển khai. Ghi rõ khi chưa chạy đủ các góc kiểm tra. Dùng `npm run test:light` để kiểm tra nhanh và `npm run build:hub` để dựng hub.
- Trang này là Markdown chuẩn. Có thể mở thư mục `docs` trong Obsidian. Đồng bộ qua Git cần được thiết lập riêng. Không lưu thông tin tài khoản hoặc trạng thái máy vào đây.
