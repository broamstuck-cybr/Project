# Project · Coastal Sanctuary

**[Chơi trên trình duyệt ↗](https://broamstuck-cybr.github.io/Project/play/)**　·　[Nhật ký phát triển](docs/SANCTUARY_LOG.md)　·　[Ảnh kiểm tra](qa/)　·　[Chỉ đạo hình ảnh](docs/ART_DIRECTION_SPEC.md)

[![Hồ gương và hai thác nước lúc 16 giờ 30, ghi từ WebGL2](qa/environment/sun.jpg)](https://broamstuck-cybr.github.io/Project/play/)

Từ quảng trường hồ gương, theo đèn lồng đến lò rèn, leo lên đài thiên văn hoặc ngồi dưới giàn gỗ nhìn ra biển. Nhấn **J** để tới Cổng Khe Nứt, sau đó **F** để vào nhiệm vụ 70005 cùng Roxie và Gus.

[So sánh trước và sau](qa/environment/compare.jpg)　·　[Ánh sáng dội](qa/environment/bounce.jpg)　·　[Ba kiểu thời tiết](qa/environment/weather.jpg)　·　[Cận thác](qa/environment/cascade.jpg)　·　[Bờ đảo](qa/environment/coast.jpg)

**Thử ánh sáng mới** bằng cách đi từ hồ gương vào khu chợ lúc chạng vạng. Nhấn **G** để thấy màu đèn hắt dưới mái và lên nền. Nhấn **T** để so ánh nắng cuối chiều với chạng vạng. Trong **F1 → Đồ họa → Thời tiết**, chọn Trời quang, Sau mưa hoặc Sương biển. Xem thêm [cách dựng cảnh và tính ánh sáng](docs/ENVIRONMENT_DESIGN.md).

[Báo cáo hình ảnh hiện tại](qa/environment/environment.json) ghi bằng WebGL2 trên Chromium với kết xuất phần mềm. [Phép đo trên GPU thật](qa/hub-route.json) và [kiểm tra nhiệm vụ](qa/hub-flow.json) thuộc phiên bản trước. Chưa đo lại FPS trên phần cứng cho bản này. Mô hình nhân vật vẫn giữ nguyên. Cảnh chiến đấu vẫn là nguyên mẫu trong quảng trường.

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
npm run verify:environment
node scripts/environment-sheets.mjs
npm run gate:hub
npm run craft:hub
```

For lighting and material review, `npm run verify:environment` records controlled WebGL2 frames and compares the effects of light, time, weather and moving water. Use `SANCTUARY_GPU=software` for image checks without a physical GPU. Use `SANCTUARY_GPU=vulkan` on compatible Linux hosts to require native Vulkan via ANGLE. `npm run gate:hub` builds once, checks 16 in-engine views, samples a real-time route through 14 windows, verifies the 48 clock values and bounce light, and plays through the mission using browser input. `npm run flow:hub` runs just the interactive checks against a new browser profile. The full audit requires the private reference set for offline image comparisons. New comparisons stay in the ignored local cache. Launching the game does not. `npm run bake:hub` rebuilds preview lighting with a C++20 toolchain. After the gate and capture checks, `npm run record:hub` records a same-build WebGL2 opening. No trailer or portrait replacement is part of this environment release. The tracked models, data and baked lighting work from a clean checkout. Keep private source plates, the APK and credentials out of commits.
