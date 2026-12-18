# Coastal Sanctuary · Bàn giao 18/12/2026

Đọc [bản Hải trình](TIDELIGHTS.md) trước khi sửa. Nhánh review mới [review/afterlight-vrm-polish](https://github.com/broamstuck-cybr/Project/tree/review/afterlight-vrm-polish) nối tiếp từ nền [codex/tidelights](https://github.com/broamstuck-cybr/Project/tree/codex/tidelights) (`b36f61e`, trên nền `c86706f`), giữ nguyên `main` (`d64a82b`), Pages (`e92ba05`), `dot/coastal-geological-release` (`c86706f`) và `codex/tidelights` (`b36f61e`). Bản dựng `98106d03fa2c2098665f39a237b381c73d365c1dbdfb2acdc32151240deb9fd6`. Phiên thực chạy: Antigravity (Gemini 4 Neon High).

## Đã bổ sung trên nhánh review

1. **Bộ hoạt ảnh xương thật CC0 & khóa tay cầm vũ khí (`public/models/animations/*.glb`, `src/character/heroMotion.ts`, `src/hub/cast.ts`):** Tích hợp 10 clip hoạt ảnh xương humanoid CC0 (`Idle`, `Walk`, `Run`, `Jump`, `Sit`, `WeaponInspect`, `Skill1`–`Skill4`) trích từ *Quaternius Universal Animation Library*, ánh xạ đầy đủ khớp `Rigify/DEF` lên cả 4 mẫu VRM (`Kai`, `Lyra`, `Sena`, `Iris`) với `0` clip bị loại. Bỏ dao động giả trên cổ tay để cung/kiếm bám chắc lòng bàn tay, đồng thời giữ lớp giương cung nửa thân trên và tăng nhẹ FOV (+2.2°) khi chạy nước rút (`src/hub/game.ts`). [Ảnh 4 tư thế CC0: Idle, Chạy, Thủ kiếm & Giương cung](../qa/tidelights/vrm-cc0-motion-showcase.jpg).
2. **Bo mềm toàn bộ hình khối kiến trúc, cầu thang, hoa lá & tán cây (`src/hub/kit.ts`, `harbor-details.ts`, `artisan.ts`, `quarters.ts`, `foliage.ts`, `world.ts`):** Dùng `RoundedBoxGeometry` bo vát đồng bộ các thanh lan can, bậc cầu thang không chạm atlas, bồn hoa, quầy/đệm ghế và bọc cột tròn 16 cạnh cho toàn bộ dãy cột quán cà phê mà vẫn giữ nguyên 100% vị trí atlas ánh sáng 96 mẫu (`public/lighting/hub/`). Thay hoa/lá đa giác nhọn và đèn lồng góc cạnh bằng hoa hồng nhiều lớp cánh, lá cong tự nhiên, đèn lồng lụa `LatheGeometry` tròn mềm, thân cây chia khúc uốn cong và tán lá truyền pháp tuyến mặt cầu mượt không gãy cạnh. [Cận cảnh quán cà phê & hoa lá bo mềm](../qa/tidelights/cafe-soft-closeup.jpg) · [Sảnh, bậc thang & tán cây mềm](../qa/tidelights/plaza-trees-stairs-soft.jpg).
3. **10 kiểu thời tiết Afterlight + giao diện tối giản obsidian (`src/hub/weather.ts`, `shell.ts`, `shell.css`):** Giữ trọn bộ 10 chế độ thời tiết (gồm tuyết rơi tránh mái, hoa anh đào, trời sao) cùng giao diện nền `#11110f` nét đơn 1.5px, sửa dứt điểm lỗi chồng chữ thanh kỹ năng.
4. **Sửa chốt neo cổng Thủy Triều (`src/hub/tide-gate.ts`):** Giữ gốc nhóm `Rings` tại socket chuẩn để khớp toàn bộ kiểm tra landmark.

## Chơi và kiểm

1. Node 26, `npm ci` nếu chưa cài thư viện, rồi `npm run play:hub`. Mở [trò chơi](http://127.0.0.1:4173/hub.html?lang=vi). **J → Đến cổng → F → Vào trận**. Sau khi thắng nhấn F ở cổng để đánh tiếp; nhấn **B** mở túi đồ bảo vật; nhấn **C** chọn nhân vật và bạn đồng hành.
2. Toàn bộ 15 bộ kiểm CPU (`npm run test:light` và 10 bài `test-*.mjs`) và lượt chơi đầy đủ 12 mốc trên Vulkan gốc (`SANCTUARY_GPU=vulkan node scripts/flow-hub.mjs`, bản dựng `98106d03fa2c`) hoàn tất không lỗi, không phát sinh lỗi WebGL2 (`gl=0`), số lệnh vẽ 99–347 (< 400).
3. [Nguồn và phiên bản](TIDELIGHTS_SOURCES.json) ghi rõ thư viện MIT, mẫu VRM CC0, và các kho chỉ dùng đối chiếu kỹ thuật (`Afterlight`, `SilverPalace-Resources`). Không đưa ảnh mẫu, video hoặc tài nguyên trích xuất game thương mại vào kho.

## Việc tiếp theo

- Thử điện thoại thật và đo thời gian khung hình duy trì trên cấu hình thấp.
- Kiểm tra thêm chuyển động riêng lẻ cho các clip kỹ năng/ngồi/nhảy nếu gắn thêm clip `.glb` ngoài, và duyệt thẩm mỹ cuối trước khi gộp `review/afterlight-vrm-polish` lên `main`. Đèo ánh trăng ở `pass.html` vẫn tách khỏi sảnh.
