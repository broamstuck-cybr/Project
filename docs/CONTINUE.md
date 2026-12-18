# Coastal Sanctuary · Bàn giao 18/12/2026

Đọc [bản Hải trình](TIDELIGHTS.md) trước khi sửa. Nhánh review mới [review/afterlight-vrm-polish](https://github.com/broamstuck-cybr/Project/tree/review/afterlight-vrm-polish) nối tiếp từ nền [codex/tidelights](https://github.com/broamstuck-cybr/Project/tree/codex/tidelights) (`b36f61e`, trên nền `c86706f`), giữ nguyên `main` (`d64a82b`), Pages (`e92ba05`), `dot/coastal-geological-release` (`c86706f`) và `codex/tidelights` (`b36f61e`). Bản dựng `1a98e5f62e09b821a8ecb2c0f27e4b3139436e413f98030e75b328317a4f2a7b`. Phiên thực chạy: Antigravity (Gemini 4 Neon High).

## Đã bổ sung trên nhánh review

1. **Quán cà phê & bề mặt Afterlight (không tăng sáng toàn cảnh):** [Ảnh quán Afterlight](../qa/tidelights/cafe-afterlight.jpg) nâng cấp toàn bộ khu quán với nội thất chiều sâu (tường gạch gỗ âm, kệ chai lọ, bóng đèn thủy tinh hắt ấm qua khung cửa chia ô thay mảng vàng phẳng), quầy pha chế đá cẩm thạch & máy espresso đồng, bàn ghế tiện gỗ có đệm, bộ tách đĩa sứ, bình thủy tinh, menu chữ A và ô dù vải múi (`LatheGeometry` chia sẻ hình học) giữ nguyên 5 tệp bake `public/lighting/hub/*` (96 mẫu, 5 lần dội). Nâng lớp đá ẩm 5 mẫu bất đẳng hướng, mạch vữa cắt sạch phản chiếu và vân gỗ ẩm thớ chân thực (`src/hub/finishes.ts`).
2. **Nhân vật VRM, gắn cung đúng tay & chuyển động mượt:** Gắn cung lên đúng tay trái (`HandL`, thân cung hướng `+Z`, dây `-Z`), gắn kiếm cân đối tay phải; hoàn thiện chuyển động toàn thân (`Hips`, `Spine`, `Chest`, `UpperChest`, `ShoulderL/R`, `Neck`, `Head`, co ngón tay, nghiêng người khi cua, dáng đứng thả lỏng, tư thế giương cung ngang tầm má và phòng thủ kiếm) trên 4 mẫu VRM CC0 (`Kai`, `Lyra`, `Sena`, `Iris`). [Ảnh kiểm tra dáng & giương cung](../qa/tidelights/vrm-bow-idle-aim.jpg).
3. **10 kiểu thời tiết Afterlight + chu kỳ ven biển:** Mở rộng bộ thời tiết gồm *Quang*, *Sau mưa*, *Mưa phùn*, *Mưa rào*, *Dông*, *Sương biển*, *Hoàng hôn hổ phách*, *Trời sao*, *Gió hoa anh đào*, *Tuyết ven biển* và *Chu kỳ ven biển* với hạt mưa nghiêng gió, tuyết rơi có che mái (`Coastal snowfall`), cánh hoa & đốm sáng trời sao cùng điều biến ấm/lạnh chân trời (`src/hub/weather.ts`, `optics/skylight.glsl`). [Ảnh 10 kiểu thời tiết](../qa/tidelights/weather-10-showcase.jpg).
4. **Giao diện tối giản obsidian kiểu Afterlight:** Thay mới biểu tượng nét đơn 1.5px chuẩn đồng nhất, nền obsidian mờ sâu (`#11110f`), chữ kem ấm (`#f4efe6`) & điểm nhấn hổ phách (`#e6be82`), bỏ khung lục giác/hoa văn rườm rà và bố trí nút chọn nhanh 10 thời tiết ngay trong bảng Thời gian `[T]`. [Ảnh 4 màn hình giao diện](../qa/tidelights/ui-afterlight-showcase.jpg).
5. **Sửa chốt neo cổng Thủy Triều:** Giữ gốc nhóm `Rings` của `src/hub/tide-gate.ts` đúng tại socket chuẩn để khớp toàn bộ kiểm tra landmark.

## Chơi và kiểm

1. Node 26, `npm ci` nếu chưa cài thư viện, rồi `npm run play:hub`. Mở [trò chơi](http://127.0.0.1:4173/hub.html?lang=vi). **J → Đến cổng → F → Vào trận**. Sau khi thắng nhấn F ở cổng để đánh tiếp; nhấn **B** mở túi đồ bảo vật; nhấn **C** chọn nhân vật và bạn đồng hành.
2. Toàn bộ 15 bộ kiểm CPU (`npm run test:light` và 10 bài `test-*.mjs`) và lượt chơi đầy đủ 12 mốc trên Vulkan gốc (`SANCTUARY_GPU=vulkan node scripts/flow-hub.mjs`, bản dựng `1a98e5f62e09`) cùng kiểm tra trực tiếp cả 10 kiểu thời tiết (kể cả `Coastal snow`) hoàn tất không lỗi, không phát sinh lỗi WebGL2 (`gl=0`), số lệnh vẽ 98–353 (< 400).
3. [Nguồn và phiên bản](TIDELIGHTS_SOURCES.json) ghi rõ thư viện MIT, mẫu VRM CC0, và các kho chỉ dùng đối chiếu kỹ thuật (`Afterlight`, `SilverPalace-Resources`). Không đưa ảnh mẫu, video hoặc tài nguyên trích xuất game thương mại vào kho.

## Việc tiếp theo

- Thử điện thoại thật và đo thời gian khung hình duy trì trên cấu hình thấp.
- Kiểm tra thêm chuyển động riêng lẻ cho các clip kỹ năng/ngồi/nhảy nếu gắn thêm clip `.glb` ngoài, và duyệt thẩm mỹ cuối trước khi gộp `review/afterlight-vrm-polish` lên `main`. Đèo ánh trăng ở `pass.html` vẫn tách khỏi sảnh.
