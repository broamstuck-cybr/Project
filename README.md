# Project · Coastal Sanctuary

**[Chơi trên trình duyệt ↗](https://broamstuck-cybr.github.io/Project/play/)**　·　[Nhật ký phát triển](docs/SANCTUARY_LOG.md)　·　[Ảnh kiểm tra](qa/)　·　[Chỉ đạo hình ảnh](docs/ART_DIRECTION_SPEC.md)

[![Vọng Hải Đài và mặt biển ở Coastal Sanctuary, ghi từ WebGL2](qa/platform_cliffs_and_water.png)](https://broamstuck-cybr.github.io/Project/play/)

Từ quảng trường hồ gương, theo đèn lồng đến lò rèn, leo lên đài thiên văn hoặc ngồi dưới giàn gỗ nhìn ra biển. Nhấn **J** để tới Cổng Khe Nứt, sau đó **F** để vào nhiệm vụ 70005 cùng Roxie và Gus.

[Phố đèn lồng và vũng phản chiếu](qa/realistic_street_puddles.png)　·　[Toàn cảnh thánh địa](qa/s1_01_master_overview.png)

**Bản đang phát triển trên main.** Dùng máy tính có WebGL2 và tăng tốc phần cứng. Nhấn F1 để chọn chất lượng hoặc chuyển sang Tiếng Việt. Bản cập nhật này nâng vách đá, mặt nước, bầu trời, ánh sáng dội và hệ thống thay mô hình. Tạo hình Roxie và Gus hiện vẫn là bộ dự phòng; bản mới không duyệt hoặc thay chân dung nhân vật. Cảnh chiến đấu vẫn là nguyên mẫu trong quảng trường.

[Đo WebGL2 trên GPU thật](qa/hub-route.json) ở High 1280 × 720: 14/14 chặng đạt 45 FPS; đoạn mở đầu 52,29 FPS, đi bộ 52,99 FPS. Đây là kết quả trên máy và lộ trình vừa thử, không phải mức tối thiểu trên mọi thiết bị. Xem [quy trình thay mô hình](public/models/README.md), [đối chiếu hình ảnh](docs/PLATFORM_REVIEW.md) và [tiến độ](PROGRESS.md).

[Kiểm tra nhiệm vụ 70005](qa/hub-flow.json): rút lui, thua, hoàn thành bốn đợt có 2204 và tải lại phần thưởng.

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
npm run craft:hub
```

Use `SANCTUARY_GPU=vulkan` on compatible Linux hosts to require native Vulkan via ANGLE. `npm run gate:hub` builds once, checks 16 in-engine views, samples a real-time route through 14 windows, verifies the 48 clock values and bounce light, and plays through the mission using browser input. `npm run flow:hub` runs just the interactive checks against a new browser profile. The full audit requires the private reference set for offline image comparisons. New comparisons stay in the ignored local cache. Launching the game does not. `npm run bake:hub` rebuilds preview lighting with a C++20 toolchain. After the gate and capture checks, `npm run record:hub` records a same-build WebGL2 opening. No trailer or portrait replacement is part of this environment release. The tracked models, data and baked lighting work from a clean checkout. Keep private source plates, the APK and credentials out of commits.
