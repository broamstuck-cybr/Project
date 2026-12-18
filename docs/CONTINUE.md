# Coastal Sanctuary · Bàn giao 18/12/2026 (`main` & `codex/saltlight`)

Đọc [bản Hải trình](TIDELIGHTS.md) trước khi sửa. Bản hoàn thiện mới nhất đã được kiểm định và cập nhật trực tiếp lên nhánh `main` và `codex/saltlight` (giữ nguyên các nhánh lịch sử `gh-pages` `e92ba05`, `dot/coastal-geological-release` `c86706f`, `codex/tidelights` `b36f61e` và `review/afterlight-vrm-polish` `6b26e32`).
Phiên thực chạy: Codex (`gpt-6.3-astra` qua Arena) kết hợp Antigravity hoàn thiện bản dựng, kiểm định và phát hành.

## Đã hoàn thiện và đẩy lên `main`

1. **Nhà kính Vườn cổ, khung sắt rèn & ánh sáng bake 128 mẫu (`src/hub/winter-garden.ts`, `ironwork.ts`, `heron.ts`, `sprays.ts`, `public/lighting/hub/`):** Dựng kiến trúc vòm sắt rèn, nhà kính Vườn cổ, đàn cò ven hồ và tán lá đúc bóng tự nhiên; giữ tính toán ánh sáng dội 128 mẫu / 5 lần nảy (89 đèn, 11.253 điểm dò, 74.865 texel mặt sân). Tách riêng bản đồ chi tiết kim loại hợp kim (`detail_alloy.webp`) và muối biển (`detail_salt.webp`). [Nhà kính Vườn cổ & tia nắng xuyên vòm sắt](../qa/tidelights/winter-garden.jpg).
2. **Ánh sáng hắt kiểu Afterlight, tia nắng & vật liệu mòn (`src/hub/transport.ts`, `air-pass.ts`, `finishes.ts`, `roofs.ts`):** Giữ nguyên độ tương phản ngày/đêm tổng thể, nâng ánh sáng hắt ấm cục bộ cho trần xà gỗ và kệ quầy bên trong quán cà phê mà không tăng phơi sáng toàn cảnh; tinh chỉnh tia nắng xuyên vòm có kiểm tra shadow-map, ánh kim loại mòn theo độ cong cạnh (`bronze`), và làm sắc đường cắt phản chiếu của đèn lồng/khung cửa tại mạch vữa đá ướt (`tiles`). [Nội thất quán cà phê & quầy đá](../qa/tidelights/cafe-interior.jpg) · [Góc ngoài quán sau mưa](../qa/tidelights/cafe.jpg) · [Ban đêm ở sảnh quán](../qa/tidelights/night.jpg).
3. **Đội hình VRM mới (`Mira`, `Orla`, `Ren`, `Yuna`) & chất liệu HD + chuyển động mượt (`src/hub/kit/*.vrm`, `src/character/heroLoader.ts`, `heroMotion.ts`, `regalia.ts`, `relic.ts`, `src/hub/cast.ts`, `archer-frost.ts`):** Tích hợp bộ 4 mẫu VRM mới cùng trang phục thêu chỉ kim loại và vũ khí (`Bow`/`Sword`/ống tên/dây cung tương tác thật). Bổ sung shader da người tán xạ ấm đa lớp (chống bệt nhựa và không sọc bóng đổ ở góc xiên), tròng mắt 2 điểm bắt sáng, sợi tóc 2 tầng phản chiếu dị hướng, vân vải/da vi mô, chớp mắt ngẫu nhiên tự nhiên, chuyển tiếp mượt Hermite khớp 0.2s, nhịp thở vai/ngực, đồng bộ bước chân-gót chạm đất và độ trễ quán tính vũ khí. Nâng cấp độ phân giải shadow-map sảnh thử nhân vật (`src/hub/studio.ts`). [Cận cảnh Mira](../qa/tidelights/hero-mira-hd.jpg) · [Cận cảnh Ren](../qa/tidelights/hero-ren-hd.jpg) · [Sảnh chính & giao diện thực tế](../qa/tidelights/hub-live-ui.jpg) · [Hồ Gương & Sao chổi](../qa/tidelights/basin.jpg).

## Chơi và kiểm

1. Node 26, `npm ci` nếu chưa cài thư viện, rồi `npm run play:hub` để mở bản tiếng Việt tại cổng cục bộ. **J → Đến cổng → F → Vào trận** (`WASD` di chuyển, `K` đánh, `Q X E R` chiêu, `Space` né, `1`/`2` đổi vũ khí; `B` túi bảo vật, `C` đổi nhân vật/đồng hành, `T` bảng thời gian & 10 kiểu thời tiết).
2. Toàn bộ 15 bộ kiểm CPU (`npm run test:light` và 10 bài `test-*.mjs`), dựng bản sản phẩm (`npm run build:hub`), và lượt chơi đầy đủ 12 mốc trên Vulkan gốc (`SANCTUARY_GPU=vulkan node scripts/flow-hub.mjs`) chạy trọn vẹn không lỗi phát sinh (`errors=[]`, `gl=0`, `87–363` lệnh vẽ < 400). Đã dọn bộ nhớ đệm tạm `.cache/` nặng sau khi kiểm định.

## Việc tiếp theo

- Đo FPS ổn định trên thiết bị di động thật và cấu hình thấp ở ngoài trời / quán cà phê.
- Kiểm tra thêm biểu cảm và các clip kỹ năng riêng lẻ khi mở rộng thêm ải chiến dịch mới (đèo ánh trăng ở `pass.html` vẫn giữ tách biệt khỏi sảnh).
