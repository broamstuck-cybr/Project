# Coastal Sanctuary • nhật ký bàn giao

Sanctuary nằm trực tiếp trên `main` từ mốc 10. Phần phát triển trước đó tách từ `233c7c0` để bảo toàn nhánh Moonlit đang sửa. Mở `/` hoặc `/hub.html` cho Sanctuary và `/pass.html` cho Moonlit Pass. Các mốc là bản lưu công việc. Xem mục mới nhất để biết trạng thái kiểm tra.

## 01 • Tài liệu và tài nguyên

- Đã xem 11 ảnh và 6 clip. Bản vẽ, ảnh và video gốc thuộc khu vực riêng. Đọc [đặc tả](ART_DIRECTION_SPEC.md) và các hướng dẫn [08](../skills/08-blender-glb-modular-kit.md), [09](../skills/09-genshin-live3d-ui-ux.md), [10](../skills/10-anime-rigged-characters.md).
- Bộ phận kiến trúc hai mức chi tiết được xuất bằng Blender. Chạy `blender -b --factory-startup --python "$PWD/tools/hub/build_kit.py"`. Đã kiểm tra đọc lại đủ 10 mesh.
- Dữ liệu công khai chỉ gồm các trường số, mã nhiệm vụ và tên trình bày cần thiết. Archer 1005 dùng tên Roxie theo chỉ đạo, không thay đổi ID, số sao gốc hoặc chỉ số. Các cột chưa có trong bảng như HP và tỷ lệ chí mạng phải để trống.
- Mốc tiếp theo là lắp 7 công trình, kiểm tra đường đi, chiếu sáng và chụp phối cảnh. Chưa có bản chơi hoàn chỉnh ở commit này.

## 02 • Hình học

Hai mô-đun north.ts và quarters.ts chứa bảy công trình, cửa vòm, bàn ghế, mái vòm, hai kính thiên văn, năm tinh thể, cơ cấu thiên văn và các vùng đi bộ. Đã chạy kiểm tra kiểu. Cần lắp cảnh, bổ sung địa hình và kiểm tra từ camera trước khi đánh giá tỷ lệ.

## 03 • Ánh sáng và bản dựng WebGL2

Chạy `npm run build:hub`, `npm run dev:hub`. Dùng `node tools/hub/bake.mjs --spp 32 --bounces 3` để cập nhật ánh sáng sau thay đổi hình học. Dữ liệu hub ở public/lighting/hub, không ghi lên bản đồ cũ. Cơ chế phản chiếu dùng chung mặt phẳng nước và tắt các vũng nước trong lượt vẽ gương để tránh đọc và ghi cùng đích.

Lượt chụp đầu cho thấy vách xa hình trụ lấn đường chân trời, đầu tháp chạm khung, cây quá đặc, nước xuyên đá, hàng đèn che cổng và độ sáng cửa sổ làm mất song cửa. Đã hạ đảo xa, mở trường nhìn, tách các cụm hoa, đổi mép thác, mở trục giữa và giảm sáng. Bản đầu có lỗi WebGL 1282 do phản hồi đích vẽ, ảnh chụp lại qua cả bốn góc không còn lỗi. Cần làm tiếp góc nhìn chi tiết, đạo cụ, nhân vật và kiểm định. Bản bake này cần cập nhật sau vòng sửa hình tiếp.

## 04 • Nhân vật

Blender tạo Gus.glb và Roxie.glb bằng tools/hub/heroes.py. Mỗi nhân vật dùng 19 xương, bộ điều khiển tư thế chạy trong cast.ts. Ánh sáng lấy mẫu lưới 3D, tóc và dải vải dùng dao động tắt dần. Hai lượt xem cận đã dẫn đến giảm đèn trước mặt, thay khối tóc và thêm đường may, cổ áo và dây viền. Mức độ hiện tại là bản dựng phong cách hóa, cần thêm chuyển trọng lượng khớp, mô phỏng va chạm vải và tinh chỉnh bàn tay.

## 05 • Máy quay

Kiểm tra 15 vị trí đường Catmull–Rom cho thấy máy đi sát cây ở giây 11 và 15, Gus xuất hiện giữa quảng trường quá sớm. Đã chỉnh hai đường cong, vị trí mở đầu và thời điểm nhân vật trở lại khung. Đã bake lại với 275.928 tam giác. `npm run build:hub && node scripts/record-hub.mjs` ghi tuần tự 480 khung hình WebGL thật, 1280 × 720, phát 24 fps. Tốc độ phát của phim độc lập với tốc độ vẽ thời gian thực.

## 06 • Menu và điều khiển

Kéo chuột xoay, cuộn thu phóng, WASD di chuyển, Shift chạy, Space nhảy, 1 Roxie, 2 Gus, Tab đổi tướng. F tương tác, E tùy cấu hình. C nhân vật, M dịch chuyển, J chiến dịch, B túi đồ, P ảnh, T thời gian, G ánh sáng dội và Esc hệ thống. Chuột trái đánh thường. Q, X, E, R lần lượt dùng bốn kỹ năng. Dùng X cho kỹ năng W để giữ phím W đi tới.

Bản đầu menu bị NPC và chậu cây chắn nhân vật. Chuyển nhân vật lên bệ riêng trong cùng cảnh khi xem. Đã kiểm tra cao độ 7 vị trí dịch chuyển. Chỉ số đòn đánh, hồi chiêu, mã quái và thứ tự đợt đọc từ roster.json. Luật giao tranh, ba lượt chịu đòn, thưởng, nâng cấp và ngoại hình lính canh là thiết kế thử nghiệm của dự án. Không coi chúng là thông số gốc APK. Hai bản nhạc dùng tổng hợp âm trực tiếp sau thao tác đầu.

## 07 • Kiểm định lần đầu

Màn hình 1280 × 720, SwiftShader. Dịch 3 m thay đổi 63,19% điểm ảnh, kéo ngang 250 px thay đổi 19,60%. Các ảnh kiến trúc dùng 93–313 lệnh vẽ. Bộ kiểm tra bắt lỗi nút bản đồ chồng nhau do dùng chung lớp CSS với bản đồ nhỏ. Đã tách hai giao diện. Đổi phép dò URL trong màn cũ sang so khớp thành phần đường dẫn để tránh chính mã kiểm tra chứa chuỗi đường dẫn cấm.

Phim đầu có 480 khung hình thật. Kiểm tra mỗi giây phát hiện một cột chắn Gus ở đầu cảnh và tán cây che máy quay khi đổi hướng. Đã chuyển đường máy vào trong hàng cột, dịch hai chân dây đèn, mở góc cuối và đưa máy qua khoảng trống giữa hai nhân vật. Phải chạy lại kiểm định sau thay đổi.

## 08 • Kiểm tra WebGL2 ở 1280 × 720

Đã chạy bản dựng chính và bộ kiểm tra của hub ở commit 1de9250. Kết quả chi tiết trong qa/hub-audit.json. Không có lỗi console hoặc WebGL, giao diện sử dụng mô hình có xương thật. Cả bảy tương tác, chuyển cảnh nhiệm vụ, kiểm tra tài nguyên và phép đo khác biệt điểm ảnh đều đạt. Lệnh vẽ cao nhất trong bốn ảnh toàn cảnh là 313. Máy kiểm tra chỉ có SwiftShader, đo 0,37 FPS trong khi ghi phim. Điều kiện 45 FPS chưa đạt. Chưa gắn nhãn hoàn tất, chưa hợp nhất vào main.

So với ảnh mẫu, đầu tháp cần thêm khoảng trống, đường chân trời thiếu lớp địa hình, lối phía tây bị cây lấn, mái quán còn tối và lan can thiếu đổ bóng. Bệ xem nhân vật đã đủ khoảng trống, nhưng tỷ lệ cơ thể và vật liệu vải còn cách mẫu. Cột trước ghế ngồi và ánh sáng cổng quá mạnh cần sửa tiếp. Nguồn ảnh tách biệt. Chỉ các ảnh ghép QA được phép mang phần đối chiếu theo yêu cầu.

## 09 • Di chuyển và lượt chỉnh hình thứ hai

Đã lùi võ đường về phía tây 2,1 m để tách thang khỏi vùng nước. Thu ngắn các vế thang giao nhau, định hướng lại chiếu nghỉ, đồng bộ mặt bậc với đường đi và kiểm thử theo bước tối đa 6,1 cm cả hai hướng. Bài kiểm tra cũng đọc bản trích cục bộ khi có để so ID, hồi chiêu, ATK, cấp mở khóa và tầm đánh.

Camera dùng Rapier quét hình cầu dọc tay đòn. Đã tách bệ trưng bày, dời ghế khỏi trục cột, giảm độ chói cổng, gắn vũ khí vào xương cẳng tay, thêm viền sáng và điều chỉnh bố cục sáu nhóm cài đặt. Lá dùng InstancedMesh. Đã bake lại 276.368 tam giác, 147.312 mẫu bề mặt và 4.095 điểm chiếu sáng. Chạy `node scripts/test-sanctuary.mjs`, `npm run build`, rồi `node scripts/anti-cheat-audit.mjs`. Cần bộ ảnh riêng cục bộ để tạo lại ảnh so sánh.

## 10 • Tích hợp trực tiếp trên main

Theo yêu cầu, chuyển cả chín mốc trước vào main cùng hồ sơ QA. Đã gỡ thư viện ảnh cũ khỏi trang đầu, giữ lại màn Moonlit và các tài nguyên lịch sử để tái hiện bản cũ. Bản dựng thành công. Bộ đo trên Chromium 1280 × 720 ở ac9692f kiểm tra 16 góc, cao nhất 308 lệnh vẽ, không có lỗi WebGL hoặc console. Thay đổi điểm ảnh khi dịch máy 3 m, kéo 250 px và để yên một giây lần lượt là 60,359%, 19,366% và 24,705%. Phép đo cuối bao gồm chuyển động nền.

Máy không có thiết bị /dev/dri. SwiftShader đạt 0,33 FPS khi có tiến trình quay và 0,64 FPS khi chạy riêng. Điều kiện 45 FPS vẫn trượt và bộ kiểm tra trả về mã 1. Đây là bản đang phát triển. Cần đo lại trên GPU thực trước khi kết luận tốc độ. Đối chiếu ảnh mới cho thấy tán cây còn góc cạnh, viền tóc và tay áo còn cứng, sáng tối các mặt đá thiếu phân lớp và đèn lồng chưa nổi trên bầu trời. Chưa đạt mức ảnh mẫu.

## 11 • Lượt chỉnh hình sau khi tích hợp

Các ảnh đầu cho thấy hình đa diện lớn ở tán cây, thiếu tương phản trong kim loại, đốm sáng hình vuông trên trời, sao chổi trùng cổng và cảnh lia qua quán đổi hướng quá gắt. Thay tán bằng cụm lá gấp nếp có pháp tuyến hướng ra ngoài. Mở thêm các lớp đảo xa, dây đèn, đèn chân thang và quầng tán xạ. Capture bầu trời và biển vào cubemap HDR theo chế độ ánh sáng. Tách ba đoạn Catmull–Rom ở giây 7 và 14, giữ máy ổn định ở cảnh rút cuối.

Xuất lại hai rig với viền áo, tà sau và nẹp giáp bằng Blender 5.3. Đã chạy lại bản bake 32 mẫu, 3 lần dội, 478.040 tam giác cùng 4.095 điểm dò. Kiểm tra các điểm máy giây 0, 6,95, 7–14, 16, 18 và 20. Bản dựng và bài kiểm tra di chuyển qua bậc đều đạt. Bộ ảnh trong qa sẽ được cập nhật sau lượt đo tiếp.

## 12 • Nhân vật, hiệu ứng và bộ cài trang chơi

Đưa sàn trưng bày ra phía biển. Tư thế trụ một chân, ngắm vũ khí và thở có chuyển động theo xương. Đã sửa khe khuỷu tay, bổ sung đường viền áo, nẹp ủng, lọn tóc và hai lớp vạt lụa. Đổi góc núi xa và chia lá thành ba mức chi tiết theo kích thước chiếu, tính cả ảnh gương. Ở góc tiêu đề 1280 × 720, số tam giác qua các lượt vẽ giảm từ 1.163.979 xuống 928.435. Phép đo này chỉ mô tả lượng hình học.

Đã tách nhấp để tấn công khỏi kéo để xoay, thêm tiền tệ trên HUD, F1, phím P để chụp và tương tác tiếng Việt. Bộ kiểm tra mới thực hiện thêm xuất PNG, đổi đồ họa, ngôn ngữ, nâng cấp và chuyển ánh sáng. Lệnh `node scripts/stage-site.mjs --game-only` sau `npm run build:hub` chỉ đóng gói các mô hình, mã chạy, CSS và dữ liệu ánh sáng cần cho trang chơi. Thư mục đầu ra là `.cache/site`. Bản ghi phim đang chạy từ mã 607e89e nên vài chi tiết trang phục và núi xa khác bản chơi sau mốc này.

## 13 • Chơi trên GitHub Pages

Trang chơi nằm ở https://broamstuck-cybr.github.io/Project/play/ và lấy mã từ cùng kho Project. Mọi thay đổi nguồn tiếp tục vào main. Nhánh gh-pages chỉ chứa tệp trình duyệt và phim. Trình quét công khai phát hiện hai chuỗi giống mã truy cập trong bản Rapier mã hóa base64. Đã xác nhận cả hai chỉ xuất hiện bên trong WASM giống hệt tệp của gói 0.21.0. Vite kiểm tra tính đồng nhất trước khi thay phần khởi tạo bằng đường dẫn tới bản WASM gốc. JavaScript giảm từ 5,21 MB xuống 1,10 MB. Kiểm tra kho công khai và gitleaks đều đạt. Dữ liệu phụ thuộc được ghi tại play/NOTICE.txt.

Ảnh 1920 × 1080 lấy từ canvas của gói trang chơi. Dùng `node scripts/press-hub.mjs http://127.0.0.1:5173/hub.html`. Ảnh chọn từ các giây 18,27, 10,92 và 5,42. Đối chiếu 16 góc và bảy ảnh ghép cho thấy cổng và hai mạch sao chổi đã tách rõ, hai vai anh hùng tách khỏi cầu thang trong menu. Mặt đá, tán hoa, tóc và dáng người vẫn còn đơn giản. Góc phố thiếu đám đông và chi tiết cửa hàng. Các khớp có thể hở khi vung vũ khí. Nên ưu tiên mẫu nhân vật, hoạt cảnh chiến đấu và đo trên GPU thật trước khi tăng mật độ.

## 14 • Chốt luồng chơi và khôi phục tiến trình

Bản dựng WebGL2 `3bbc81fb6c92` dùng đúng hai GLB trên main, không kèm bản thử tạo hình. Đo sau khi khung hình đã qua bộ kết xuất, kiểm tra đúng kích thước, chất lượng, thiết bị, lỗi GL và nguồn tải. Không làm tròn để vượt điều kiện 45 FPS. Trên Intel tích hợp, Chromium và ANGLE/Vulkan, ở High 1280 × 720:

- 16 góc dựng đạt, tối đa 337 lệnh vẽ khi cập nhật bóng. Mẫu đứng yên 344 khung / 6,020 s, 57,14 FPS, p95 18,3 ms. Tham khảo [báo cáo khung hình](../qa/hub-audit.json).
- [14 cửa sổ thời gian thực](../qa/hub-route.json) đạt: mở đầu 1.196 khung / 20,024 s, 59,73 FPS; đi bộ 345 khung / 6,029 s, 57,22 FPS. Đây không phải số đo khi ghi phim hay khi chiến đấu.
- [12 mốc kiểm thử tương tác](../qa/hub-flow.json) trên hồ sơ trình duyệt riêng: điều hướng bằng Tab và Enter, sáu nhóm tùy chọn, lưu rồi tải lại, chọn tướng, nhảy, khôi phục điều khiển sau khi ẩn, tải PNG, rèn và trao đổi. Kiểm tra phục hồi dữ liệu cũ không hợp lệ. Cử chỉ chạm là mô phỏng trong trình duyệt, chưa thử trên điện thoại thật.

J dẫn tới Cổng Khe Nứt. F hoặc phím tương tác đã chọn mở nhiệm vụ. Bốn đợt có 17 mục tiêu theo dữ liệu, kết thúc với 2204. Đã thử rút lui và thất bại không được thưởng; chiến thắng cộng đúng một lần 150 xu, 4 tinh thể và 250 XP. Hồi chiêu và đợt đánh tạm dừng khi mở menu. Bảng nhân vật dùng cùng tầm đánh và sát thương với phép tính khi chiến đấu. Khoá K là đánh thường, song song nhấp chuột. Tab dành cho điều hướng bàn phím.

Phần chiến đấu vẫn là nguyên mẫu trong quảng trường, chưa có bản đồ 3034 độc lập, địch và trùm còn dùng chung tạo hình cơ bản. Chưa chốt chất liệu, khớp và hoạt cảnh nhân vật. Ảnh và phim cũ không thay thế bằng chứng cho gói chạy mới. Ảnh đối chiếu với tài liệu mẫu chỉ tạo trong bộ nhớ đệm cục bộ.

## 15 • Hồ gương, đá ướt và ánh sáng nhiều lần dội

Ngày 17/12/2026. Mã gói trò chơi `29e4f44767fb`. [Ảnh trước và sau](../qa/environment/compare.jpg) dùng cùng vị trí, hướng nhìn, giờ và góc mở. Cột trái lấy từ `e8eae38`. Mỗi cột lần lượt là hồ gương, mái chợ và quảng trường. Hình ảnh lấy trực tiếp từ canvas WebGL2.

- Ở lượt đầu, nền sáng đều dưới mái, tán cây lộ mảng lớn, mặt nước gợn quá mạnh và bồn cây phẳng. Đã bổ sung trường ánh sáng định hướng, chi tiết cụm hoa gần người xem, gờ bồn đá, khảm đồng, lọc phản chiếu theo độ nhám và giảm nhiễu mặt nước.
- Ở lượt tiếp theo, thác nước mỏng khi nhìn xiên, tường trụ thiếu mạch xây, thang quá đều và mái lều che camera biển. Đã tạo thác tiết diện bầu dục, thêm dải khảm theo độ dốc thang, phân lớp đá và đặt lại camera ngoài bờ. Ảnh cận phát hiện đầu thác hở khỏi đá. Đã dò hai mặt đá, hạ cửa thác, đưa mép vào trong vách và nối với bọt nước ở bể hứng.
- Bộ tính chạy 96 mẫu trên mỗi điểm bề mặt, tối đa 5 lần dội, 498.136 tam giác, 89 đèn, 11.253 đầu dò sáu hướng. Bản đồ trực tiếp và gián tiếp tách riêng. 75.627 texel của trang nền có ánh đèn sau bước giãn biên. [Quy trình và cấu trúc dữ liệu](ENVIRONMENT_DESIGN.md).
- `npm run assets:verify`, `npm run build` và `SANCTUARY_GPU=software npm run verify:environment` đều đạt. [16 khung hình](../qa/environment/environment.json) ở High 1280 × 720 ghi 83–380 lệnh vẽ, 0 lỗi console/WebGL, không có texture video hay ảnh tham khảo. Đã kiểm tra 4 ảnh tham chiếu có trong bản công khai. Chưa có bộ ảnh riêng của hub để so với đích mỹ thuật ban đầu.
- [Bật tắt ánh sáng dội](../qa/environment/bounce.jpg) thay đổi 84,224% điểm ảnh góc chợ. Tắt tia sáng thay đổi 37,931% ở hồ. Tắt bóng tiếp xúc thay đổi 18,076% ở góc thấp. Hai khung [cận thác](../qa/environment/cascade.jpg) cách nhau 0,25 giây khác nhau 22,563%. Đo sau khi thu nhỏ xuống 640 × 360, đếm điểm có chênh lệch tuyệt đối lớn hơn 3 mức trên một kênh RGB. Tỷ lệ này chứng minh hiệu ứng có tác động, không phải điểm chất lượng.
- Đây là lượt kiểm ảnh bằng phần mềm. Chưa đo FPS trên GPU thật hoặc chạy lại toàn bộ tuyến nhiệm vụ. Tạo hình nhân vật, tệp hình mẫu và phim cũ giữ nguyên. Mảng núi xa, vòm cây lớn và chuyển tiếp bóng trên từng bậc vẫn cần tinh chỉnh ở lượt sau.

## 16 • Ánh đèn ven bờ, lớp khảm và chu kỳ thời tiết

Ngày 17/12/2026. [Tính ánh sáng](https://github.com/broamstuck-cybr/Project/commit/f04f785f51baabce71c8b782c2816a1da593839a) và [chi tiết theo khu](https://github.com/broamstuck-cybr/Project/commit/b108ccd78347bf3d2faa4fda7ee19515765f8839) tạo gói `bcd1fc6566fc`. Các ảnh và thông số bên dưới thuộc đúng gói này.

1. Trước khi tinh chỉnh, cột và mặt tháp ít phân lớp, ánh kim không nhận kiến trúc địa phương, đáy hồ khó đọc. Bổ sung hoa cửa, đường đồng và tán đèn, tính lại 533.332 tam giác với 89 đèn, 96 mẫu, 5 lần dội, 11.253 đầu dò. Tách phản chiếu mặt gương và đầu dò tĩnh. Xem [trước và sau](../qa/tide/compare.jpg).
2. Người đi bộ cản góc chợ, các đỉnh đảo đều nhau, ghế và bàn thiếu vật dụng, mép bậc đá quá khô. Sửa khoảng tránh ống kính, hình khối đảo và mảng ướt, thêm [chợ](../qa/tide/stall.jpg), [bộ trà](../qa/tide/tea.jpg) và hoa rủ ở [vọng lâu](../qa/tide/sea.jpg). Giảm viền gắt, điều chỉnh tán xạ và [đường máy quay](../qa/tide/cinema.jpg).
3. [Báo cáo](../qa/tide/environment.json) ghi 32 ảnh WebGL2 1280 × 720, tối đa 335 lệnh vẽ, không lỗi console hay WebGL, không tải ảnh mẫu hay video. Sau thao tác mở trò chơi, đã ghi kỷ niệm vọng lâu và một xung bước chân trong hồ. So hai ảnh cùng góc ở 640 × 360, đếm pixel có ít nhất một kênh RGB lệch trên 3 mức. Tắt [vân sáng](../qa/tide/optics.jpg) làm thay đổi 72,225% ảnh cận hồ, khúc xạ 43,770%, phản chiếu cục bộ 17,869% ảnh nền, [ánh sáng dội](../qa/tide/bounce.jpg) 82,554% ảnh chợ. Các tỷ lệ đo ảnh hưởng, không chấm điểm thẩm mỹ.
4. Đã chạy `npm run build`, `npm run assets:verify`, `npm run test:movement`, chín bài kiểm tra logic hub và `SANCTUARY_GPU=software npm run verify:environment`. Chưa đo hiệu năng GPU thật, chưa chạy lại toàn bộ chiến dịch hoặc ghi trailer mới. Xem [giới hạn của bản dựng](ENVIRONMENT_DESIGN.md) và [đề xuất nhân vật](CHARACTER_PLAN.md).

## 17 • Chạng vạng và phản sáng ven biển

Ngày 17/12/2026. Bản dựng `06b3a857bca0` giữ nguyên cảnh và các bản đồ GI của Tide. [Sáu góc trước và sau, nguồn và cách chạy](COASTAL_LIGHT.md) gồm hồ, cổng, thác, biển, nắng chiều và phố đêm. WebGL2 High 1280 × 720 trên Chromium kết xuất bằng phần mềm ghi 170–334 lệnh vẽ, 0 lỗi đồ họa hoặc console. Mã kiểm tra không chấm điểm hình ảnh tự động. Đã kiểm tra TypeScript, tài nguyên, di chuyển và các bài thử ánh sáng. Chưa chạy lại toàn bộ trò chơi hay đo hiệu năng phần cứng. Lượt sau nên tập trung mép vách biển và độ xuyên sáng của tán cây.
