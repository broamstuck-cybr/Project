# Coastal Sanctuary · Hải trình

Game hành động 3D chạy trên trình duyệt. Nhánh `codex/tidelights` có bảy điểm khám phá quanh hồ và ba ải liên tiếp. [Hình ảnh và cách chơi](docs/TIDELIGHTS.md) · [Clip từ game](qa/tidelights/voyage.mp4) · [Bàn giao](docs/CONTINUE.md).

![Từ quán nhìn về cổng sau mưa](qa/tidelights/avenue.jpg)

## Features

- Dạo quanh hồ, xem giờ và thời tiết, chụp ảnh, nâng cấp vũ khí ở lò rèn.
- Chọn kiếm hoặc cung, vượt qua Hồ Gương, Bến Đèn và Thiên Nghi. Mỗi sân có trùm riêng.
- Chơi bằng bàn phím hoặc cảm ứng, chọn tiếng Việt hoặc tiếng Anh, lưu tiến độ trên trình duyệt.

## Prerequisites

Node.js 26, npm và trình duyệt hỗ trợ WebGL2.

## Installation

```sh
git clone --branch codex/tidelights --single-branch --depth 1 https://github.com/broamstuck-cybr/Project.git
cd Project
npm ci
```

## Usage

```sh
npm run play:hub
```

[Mở bản vừa chạy](http://127.0.0.1:4173/hub.html?lang=vi). Chọn **Vào thánh địa → J → Đến cổng → F → Vào trận**. Khi trở lại cổng, nhấn **F** để chọn ải tiếp theo. [Trang công khai](https://broamstuck-cybr.github.io/Project/play/?v=06b3a857bca0) vẫn ở phiên bản trước.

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

## Configuration

Không cần tài khoản hoặc khóa dịch vụ. Nhấn F1 để chỉnh đồ họa và ngôn ngữ. Lần mở đầu, `?lang=vi` chọn tiếng Việt nếu chưa có cài đặt ngôn ngữ.

| Biến kiểm tra | Giá trị mẫu | Công dụng |
| --- | --- | --- |
| SANCTUARY_GPU | vulkan | Chọn Vulkan trên Linux. Dùng software để kiểm ảnh khi thiếu GPU |
| SANCTUARY_QA_DIR | .cache/voyage | Thư mục ảnh và ghi nhận lượt chơi |
| SANCTUARY_REFERENCE_ROOT | refs | Thư mục ảnh riêng cho các bài so sánh ngoại tuyến cũ |

## Contributing

Xem [bàn giao](docs/CONTINUE.md) và [cách kiểm tra](docs/TIDELIGHTS.md). Giữ nguyên dữ liệu sáng khi so vật liệu. Chạy `npm run test:light` và `npm run build:hub`. Sau khi có Chromium cho Playwright, chạy `node scripts/voyage.mjs` để kiểm cả ba ải từ hồ sơ trống.

## License

Xem [nguồn và phạm vi sử dụng](docs/TIDELIGHTS_SOURCES.json), [ghi công ánh sáng](docs/COASTAL_LIGHT.md) và [thông báo MIT](src/hub/optics/coastal-light.glsl). Từng thành phần giữ điều khoản riêng.

## Dọn dung lượng trong Project

Chạy `node scripts/clean-project.mjs` để xem dung lượng có thể thu hồi trên ổ chứa kho. Sau khi dừng Vite, bake và kiểm thử, chạy `node scripts/clean-project.mjs --apply` để dọn các bản dựng nhận diện được và bản sao trùng khớp trong thư mục tạm. Chạy `node scripts/test-clean-project.mjs` để kiểm tra bằng một kho mẫu. Lệnh không xóa mã đang theo dõi, mô hình gốc, thư viện đã cài, tài nguyên riêng hoặc tệp ở thư mục khác. Dùng `npm run build:hub` khi cần tạo lại gói thử.
