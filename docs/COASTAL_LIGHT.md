# Ánh sáng ven biển

## Hải trình · 18/12/2026

[Đối chiếu lối quán sau mưa](TIDELIGHTS.md) giữ độ phơi sáng, góc nhìn, giờ, thời tiết và ánh sáng đã tính. [Bài viết của nhóm Afterlight](https://developers.openai.com/blog/building-afterlight-with-astra) và [danh mục vật liệu trong bản lưu](https://github.com/broamstuck-cybr/shoptify-winter-reverser-engine/tree/14e40ad5516f6f6954007a317b2ac6f50a56c78b/afterlight-piscine-des-ormes/beautified) là nguồn đối chiếu cho bề mặt, ánh hắt và cách so cảnh. Sanctuary tạo vệt nước riêng theo lưới lát đá, độ nhám và mạch vữa. Không đưa ảnh hoặc mô hình từ bản lưu vào game.

Dùng lại cách tính ánh lóe của kaze-mio cho đá ướt. Chuyển phần CalculateGI từ [AvatarShaderUtils.hlsl của Gaolingx](https://github.com/Gaolingx/GenshinCelShaderURP/blob/de973d8d7dd796fc48030497db1893b3626a3559/Shaders/V5.0Beta/ShaderLibrary/AvatarShaderUtils.hlsl) sang hàm leafBounce để lấy màu từ các đầu dò của cảnh. Hai thông báo MIT được giữ trong mã. Đã đối chiếu lại hai tệp giờ, thời tiết Silver Palace và ba tệp mã ánh sáng.

## Đối chiếu trước · 17/12/2026

Bản đối chiếu dùng đúng camera và giờ của [Tide](../qa/tide/environment.json). Bên trái là ảnh đã xuất bản, bên phải là khung WebGL2 mới. Mỗi nửa ảnh rộng 1280 px, cao 720 px. Không đưa ảnh đối chiếu vào cảnh.

| Góc | Thay đổi có thể kiểm tra |
| --- | --- |
| [Hồ gương](../qa/sky/basin.jpg) | Trời chạng vạng chuyển từ hồng sang xanh thẫm ở cao độ lớn. Hai nhánh sao chổi tách màu, ánh đèn vẫn ấm. |
| [Cổng](../qa/sky/gate.jpg) | Lưới xoáy lõm vào 1,38 m tại tâm, mép cố định ở bán kính 4,12 m. |
| [Thác](../qa/sky/cascade.jpg) | Dòng nước nhận vệt sáng theo hướng nhìn. Nhiễu mặt nước phá các vòng bọt đều nhau ở chân thác. |
| [Vách biển](../qa/sky/coast.jpg) | Sóng nhận phản sáng nhỏ, màu nước đổi theo khoảng cách tới bờ. Hình học vách đá giữ nguyên. |
| [Nắng chiều](../qa/sky/sun.jpg) | Kiểm tra biên mây, ánh kim của cổng và hình phản chiếu của tháp. |
| [Phố đêm](../qa/sky/night.jpg) | Kiểm tra độ tách giữa đèn vàng, nền trời và các bề mặt khuất sáng. |

## Nguồn kỹ thuật

- [SilverPalace-Resources](https://github.com/SilverPalaceGame/SilverPalace-Resources/tree/99df42f691a1b0bb9256cfe50b06fe6fc32dab49/TableData/ReadableData/Client) cung cấp bốn mốc 06, 10, 17 và 19 giờ trong `p_gametimetable.txt`. Mỗi lần chuyển kéo dài 90 phút trong đồng hồ của Sanctuary. `c_gameweather.txt` dùng để kiểm tra bốn nhóm thời tiết trên bốn khoảng giờ. Game giữ nguyên cách chọn thời tiết và dữ liệu nhiệm vụ. Đã so khớp 18.982 tệp trong bản tải với mã băm Git của kho nguồn. Không đóng gói hay phát hành lại bản tải.
- [UnityGenshinToonShader](https://github.com/kaze-mio/UnityGenshinToonShader/blob/af8f00c7a0cac455b308238576b344df7ed1cc1f/Shaders/ToonForwardPass.hlsl) cung cấp cách chuyển sáng tối theo pháp tuyến và cách tính đốm phản sáng phi kim. Bản GLSL nhận mật độ mây và độ dày dòng nước, dùng đạo hàm để làm mềm ngưỡng theo kích thước điểm ảnh.
- [GenshinCelShaderURP](https://github.com/Gaolingx/GenshinCelShaderURP/blob/de973d8d7dd796fc48030497db1893b3626a3559/Shaders/V5.0Beta/ShaderLibrary/AvatarSpecularHelper.hlsl) cung cấp cách tách vùng phản sáng gắt trên kim loại. Đồng thau dùng ánh sáng trực tiếp sau bóng đổ và đầu dò phản xạ của Sanctuary. [Mã chuyển sang GLSL và hai thông báo MIT](../src/hub/optics/coastal-light.glsl) đi cùng bản dựng.
- [Afterlight](https://afterlight-piscine-des-ormes.openai.chatgpt.site/) và [Skyrail](https://hogwarts-skyrail.geekcatxx.chatgpt.site/) là mốc quan sát ánh sáng. Bản này giữ nguyên bản đồ sáng 96 mẫu, 5 lần dội, 11.253 đầu dò và mô hình nhân vật của phiên bản trước.

## Kiểm tra lại

`npm run test:light` chạy ngoại tuyến. `node scripts/test-coastal-light.mjs --upstream` chỉ đọc và đối chiếu năm tệp văn bản đã ghim trên GitHub trong bộ nhớ, tổng cộng 19.367 byte. Không cần tải cả kho.

`SANCTUARY_GPU=software npm run verify:light` dùng bộ ảnh riêng trong `refs/` hoặc thư mục chỉ định qua `SANCTUARY_REFERENCE_ROOT` để kiểm tra nguồn. Ảnh mới mặc định nằm ở `.cache/coastal-light/`. [Báo cáo](../qa/sky/review.json) ghi thông số từng khung. Đây là kiểm tra đồ họa, không đo tốc độ khung hình, không xác nhận toàn bộ chiến dịch.

Vòng đầu cho thấy tâm cổng sáng gần trắng, hai vệt sao trùng nhau và phản sáng dưới thác lặp đều. Vòng sau thu vùng sáng ở tâm, tách hai đường cong sao chổi và giảm các dải bọt lặp. Mảng cây và vách đá ở xa vẫn cần thêm chi tiết hình học.
