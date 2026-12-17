# Project · Coastal Sanctuary

**[Chơi trên trình duyệt ↗](https://broamstuck-cybr.github.io/Project/play/)**　·　[Nhật ký phát triển](docs/SANCTUARY_LOG.md)　·　[Ảnh kiểm tra](qa/)　·　[Chỉ đạo hình ảnh](docs/ART_DIRECTION_SPEC.md)

[![Gus và Roxie trước cổng Khe Nứt trong cảnh 3D lúc chạng vạng](media/sanctuary-hub/Twilight.jpg)](https://broamstuck-cybr.github.io/Project/play/)

Từ quảng trường hồ gương, theo đèn lồng đến lò rèn, leo lên đài thiên văn hoặc ngồi dưới giàn gỗ nhìn ra biển. Nhấn **J** để tới Cổng Khe Nứt, sau đó **F** để vào nhiệm vụ 70005 cùng Roxie và Gus.

[Phố đèn lồng](media/sanctuary-hub/Lanterns.jpg)　·　[Nhìn từ bờ biển](media/sanctuary-hub/Crossing.jpg)　·　[Nhân vật](qa/final_roxie.png)　·　[Toàn cảnh](qa/s1_01_master_overview.png)

**Bản đang phát triển trên main.** Dùng máy tính có WebGL2 và tăng tốc phần cứng. Nhấn F1 để chọn chất lượng hoặc chuyển sang Tiếng Việt. Hình dáng nhân vật, chuyển động và chiến đấu còn ở mức thử nghiệm. [Đo WebGL2 trên GPU thật](qa/hub-route.json) ở High 1280 × 720: 59,73 FPS trong đoạn mở đầu, 57,22 FPS khi đi bộ. Kết quả này áp dụng cho máy và lộ trình đã thử, không phải mức tối thiểu trên mọi thiết bị.

[Kiểm tra 4 đợt của nhiệm vụ 70005](qa/hub-flow.json) gồm rút lui, thua, đánh bại mục tiêu 2204 và tải lại phần thưởng. Đây là trận thử ngay trong quảng trường, chưa phải bản đồ riêng hay tạo hình trùm cuối.

## Play locally

Use Node 26, npm and a hardware-accelerated WebGL2 browser.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open [Coastal Sanctuary](http://127.0.0.1:5173/hub.html). The default route also opens the hub. The [earlier Moonlit Pass scene](docs/MOONLIT_PASS.md) remains available at `/pass.html`.

| Input | Action |
| --- | --- |
| Drag / scroll | Orbit / zoom |
| WASD · Shift · Space | Move · sprint · jump |
| 1 · 2 · Tab | Roxie · Gus · keyboard focus |
| F · M | Interact · fast travel |
| C · Esc | Live character viewer · system menu |
| J · B | Campaign (travel to the Rift, then interact) · inventory |
| Left click or K · Q / X / E / R | Attack · four skills |
| P · T · G · F1 | Photo · time · indirect light · settings |

## Reproduce the checks

```sh
npm run build
node scripts/test-sanctuary.mjs
npx playwright install chromium
npm run gate:hub
```

Use `SANCTUARY_GPU=vulkan` on compatible Linux hosts to require native Vulkan via ANGLE. `npm run gate:hub` builds once, checks 16 in-engine views, samples a real-time route through 14 windows, and plays through the mission using browser input. `npm run flow:hub` runs just the interactive checks against a new browser profile. The full audit requires the private reference set for offline image comparisons. New comparisons stay in the ignored local cache. Launching the game does not. `npm run bake:hub` rebuilds preview lighting with a C++20 toolchain. `npm run record:hub` samples the intro in WebGL2 and encodes it with FFmpeg. The tracked models, data and baked lighting work from a clean checkout. Keep private source plates, the APK and credentials out of commits.
