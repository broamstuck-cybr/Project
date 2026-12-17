# Project · Coastal Sanctuary

**[Chơi trên trình duyệt ↗](https://broamstuck-cybr.github.io/Project/play/)**　·　[Nhật ký phát triển](docs/SANCTUARY_LOG.md)　·　[Ảnh kiểm tra](qa/)　·　[Chỉ đạo hình ảnh](docs/ART_DIRECTION_SPEC.md)

[![Gus và Roxie trước cổng Khe Nứt trong cảnh 3D lúc chạng vạng](media/sanctuary-hub/Twilight.jpg)](https://broamstuck-cybr.github.io/Project/play/)

Từ quảng trường hồ gương, theo đèn lồng đến lò rèn, leo lên đài thiên văn hoặc ngồi dưới giàn gỗ nhìn ra biển. Băng qua cổng Khe Nứt để thử nhiệm vụ 70005 cùng Roxie và Gus.

[Phố đèn lồng](media/sanctuary-hub/Lanterns.jpg)　·　[Nhìn từ bờ biển](media/sanctuary-hub/Crossing.jpg)　·　[Nhân vật](qa/final_roxie.png)　·　[Toàn cảnh](qa/s1_01_master_overview.png)

**Bản đang phát triển trên main.** Dùng máy tính có WebGL2 và tăng tốc phần cứng. Nhấn F1 để chọn chất lượng hoặc chuyển sang Tiếng Việt. Hình dáng nhân vật, chuyển động và chiến đấu còn ở mức thử nghiệm. [Máy kiểm tra dùng SwiftShader](qa/hub-audit.json) chưa đạt 45 FPS.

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
| 1 · 2 · Tab | Roxie · Gus · swap |
| F · M | Interact · fast travel |
| C · Esc | Live character viewer · system menu |
| J · B | Campaign · inventory |
| Left click · Q / X / E / R | Attack · four skills |
| P · T · G · F1 | Photo · time · indirect light · settings |

## Reproduce the checks

```sh
npm run build
node scripts/test-sanctuary.mjs
npx playwright install chromium
node scripts/anti-cheat-audit.mjs
```

The full audit requires the private reference set for offline image comparisons. Launching the game does not. `npm run bake:hub` rebuilds preview lighting with a C++20 toolchain. `npm run record:hub` samples the intro in WebGL2 and encodes it with FFmpeg. The tracked models, data and baked lighting work from a clean checkout. Keep private source plates, the APK and credentials out of commits.
