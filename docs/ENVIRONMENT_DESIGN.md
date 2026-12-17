# Project · Dữ liệu thế giới

## Những gì đã kiểm tra

Khảo sát [SilverPalace-Resources tại 99df42f](https://github.com/SilverPalaceGame/SilverPalace-Resources/tree/99df42f691a1b0bb9256cfe50b06fe6fc32dab49) cho thấy 18.982 tệp. Đây là kho bảng và thông tin tổ chức cảnh. Không thấy giấy phép sử dụng lại ở thư mục gốc. Bản này chỉ lưu số liệu thống kê, liên kết và thiết kế riêng cho Project. Không đóng gói dữ liệu trò chơi, hình, ID, bản đồ hay tệp nhị phân của Silver Palace.

| Phần đã xem | Dữ liệu quan sát được | Cách áp dụng trong Project |
| --- | --- | --- |
| [Phân vùng](https://github.com/SilverPalaceGame/SilverPalace-Resources/tree/99df42f691a1b0bb9256cfe50b06fe6fc32dab49/SceneManagement) | 1.015 tệp tĩnh và 1.330 tệp động, trong đó có 546 và 704 bảng phân vùng. Các ô có phạm vi tải và trạng thái cư trú. | Tách lớp hiệu ứng khỏi nền tĩnh và va chạm. Mỗi vùng lấy tọa độ từ bản thiết kế hub. Bán kính khi rời vùng lớn hơn khi vào 5 m. |
| [Dữ liệu tầm nhìn](https://github.com/SilverPalaceGame/SilverPalace-Resources/tree/99df42f691a1b0bb9256cfe50b06fe6fc32dab49/SceneManagement/Visibility) | 254 cặp PNG và BIN. Bảng c_worldpvsobj có vị trí, loại hệ thống và định danh đối tượng. | Hiện chỉ dùng khoảng cách và biên vùng cho hiệu ứng. Khi mở rộng, có thể bake tập các vùng nhìn thấy từ từng ô trên chính hình học Project. Không dùng dữ liệu tầm nhìn của bản đồ khác. |
| [Bảng client](https://github.com/SilverPalaceGame/SilverPalace-Resources/tree/99df42f691a1b0bb9256cfe50b06fe6fc32dab49/TableData/ReadableData/Client) | c_gameweather liên kết thời kỳ và thời tiết. c_gameweatherconfig tách khóa văn bản. c_worldregionsublevels lưu biến đổi tương đối. | Đồng hồ 24 giờ và mật độ mây, sương, độ ướt, độ sáng mặt trời có thể thay đổi độc lập. Chuỗi tiếng Việt thuộc giao diện. |
| [Cấu trúc bảng](https://github.com/SilverPalaceGame/SilverPalace-Resources/tree/99df42f691a1b0bb9256cfe50b06fe6fc32dab49/TableData/Decoded) | 309 cặp lược đồ proto và JSON. Cấu hình cảnh có khóa, trình tự và thời gian chuyển cảnh. | Dùng JSON có phiên bản và bài kiểm tra quan hệ giữa vùng, đồng hồ, địa điểm và tùy chọn đồ họa. |

## Quy ước của Project

[Thiết kế môi trường](../src/data/sanctuary_environment.json) dùng mét, trục Y hướng lên và bắc là −Z. Mỗi ô tham chiếu một khóa ổn định trong [hub_layout.json](../src/data/hub_layout.json). Ô plaza thường trú. Các lớp bụi sáng, cánh hoa, bụi nước và tàn lửa chạy theo thời gian tuyệt đối với hạt giống riêng nên không làm đổi thứ tự sinh cây hay thứ tự đóng gói UV. Tắt lớp trang trí không ảnh hưởng đường đi, tương tác hoặc tiến độ.

Khi thêm khu vực, khai báo mốc gốc và va chạm trước, rồi gắn lớp hiệu ứng, kiểm tra biên và bake lại nếu hình học tĩnh thay đổi. Không ghi chỉ số chiến đấu vào bảng môi trường. [roster.json](../src/data/roster.json) và [stages.json](../src/data/stages.json) tiếp tục cung cấp dữ liệu cho nhân vật và nhiệm vụ.

Chạy `node scripts/test-environment.mjs` để kiểm tra khóa vùng và độ liên tục của đồng hồ. Bộ kiểm tra không cần kết nối mạng.
