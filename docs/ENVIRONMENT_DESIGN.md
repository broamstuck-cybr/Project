# Project · Dữ liệu thế giới

## Những gì đã kiểm tra

Khảo sát [SilverPalace-Resources tại 99df42f](https://github.com/SilverPalaceGame/SilverPalace-Resources/tree/99df42f691a1b0bb9256cfe50b06fe6fc32dab49) cho thấy 18.982 tệp. Đây là kho bảng và thông tin tổ chức cảnh. Không thấy giấy phép sử dụng lại ở thư mục gốc. Bản này chỉ lưu số liệu thống kê, liên kết và thiết kế riêng cho Project. Không đóng gói dữ liệu trò chơi, hình, ID, bản đồ hay tệp nhị phân của Silver Palace.

| Phần đã xem | Dữ liệu quan sát được | Cách áp dụng trong Project |
| --- | --- | --- |
| [Phân vùng](https://github.com/SilverPalaceGame/SilverPalace-Resources/tree/99df42f691a1b0bb9256cfe50b06fe6fc32dab49/SceneManagement) | 1.015 tệp tĩnh và 1.330 tệp động, trong đó có 546 và 704 bảng phân vùng. Các ô có phạm vi tải và trạng thái cư trú. | Tách lớp hiệu ứng khỏi nền tĩnh và va chạm. Mỗi vùng lấy tọa độ từ bản thiết kế hub. Bán kính khi rời vùng lớn hơn khi vào 5 m. |
| [Dữ liệu tầm nhìn](https://github.com/SilverPalaceGame/SilverPalace-Resources/tree/99df42f691a1b0bb9256cfe50b06fe6fc32dab49/SceneManagement/Visibility) | 254 cặp PNG và BIN. Bảng c_worldpvsobj có vị trí, loại hệ thống và định danh đối tượng. | Dùng độ sâu WebGL2 và biên hình học của từng cụm chi tiết, giữ cả hình học có thể lọt vào mặt gương. Không dùng dữ liệu tầm nhìn của bản đồ khác. |
| [Bảng client](https://github.com/SilverPalaceGame/SilverPalace-Resources/tree/99df42f691a1b0bb9256cfe50b06fe6fc32dab49/TableData/ReadableData/Client) | c_gameweather liên kết thời kỳ và thời tiết. c_gameweatherconfig tách khóa văn bản. c_worldregionsublevels lưu biến đổi tương đối. | Đồng hồ 24 giờ và mật độ mây, sương, độ ướt, độ sáng mặt trời có thể thay đổi độc lập. Chuỗi tiếng Việt thuộc giao diện. |
| [Cấu trúc bảng](https://github.com/SilverPalaceGame/SilverPalace-Resources/tree/99df42f691a1b0bb9256cfe50b06fe6fc32dab49/TableData/Decoded) | 309 cặp lược đồ proto và JSON. Cấu hình cảnh có khóa, trình tự và thời gian chuyển cảnh. | Dùng JSON có phiên bản và bài kiểm tra quan hệ giữa vùng, đồng hồ, địa điểm và tùy chọn đồ họa. |

## Quy ước của Project

[Thiết kế môi trường](../src/data/sanctuary_environment.json) dùng mét, trục Y hướng lên và bắc là −Z. Mỗi ô tham chiếu một khóa ổn định trong [hub_layout.json](../src/data/hub_layout.json). Ô plaza thường trú. Các lớp bụi sáng, cánh hoa, bụi nước và tàn lửa chạy theo thời gian tuyệt đối với hạt giống riêng nên không làm đổi thứ tự sinh cây hay thứ tự đóng gói UV. Tắt lớp trang trí không ảnh hưởng đường đi, tương tác hoặc tiến độ.

Khi thêm khu vực, khai báo mốc gốc và va chạm trước, rồi gắn lớp hiệu ứng, kiểm tra biên và bake lại nếu hình học tĩnh thay đổi. Không ghi chỉ số chiến đấu vào bảng môi trường. [roster.json](../src/data/roster.json) và [stages.json](../src/data/stages.json) tiếp tục cung cấp dữ liệu cho nhân vật và nhiệm vụ.

Chạy `node scripts/test-environment.mjs` để kiểm tra khóa vùng và độ liên tục của đồng hồ. Bộ kiểm tra không cần kết nối mạng.

## Đọc lại hai bản lưu

[Khảo sát cấu trúc](environment-survey.json) có thể tạo lại bằng [survey.py](../tools/hub/survey.py). Chạy với hai đường dẫn tới bản lưu ngoài cây nguồn của game. Công cụ chỉ đọc và đếm. Không chạy mã trong bản lưu, không kết nối máy chủ ngoài và không chép dòng dữ liệu gốc vào Project.

```sh
python3 tools/hub/survey.py "$SILVER_ROOT" "$AFTERLIGHT_ROOT" > docs/environment-survey.json
```

- **Silver Palace** có 2.222 ô trong các bảng phân vùng tĩnh và 403 ô trong các bảng động được khảo sát. Bảng thời tiết có 16 dòng kết hợp 4 thời kỳ với 4 loại thời tiết. Bộ điều khiển của Project dùng nội suy liên tục qua nửa đêm và năm trạng thái thời tiết riêng. Những số liệu trên mô tả tệp có sẵn, không khẳng định cách máy chủ gốc thực thi.
- **[Afterlight, bản 14e40ad](https://github.com/broamstuck-cybr/shoptify-winter-reverser-engine/tree/14e40ad5516f6f6954007a317b2ac6f50a56c78b/afterlight-piscine-des-ormes)** có hai danh mục bề mặt. Bản ở thư mục gốc liệt kê 30 gói. Bản có mã phiên bản liệt kê 35 gói. Các cặp kích thước và CRC32 của 293 ảnh đã giải nén khớp bản có mã phiên bản. Đã đối chiếu SHA-256 của hai tệp ánh sáng WebP. Danh mục còn khai báo ba tệp nén cho khối ánh sáng, sân vườn và vùng tiếp xúc nhưng chúng vắng mặt ở cả hai thư mục light.
- **Dữ liệu cần tự tính** gồm ánh sáng phụ thuộc hướng, bóng quanh vật thể, vị trí đèn, hình học phản chiếu và độ ẩm theo mặt sàn. Chúng phụ thuộc hình học, quy mô và trục tọa độ cụ thể. Ánh sáng của bể bơi gốc không thể khớp với UV của quảng trường.

## Cách áp dụng vào Sanctuary

### Ánh sáng đi theo bề mặt

Trong bản lưu Afterlight, hai tệp `render-BBV1enTJ.js` và `render-ZQjTj9vt.js` cho thấy cách xử lý ánh sáng phụ thuộc hướng, căn mẫu vào giữa texel và tách phần tối sát vật khỏi ánh sáng dội. Đây là những vấn đề rõ nhất khi nhìn dưới mái che và sát nền. Bộ kết xuất WebGL2 của Project giải chúng trên hình học thực của đảo.

| Thành phần của Project | Đơn vị và cách kiểm tra |
| --- | --- |
| [Bộ tính ánh sáng C++](../tools/bake-lighting/sanctuary.hpp) | Truy vết tia qua BVH, lấy mẫu bán cầu theo cosine, kiểm tra tầm nhìn tới từng đèn lân cận ở các lần dội. Nguồn chính và bóng mặt trời di chuyển theo đồng hồ trong game. |
| [Dữ liệu trực tiếp](../public/lighting/hub/direct.bin) | Atlas 512 × 1024, bốn kênh 8 bit. R là độ mở bầu trời, G là năng lượng đèn, BA chứa hai thành phần hướng bầu trời trên mặt tiếp tuyến. Nửa trên dùng UV phụ. Nửa dưới chiếu nền từ tọa độ XZ, mỗi texel ứng với 12,5 cm. |
| [Ánh sáng dội](../public/lighting/hub/indirect.bin) | Atlas cùng kích thước. RGB lưu năng lượng trả về sau khi tia chạm bề mặt khác. Bật và tắt G ở một góc cố định để so màu dội dưới mái chợ. |
| [Khối ánh sáng](../src/hub/transport.ts) | 31 × 11 × 33 điểm cách nhau 2 m. Mỗi hướng ±X, ±Y, ±Z có một trang gián tiếp và một trang trực tiếp. Giải mã năng lượng sang half float trước khi lọc. Kẹp tọa độ vào tâm texel biên và trộn ba hướng theo bình phương pháp tuyến thế giới. |
| [Không khí và tiếp xúc](../src/hub/air-pass.ts) | Tích phân 24 bước dọc tia nhìn qua bản đồ bóng của đèn chính. Lấy 14 mẫu gần bề mặt cho vùng tiếp xúc. Dùng độ sâu khi phóng lớn lớp nửa độ phân giải để tránh lem qua cạnh lan can. |

Có hai giới hạn quan trọng khi mở rộng cảnh. Dữ liệu dội là một nghiệm tĩnh được điều chỉnh theo đồng hồ. Thay đổi thời tiết không tính lại các đường đi của photon. Trên công trình mới, chạy lại bộ tính khi thay nền, hình học chắn sáng hoặc vị trí đèn. Cành lá nhỏ và bọt thác chuyển động chia sẻ môi trường sáng của vùng. Mặt gương và vũng nước quảng trường dùng chung camera phản chiếu vì cao độ chênh rất ít. Biển ở thấp hơn dùng mô hình riêng.

### Từ bảng dữ liệu đến vùng chơi

Một vùng trang trí không được sở hữu tiến độ người chơi. Lấy `site` để tra tọa độ từ bản thiết kế. Chọn một lớp chuyển động, hạt giống, bán kính và số lượng trong `sanctuary_environment.json`. [Bộ điều khiển](../src/hub/climate.ts) đưa hiệu ứng vào tầm nhìn ở bán kính vùng cộng 23 m và chỉ tắt sau khi vượt bán kính cộng 28 m. Khi quay lại, thời gian trong cảnh và hạt giống cho đúng vị trí hiện tại của hạt. Dữ liệu nhiệm vụ, đường đi và các mốc tương tác vẫn sẵn sàng.

Khi nâng quy mô lên nhiều đảo, cần đo thời gian giải mã và bộ nhớ theo vùng trước khi đưa địa hình tĩnh vào hàng chờ tải. Có thể dùng một bộ giải quyết định vùng nào được nạp, một bộ kết xuất nhận danh sách vùng đã sẵn sàng và một lớp trạng thái giữ vật phẩm, nhiệm vụ cùng tiến độ ở ngoài hai bộ đó. Hiện tại Project nạp chi tiết nhỏ theo vùng, giữ địa hình, kiến trúc chính và đường đi trong bộ nhớ.

### Tạo lại từ mã nguồn

Các bản đồ chi tiết dùng [hai nguồn Poly Haven của Project](../assets/textures/pbr/sanctuary_detail/PROVENANCE.json). RG lưu pháp tuyến XY, B lưu độ nhám, A lưu chênh lệch sắc tố cục bộ. Đây là dữ liệu tuyến tính. Đọc dưới dạng sRGB sẽ bẻ hướng pháp tuyến. Bản đồ gỗ và đá đều được lấy mẫu ở hai tỉ lệ. Đồng có lớp ôxy hóa và độ nhám riêng.

```sh
node tools/hub/packDetail.mjs
OMP_NUM_THREADS=4 node tools/hub/bake.mjs --spp 96 --bounces 5
npm run assets:verify
npm run build
npm run verify:environment
node scripts/environment-sheets.mjs .cache/environment .cache/environment/review
```

Hai lệnh đầu chỉ cần khi thay đổi vật liệu hoặc hình học. Chúng ghi lại dữ liệu đã theo dõi trong kho. Với máy bận, dùng bản bake sẵn. Để tạo ảnh trước và sau, truyền thêm thư mục ảnh của bản `d4f394e` làm đối số cuối. Các ảnh `sun.png`, `market.png`, `basin.png` cần giữ nguyên góc nhìn, đồng hồ và độ phân giải. So sánh trực tiếp trên PNG, sau đó mới nén JPEG để xem nhanh.

## Hải Vân · gói bcd1fc6566fc

- **Mặt nước.** [tide.ts](../src/hub/tide.ts) dùng tia khúc xạ qua lớp nước nông 2,4 cm với chiết suất 1,333. Họa tiết khảm lấy ở giao điểm trên mặt đáy. Độ hội tụ ánh sáng ước lượng từ độ dốc sóng, có nhân độ mở bầu trời đã bake. Đây là xấp xỉ cho đáy phẳng. Các vật thể chìm tùy ý chưa được truy vết. Tám xung gần nhất ghi bước chân và tiếp đất. Đá lót đường khô và dịch chuyển nhanh không tạo sóng.
- **Phản chiếu.** [Bốn vị trí thu](../tools/bake-lighting/reflections.hpp) nằm ở hồ, chợ, phía đông và trước cổng. Mỗi vị trí có sáu mặt 96 × 96, bốn tia mỗi texel và hai lớp năng lượng. [Bộ đọc](../src/hub/reflection-fields.ts) chiếu hướng phản xạ lên hộp bao rồi trộn giữa các vùng. Mặt kim loại nhám lấy mức mip thô. Hình ảnh công trình trong các đầu dò là tĩnh. Người đi lại hiện trong camera gương trực tiếp.
- **Không khí.** Tán xạ ánh sáng chính tăng ở chân thác. Với tám đèn gần nhất, tính phần tia nhìn xuyên qua từng vùng sáng đến bề mặt đầu tiên. Hiệu ứng phụ thuộc độ dày sương và cường độ đèn. Giảm độ gắt khi làm nét ở cạnh tương phản cao. Hạ camera đoạn giữa của đường quay 20 giây để thấy phản chiếu trước khi ngước lên cổng.
- **Đồ trang trí.** [Tám tệp JSON](../public/districts) mô tả vật nhỏ trong hệ trục của từng công trình. [Bộ nạp](../src/hub/stream.ts) bắt đầu tải ở bán kính vùng cộng 21 m và thu hồi ở cộng 27 m, riêng quảng trường luôn giữ. Không giữ phản hồi đến muộn khi đã rời vùng. Thử lại sau 30 giây nếu mất mạng. Kiểm tra 121.640 tam giác dựng lại đúng thứ tự và không cấp thêm UV của atlas tĩnh.
- **Tầm nhìn.** [visibility.ts](../src/hub/visibility.ts) đọc bất đồng bộ độ sâu lớn nhất từng ô 8 × 8, gộp tiếp theo từng nhóm 2 × 2. Khi camera đổi, không dùng kết quả cũ. Nếu ô có khoảng trời, cụm còn có thể phản chiếu hoặc đọc thất bại thì ưu tiên giữ hình. Không loại bỏ đường đi, cửa tương tác hoặc vật cản.
- **Sinh hoạt.** [Lịch thủy triều](../src/data/tide_calendar.json) nội suy thời tiết qua nửa đêm. Chọn chu kỳ và bật thời gian tự trôi trong đồ họa. Tốc độ 1 tương ứng một phút trong cảnh mỗi giây chơi. Tám người đi bộ theo các cung ngắn và tránh giông. Sưu tầm kỷ niệm tại vườn từ 5 đến 12 giờ, quán trà từ 12 đến 17 giờ, vọng lâu từ 17 đến 21 giờ và đài thiên văn từ 21 đến 5 giờ. Nhật ký không cấp tiền hay thay đổi nhiệm vụ chính.
- **Âm thanh.** Sau thao tác mở trò chơi, sáu nguồn định vị bằng Web Audio mô phỏng hai thác, hai đoạn bờ, lò lửa và gió ở đài quan sát. Cơn mưa, sấm và chân bước là các lớp riêng. Bộ lọc âm và mưa dùng chung ba vùng mái che đơn giản. Giảm chuyển động sẽ tắt chớp. Kiểm thử trình duyệt chỉ xác nhận trạng thái và sự kiện âm thanh.

[Trang so sánh](https://broamstuck-cybr.github.io/Project/play/review/) nằm ngoài mã chạy game. Chạy `node scripts/environment-sheets.mjs .cache/environment qa/tide /đường/dẫn/bộ-ảnh-cũ` sau khi xác minh. Bộ ảnh cũ phải có báo cáo của gói `29e4f44767fb`. Kiểm tra góc máy, thời gian và kích thước trước khi ghép. Chạy `node scripts/stage-site.mjs --game-only --review` để đóng gói cả trang so sánh khi báo cáo trùng bản dựng.
