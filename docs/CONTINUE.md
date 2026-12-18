# Coastal Sanctuary · Bàn giao 18/12/2026

Đọc [bản Hải trình](TIDELIGHTS.md) trước khi sửa. Nhánh review mới [review/afterlight-vrm-polish](https://github.com/broamstuck-cybr/Project/tree/review/afterlight-vrm-polish) nối tiếp từ nền [codex/tidelights](https://github.com/broamstuck-cybr/Project/tree/codex/tidelights) (`b36f61e`, trên nền `c86706f`), giữ nguyên `main` (`d64a82b`), Pages (`e92ba05`), `dot/coastal-geological-release` (`c86706f`) và `codex/tidelights` (`b36f61e`). Bản dựng `0bc244a4a5c4`. Phiên thực chạy: Antigravity (Gemini 4 Neon High).

## Đã bổ sung trên nhánh review

1. **Ánh sáng & đá ướt kiểu Afterlight (không tăng sáng toàn cảnh):** [So sánh trước/sau lối café](../qa/tidelights/afterlight-ab.jpg) giữ nguyên 5 tệp ánh sáng `public/lighting/hub/*` (96 mẫu, 5 lần dội), cùng góc máy, giờ 18:30 sau mưa và phơi sáng 1,0. Nâng lớp đá ẩm bằng lọc phản chiếu kéo dài theo góc nhìn (5 mẫu bất đẳng hướng), cắt sạch phản chiếu tại khe vữa matte, tăng độ tách vùng râm lạnh và thêm 1 đèn mái quán ấm cục bộ (`lampPower` điều khiển theo giờ).
2. **Nhân vật VRM có xương thật & trang bị đồng hành:** Tích hợp 4 mẫu VRM CC0 (`Kai`, `Lyra`, `Sena`, `Iris` từ `madjin/vrm-samples`), khung chọn bạn đồng hành và 6 bảo vật rèn/trang bị (`src/hub/equipment.ts`, `src/hub/company.ts`). Áp dụng kỹ thuật shader MIT (`Gaolingx/GenshinCelShaderURP`, `kaze-mio/UnityGenshinToonShader`): chuyển sắc ấm ở biên sáng tối da mặt, vệt phản sáng vòng tóc, điểm sáng giác mạc, độ bóng nhẹ mép vải theo hướng sáng, tiếp đất bàn chân và gập cổ chân khi chạy. [Ảnh kiểm tra 3 điều kiện sáng & cận mặt](../qa/tidelights/vrm-character-qa.jpg).
3. **Sửa chốt neo cổng Thủy Triều:** Giữ gốc nhóm `Rings` của `src/hub/tide-gate.ts` đúng tại socket chuẩn, dao động cục bộ trên mesh con để khớp toàn bộ kiểm tra landmark.

## Chơi và kiểm

1. Node 26, `npm ci` nếu chưa cài thư viện, rồi `npm run play:hub`. Mở [trò chơi](http://127.0.0.1:4173/hub.html?lang=vi). **J → Đến cổng → F → Vào trận**. Sau khi thắng nhấn F ở cổng để đánh tiếp; nhấn **B** mở túi đồ bảo vật; nhấn **C** chọn nhân vật và bạn đồng hành.
2. Toàn bộ 15 bộ kiểm CPU (`npm run test:light` và 10 bài `test-*.mjs`) và lượt chơi đầy đủ trên Vulkan gốc (`SANCTUARY_GPU=vulkan node scripts/flow-hub.mjs`, bản dựng `0bc244a4a5c4`) hoàn tất không lỗi, không phát sinh lỗi WebGL2 (`gl=0`), số lệnh vẽ 141–378 (< 400).
3. [Nguồn và phiên bản](TIDELIGHTS_SOURCES.json) ghi rõ thư viện MIT, mẫu VRM CC0, và các kho chỉ dùng đối chiếu kỹ thuật (`Afterlight`, `SilverPalace-Resources`). Không đưa ảnh mẫu, video hoặc tài nguyên trích xuất game thương mại vào kho.

## Việc tiếp theo

- Thử điện thoại thật và đo thời gian khung hình duy trì trên cấu hình thấp.
- Kiểm tra thêm chuyển động riêng lẻ cho các clip kỹ năng/ngồi/nhảy nếu gắn thêm clip `.glb` ngoài, và duyệt thẩm mỹ cuối trước khi gộp `review/afterlight-vrm-polish` lên `main`. Đèo ánh trăng ở `pass.html` vẫn tách khỏi sảnh.
