# Đề xuất tiếp theo · Roxie ở ba điều kiện sáng

Giữ nguyên hai nhân vật đang phát hành. Bước tiếp theo nên là một bản thử riêng cho **Roxie 1005**. Duyệt khuôn mặt, dáng tóc, chất liệu, độ bám chân và chuyển động trước khi áp dụng phương pháp này cho Gus 1001. Dùng cùng mô hình trong phòng xem, lối đi và cảnh chiến đấu. Không thay chân dung bằng ảnh chụp.

## Thứ tự thử

| Việc | Nguồn đề xuất trong danh sách 50 mục | Kết quả cần xem |
| --- | --- | --- |
| Chuẩn hóa nhân vật điêu khắc | [26 · VRM Add-on for Blender](https://github.com/saturday06/VRM-Addon-for-Blender), [24 · MMD Tools](https://github.com/MMD-Blender/blender_mmd_tools) khi nhận nguồn PMX | Bản gốc Blender và một tệp GLB hoặc VRM tự chứa, mét, Y hướng lên, tư thế nghỉ và mốc cầm cung thống nhất. Đối chiếu giấy phép của chính mô hình trước khi đưa ra công khai. |
| Tóc và khuôn mặt | [31 · Animehairstudio](https://github.com/Ludetools/Animehairstudio), mục 34 về rig mặt | Kiểm hình khối mái tóc theo tám hướng. Tách tóc mái, phần búi, nơ và đuôi tóc. Kiểm chớp mắt, liếc nhìn, cổ và vai ở tiêu cự cận. |
| Nghiên cứu ánh sáng | [6 · Blender-miHoYo-Shaders](https://github.com/festivities/Blender-miHoYo-Shaders), [7 · StarRailNPRShader](https://github.com/stalomeow/StarRailNPRShader), [8 · HoyoToon](https://github.com/Hoyotoon/HoyoToon) | Tự vẽ mặt nạ bóng cho khuôn mặt mới. Dùng hướng nắng trong hệ trục đầu để chọn biên bóng. Thử vệt phản sáng dọc tóc, màu lụa theo góc nhìn, vàng xước và viền mảnh theo khoảng cách. So sánh dưới nắng, đèn lồng và bóng râm. |
| Chuyển động | [28 · StarRailMotionCapture](https://github.com/stalomeow/StarRailMotionCapture) để nghiên cứu bước thu và lọc chuyển động | Thu chuyển động riêng, chuyển sang xương đích rồi sửa tay ở nhịp tiếp đất, vai kéo cung và vạt áo. Tắt chuyển động gốc khi Game điều khiển vị trí. |
| Mở rộng sang Gus | Dùng lại quy trình đã duyệt với bộ mặt nạ riêng | Kiểm tra tóc buộc, khăn đỏ, giáp vai bất đối xứng và mốc nắm kiếm. Thử đổi nhân vật giữa lúc di chuyển và sau khi hạ cánh. |

Các số thứ tự trỏ đến danh sách đã gửi. Đây là lựa chọn để khảo sát, chưa cài plugin, nhập model hoặc xác nhận tính tương thích của từng nguồn. Các công cụ khởi chạy trò chơi khác, bản vá, bộ mod và kho nhân vật trích xuất không cần thiết cho bài thử.

## Khớp với mã đang chạy

1. Đưa duy nhất bản thử vào `public/models/characters/Roxie.vrm` hoặc `public/models/characters/Roxie.glb`. Tệp cục bộ thuộc danh sách bỏ qua của Git. Ưu tiên VRM nếu có cả hai. Không thay tệp GLB dự phòng cho tới khi duyệt xong.
2. Dùng [danh mục tệp](../src/hub/modelPolicy.ts), [bộ đọc nhân vật](../src/character/heroLoader.ts), [điều khiển nhân vật](../src/hub/cast.ts) và [phòng xem](../src/hub/studio.ts). Các clip tự chứa trong `public/models/animations/` mang tên `Idle`, `Walk`, `Run`, `Jump`, `Sit`, `WeaponInspect`, `Skill1` đến `Skill4`, đuôi `.glb`. Giữ nguyên chỉ số, kỹ năng và tiến triển hiện có.
3. Kiểm tra bằng `node scripts/test-model-policy.mjs`, `node scripts/test-hero-loader.mjs`, `node scripts/test-viewer-studio.mjs` rồi `npm run build:hub`. Ghi lại nguồn mô hình, các clip thực sự nhận và các tệp bị từ chối trong `window.__GAME_AUDIT__().heroes`.
4. Dựng lại cùng một vòng quay ở ba nơi. Lúc 16 giờ 30 cạnh hồ để kiểm viền tóc trên nền trời. Lúc 18 giờ 30 dưới mái chợ để kiểm màu da và độ sáng mắt. Lúc 22 giờ trên bậc cổng để kiểm hình dáng cung và độ tách lớp vải. Chụp ở ba khoảng cách, cả khi dừng và khi quay. Đổi hướng ánh sáng để tìm bóng mặt bị lật, đưa tay lên cao để tìm vai gãy và đi chéo bậc thang để tìm chân trượt.
5. Chỉ mang sang Gus sau khi các ảnh và chuyển động của Roxie được duyệt. Lưu bản tĩnh, clip ngắn và nguồn gốc từng tệp cùng mã bản dựng. Giữ nguyên quyền riêng tư của tài nguyên mua riêng cho đến khi có quyền phân phối qua trình duyệt.
