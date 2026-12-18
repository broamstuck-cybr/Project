# Coastal Sanctuary · Hải trình

Game hành động 3D chạy trực tiếp trên trình duyệt (WebGL2). Nhánh `main` có Nhà kính Vườn cổ, bảy điểm khám phá quanh hồ, bốn nhân vật VRM (`Mira`, `Ren`, `Yuna`, `Orla`) và ba ải chiến dịch liên tiếp.

<p>
  <a href="https://broamstuck-cybr.github.io/Project/play/"><img src="docs/badges/play.svg" alt="Chơi game ngay" height="38" /></a>
  &nbsp;
  <a href="docs/TIDELIGHTS.md"><img src="docs/badges/gallery.svg" alt="Ảnh và cách chơi" height="36" /></a>
  &nbsp;
  <a href="qa/tidelights/voyage.mp4"><img src="docs/badges/clip.svg" alt="Clip từ game" height="36" /></a>
  &nbsp;
  <a href="docs/CONTINUE.md"><img src="docs/badges/handoff.svg" alt="Bàn giao" height="36" /></a>
</p>

![Quán cà phê ven hồ sau mưa với ánh đèn lồng trên đá ướt](qa/tidelights/cafe.jpg)

## Features

- Dạo quanh hồ, Nhà kính Vườn cổ và quán cà phê ven bờ; xem giờ, 10 kiểu thời tiết, chụp ảnh, nâng cấp vũ khí ở lò rèn.
- Chọn kiếm hoặc cung, vượt qua Hồ Gương, Bến Đèn và Thiên Nghi. Mỗi sân có trùm riêng.
- Chơi bằng bàn phím hoặc cảm ứng, chọn tiếng Việt hoặc tiếng Anh, lưu tiến độ trên trình duyệt.

## Prerequisites

Node.js 26, npm và trình duyệt hỗ trợ WebGL2.

## Installation

```sh
git clone --branch main --single-branch --depth 1 https://github.com/broamstuck-cybr/Project.git
cd Project
npm ci
```

## Usage

```sh
npm run play:hub
```

<p>
  <a href="https://broamstuck-cybr.github.io/Project/play/"><img src="docs/badges/play.svg" alt="Chơi game ngay" height="36" /></a>
  &nbsp;
  <a href="http://127.0.0.1:4173/hub.html?lang=vi"><img src="docs/badges/local.svg" alt="Mở bản trên máy" height="36" /></a>
</p>

Vào thánh địa, nhấn **J → Đến cổng → F → Vào trận**. Khi trở lại cổng, nhấn **F** để chọn ải tiếp theo.

| Input | Action |
| --- | --- |
| Drag / scroll | Orbit / zoom |
| WASD · Shift · Space | Move · sprint · jump |
| 1 · 2 · Tab | Mira · Ren · keyboard focus |
| F · M | Interact · fast travel |
| C · Esc | Live character viewer · system menu |
| J · B | Campaign (travel to the Rift, then interact) · inventory |
| Left click or K · Q / X / E / R | Attack · four skills |
| P · T · G · F1 | Photo · time · indirect light · settings |

## Configuration

Không cần tài khoản hoặc khóa dịch vụ. Nhấn `F1` để chỉnh đồ họa và ngôn ngữ. Lần mở đầu, `?lang=vi` chọn tiếng Việt nếu chưa có cài đặt ngôn ngữ.

| Biến kiểm tra | Giá trị mẫu | Công dụng |
| --- | --- | --- |
| SANCTUARY_GPU | vulkan | Chọn Vulkan trên Linux. Dùng software để kiểm ảnh khi thiếu GPU |
| SANCTUARY_QA_DIR | .cache/voyage | Thư mục ảnh và ghi nhận lượt chơi |
| SANCTUARY_REFERENCE_ROOT | refs | Thư mục ảnh riêng cho các bài so sánh ngoại tuyến cũ |

## Contributing

Xem tài liệu bàn giao tại `docs/CONTINUE.md` và hướng dẫn kiểm chứng tại `docs/TIDELIGHTS.md`. Giữ nguyên dữ liệu sáng khi so vật liệu. Chạy `npm run test:light`, `npm run build:hub` và `node scripts/flow-hub.mjs`.

## License

Xem nguồn và phạm vi sử dụng tại `docs/TIDELIGHTS_SOURCES.json`, ghi công ánh sáng tại `docs/COASTAL_LIGHT.md` và thông báo MIT tại `src/hub/optics/coastal-light.glsl`. Từng thành phần giữ điều khoản riêng.

## Dọn dung lượng trong Project

Chạy `node scripts/clean-project.mjs` để xem dung lượng có thể thu hồi trên ổ chứa kho. Sau khi dừng Vite, bake và kiểm thử, chạy `node scripts/clean-project.mjs --apply` để dọn các bản dựng nhận diện được và bản sao trùng khớp trong thư mục tạm. Chạy `node scripts/test-clean-project.mjs` để kiểm tra bằng một kho mẫu. Lệnh không xóa mã đang theo dõi, mô hình gốc, thư viện đã cài, tài nguyên riêng hoặc tệp ở thư mục khác. Dùng `npm run build:hub` khi cần tạo lại gói thử.
