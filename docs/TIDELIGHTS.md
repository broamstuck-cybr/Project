# Hải trình ven biển

Bản xem thử [e6a1bb8](https://github.com/broamstuck-cybr/Project/commit/e6a1bb8f134628c3020a287342e18b647d400aea) ngày 18/12/2026 nối tiếp [c86706f](https://github.com/broamstuck-cybr/Project/commit/c86706f1e4710c6d855f48a10c259158271282c0). Bản dựng WebGL2 có mã `e3d31aedcb59`. [Xem clip 13 giây](../qa/tidelights/voyage.mp4) ghi lại quán, Bến Đèn và Thiên Nghi.

## Ánh đèn sau mưa

| Lối vào trước khi sửa | Cùng vị trí sau khi sửa |
| --- | --- |
| ![Quán ở bản c86706f](../qa/tidelights/cafe-before.jpg) | ![Phản chiếu khung cửa và đèn trên đá sau mưa](../qa/tidelights/cafe-after.jpg) |

| Đối chiếu A/B đá ẩm & mạch vữa (nhánh review) | Kiểm tra 4 VRM dưới 3 điều kiện sáng |
| --- | --- |
| ![Đối chiếu lối café trước/sau trên cùng bake 96 mẫu](../qa/tidelights/afterlight-ab.jpg) | ![Cận mặt, tóc, mắt và tiếp đất chân của nhân vật VRM](../qa/tidelights/vrm-character-qa.jpg) |

## Nâng cấp hoạt ảnh xương CC0 & bo mềm hình khối (`98106d03fa2c`)

| Quán cà phê cột tròn, hoa hồng & đèn lụa bo mềm | Sảnh, cầu thang bo vát & tán cây mượt |
| --- | --- |
| ![Cận cảnh quán cà phê cột tròn, lan can tiện, hoa hồng nhiều cánh và đèn lụa](../qa/tidelights/cafe-soft-closeup.jpg) | ![Cầu thang, bồn hoa bo vát và tán cây truyền pháp tuyến mặt cầu mượt](../qa/tidelights/plaza-trees-stairs-soft.jpg) |

| Hoạt ảnh CC0 thật & khóa tay cầm vũ khí | Giao diện tối giản kiểu Afterlight |
| --- | --- |
| ![Lyra Idle CC0, chạy bước dài, Kai thủ kiếm CC0 và Lyra giương cung](../qa/tidelights/vrm-cc0-motion-showcase.jpg) | ![HUD tối giản, bảng thời gian & thời tiết, cài đặt và túi đồ](../qa/tidelights/ui-afterlight-showcase.jpg) |

| Quán cà phê ngoại cảnh & ánh đèn | 10 kiểu thời tiết ven biển |
| --- | --- |
| ![Quán cà phê chi tiết với quầy đá, bàn ghế gỗ, ô dù múi và đèn ấm](../qa/tidelights/cafe-afterlight.jpg) | ![10 kiểu thời tiết từ nắng ấm, sương biển, hoa anh đào tới tuyết rơi](../qa/tidelights/weather-10-showcase.jpg) |

Nhìn xuống dưới cửa quán. Lớp phản chiếu cũ dừng ở bán kính 13,91 m, trong khi lối vào cách tâm hồ hơn 19 m. Lớp mới dùng chính mặt đá đang hiện, chia sẻ ảnh phản chiếu với hồ, giảm dần đến 23,9 m và loại vùng có mái. Mạch vữa, gờ đá và chỗ đọng nước thay đổi độ rõ theo hướng nhìn. Tiếng chân trên nền ướt cũng theo vùng nước này.

Cả hai ảnh chụp lúc 18 giờ 30, sau mưa, mắt máy ở (10,6 · 1,21 · 4,25), nhìn tới (18,65 · 1,42 · 0,05), góc 59°, phơi sáng 1,0, 960 × 540, thời điểm 6,4 giây. Giữ nguyên năm tệp [ánh sáng](../public/lighting/hub/meta.json) với 96 mẫu và 5 lần dội. Cặp ảnh bao gồm cả thay đổi trang trí. Đèn, hoa và đồ trang trí mới nhận sáng lúc chạy, chưa tính lại bóng dội tĩnh cho chúng. [Thông số trước](../qa/tidelights/before.json) và [sau](../qa/tidelights/frames.json) khớp cả bảy góc. Góc ban đêm riêng chụp lúc 20 giờ 30.

![Đường từ quán nhìn ra cổng](../qa/tidelights/avenue.jpg)

Bảy điểm được bổ sung chi tiết theo vị trí. Quán có biển tách trà và bồn hoa. Cổng, tháp và võ đường có mặt số đồng. Vườn và giàn nghỉ treo chuông gió. Lò rèn có giá kiếm. Cây nhận thêm màu hắt ở mặt lá khuất.

## Ba trận liên tiếp

Nhấn **J → Đến cổng → F → Vào trận**. Dùng **WASD** để tiến vào giữa sân, **K** đánh thường, **Q X E R** dùng chiêu, **Space** nhảy né. **1** dùng cung, **2** dùng kiếm. Trên màn hình cảm ứng, chạm biểu tượng khiên có ngôi sao, chạm **Đến cổng**, rồi **Cổng Khe Nứt** và **Vào trận**.

| Ải | Đợt | Trùm | Cách né | Xu / mảnh / XP |
| --- | ---: | --- | --- | --- |
| Hồ Gương | 4 | 2204 | Rời vùng đỏ trước khi lính ra đòn | 150 / 4 / 250 |
| Bến Đèn | 3 | Triều Lửa | Đạn khóa điểm đứng khi vòng đỏ xuất hiện. Di chuyển sau khi thấy dấu | 230 / 6 / 400 |
| Thiên Nghi | 4 | Sao Bắc | Đổi giữa né đạn và đứng trong tâm vành rỗng | 350 / 8 / 650 |

| Bến Đèn | Thiên Nghi |
| --- | --- |
| ![Bến gỗ, buồm và đèn](../qa/tidelights/quay.jpg) | ![Sân đá lam và thiên cầu chuyển động](../qa/tidelights/crown.jpg) |
| ![Vùng sắp trúng đòn của trùm](../qa/tidelights/boss.jpg) | ![Mở lại hành trình sau khi tải trang](../qa/tidelights/complete.jpg) |

Mỗi chiến thắng đưa người chơi về cổng và thưởng một lần. Bấm **F** ở cổng để đánh tiếp. Chơi lại có thưởng nhưng không mở nhầm ải. Dữ liệu cũ có nhiều lượt thắng tại Hồ Gương chỉ mở thêm Bến Đèn. Lưu trong trình duyệt theo địa chỉ, cổng và hồ sơ hiện tại. Tắt lưu hoặc chặn bộ nhớ có thể làm mất tiến độ khi đóng trang.

## Kiểm tra

- [Lượt chơi mới](../qa/tidelights/run.json) chạy từ hồ sơ trống bằng bàn phím và chuột trên Chromium, Intel Graphics qua Vulkan, đồ họa High. Thắng 11 đợt, tải lại còn 3/3, 745 xu, 19 mảnh và 1.300 XP. Đã cộng 15 xu và 1 mảnh khi tìm thấy cổng. Không tự cấp vật phẩm hoặc chỉnh sinh lực.
- [Lượt kiểm tra cũ chạy lại](../qa/tidelights/controls.json) bao gồm tạm dừng, thua và rút lui không thưởng, nâng cấp, đổi vật phẩm, phục hồi dữ liệu bị lỗi. Giao diện đã xem ở 390, 768 và 1440 px. Cảm ứng dùng mô phỏng.
- Clip dùng tiến độ vừa lưu để mở lại hai sân, giấu giao diện và điều khiển máy quay trong game. Ghi 312 khung ở 1280 × 720, không âm thanh, phát 24 khung/giây. Chưa đo tốc độ chơi duy trì trên máy hay điện thoại.
- [Danh sách nguồn](TIDELIGHTS_SOURCES.json) và [cách dùng từng nguồn](COASTAL_LIGHT.md). Không thêm mô hình nhân vật ngoài hoặc dùng video làm nền.

Sau khi cài thư viện và Chromium, có thể tái hiện bằng các lệnh sau.

```sh
npm run test:light
node scripts/test-campaign.mjs
npm run build:hub
node scripts/capture-tidelights.mjs
node scripts/voyage.mjs
SANCTUARY_QA_DIR=.cache/flow node scripts/flow-hub.mjs
```
