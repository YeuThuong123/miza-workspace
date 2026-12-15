# V0.9.9 · Điểm danh Chủ tịch và trả phòng

## Nâng cấp từ V0.9.8

- Hệ thống chính. Sao lưu bằng 06-SAO-LUU.bat, dừng bằng 03-DUNG-HE-THONG.bat, chép đè nội dung Miza-Workspace vào thư mục cũ, giữ .env và backups, chạy 05-CAP-NHAT.bat.
- Nghiệm thu. Chạy 11-DUNG-NGHIEM-THU.bat, chép đè mã nguồn, giữ .env.review, chạy 10-NGHIEM-THU.bat. Tải lại trình duyệt.
- Migration 014_room_attendance bổ sung Chủ tịch còn hoạt động vào lịch ưu tiên được tạo thay đang chờ hoặc đã chốt lịch nhưng chưa kết thúc nếu thiếu lời mời. Khi nâng cấp, lịch đã phát hành được tạo thông báo mời bổ sung, lịch chờ vẫn phải chốt trước khi gửi. Không sửa kết quả lịch đã kết thúc. Với lịch cũ đã kết thúc nhưng chưa chốt điểm danh, dùng Bổ sung người có mặt nếu Chủ tịch thực sự tham dự.

## Kiểm tra chức năng

1. Dùng secretary@miza.test tạo lịch ưu tiên, chọn Chủ tịch và kiểm tra danh sách bắt buộc. Nếu tự đăng ký bằng chair@miza.test, Chủ tịch đã là người đăng ký và không có thêm dòng mời trùng. Chốt lịch ưu tiên.
2. Mở cuộc họp khi đến giờ. Chủ trì chọn Có mặt hoặc Vắng mặt ở dòng Chủ tịch HĐQT. Kiểm tra thông báo, lịch và Báo cáo → Chi tiết từng cuộc họp. Người được đăng ký là chủ trì mới có quyền ghi nhận thay người khác.
3. Mở Phòng họp. Trạng thái hiện tại được lấy theo giờ máy chủ, cập nhật khoảng 5 giây một lần khi tab hoạt động. Khung giờ đã chọn được hiển thị riêng. Khi hết giờ phòng sẵn sàng nếu không có lượt sử dụng kế tiếp và phòng cùng cơ sở đang hoạt động.
4. Nếu xong sớm, chủ trì mở chi tiết và chọn Kết thúc và trả phòng. Sau khi xác nhận, lịch kết thúc theo giờ máy chủ, vẫn giữ giờ dự kiến để tra cứu. Kiểm tra khả năng đặt lại phần thời gian còn trống và hoàn tất điểm danh sau đó. Việc đóng tab Google Meet không tự kết thúc lịch Miza.
# Miza Workspace V0.9.8 · Ưu tiên Chủ tịch

## Cập nhật trên Windows

- Hệ thống chính. Mở Docker Desktop, sao lưu bằng 06-SAO-LUU.bat và dừng bằng 03-DUNG-HE-THONG.bat. Chép đè nội dung Miza-Workspace vào thư mục cũ, giữ .env và backups. Chạy 05-CAP-NHAT.bat.
- Hệ thống nghiệm thu. Chạy 11-DUNG-NGHIEM-THU.bat, chép đè và giữ .env.review rồi chạy 10-NGHIEM-THU.bat. Đăng nhập lại và tải mới trang.
- Migration 013_priority bỏ ba phân công CEO, CHAIR và COORDINATE. Đề nghị thường chờ duyệt chuyển về Cần bổ sung, có thông báo cho chủ sở hữu. Người đăng ký mở Cuộc họp → Tôi đăng ký để kiểm tra và gửi lại. Lịch đã phát hành giữ nguyên. Đề nghị ưu tiên cũ thiếu thông tin Chủ tịch hợp lệ cần người tạo sửa trước khi chốt. Tệp 12 cũ đã ngừng cấp quyền.

## Cấp quyền

1. Vào Quản trị → Phân quyền chức năng. Gán vai trò Chủ tịch cho người có thẩm quyền. Tài khoản Chủ tịch tạo trực tiếp, hệ thống tự lấy người yêu cầu. Chức danh trong hồ sơ không tự cấp quyền.
2. Gán vai trò Trợ lý Chủ tịch cho tài khoản cần tạo thay. Với thư ký hoặc KHĐH dùng vai trò Điều phối cuộc họp, bật ô Ủy quyền của Chủ tịch. Mục 05 cho phép giới hạn quyền hủy, giữ và chốt. Lưu và đăng nhập lại. admin@miza.vn giữ quyền tạo thay, phải chọn Chủ tịch thực tế.
3. Lịch thường mời lãnh đạo được gửi theo quy tắc thông thường. Muốn áp dụng ưu tiên phải tạo ở Ưu tiên Chủ tịch. Không tự hủy lịch do tên chức vụ.

## Nghiệm thu

1. Dùng tài khoản chair@miza.test để tạo trực tiếp hoặc secretary@miza.test để tạo thay. Mở Ưu tiên Chủ tịch → Đăng ký họp ưu tiên. Khi tạo thay, chọn Chủ tịch. Nhập chỉ đạo và danh sách người cần dự. Chủ tịch được tự động thêm khi tạo thay. Xác nhận người chủ trì vì mặc định là người tạo.
2. Chọn thời gian tương lai trùng lịch của minh@miza.test. Kiểm tra trước khi chốt chưa có lời mời. Phạm vi gồm người yêu cầu, chủ trì, người được mời, lịch làm việc có người đồng hành nội bộ và phòng. Lịch cá nhân chỉ hiện tên khi có quyền.
3. Nhập lịch ngoài bằng mã tham chiếu, thời gian và người liên quan trước khi chọn phương án. Chỉ ghi thông tin được phép chia sẻ. Miza không tự đọc hoặc hủy lịch của nhà cung cấp khác. Xử lý trên hệ thống nguồn và xác nhận kết quả. Với lịch đang diễn ra chỉ xác nhận đã hủy nếu đã thực sự xử lý, hoặc nhập chỉ đạo giữ. Xác nhận đã hủy trên Miza cập nhật trạng thái và giải phóng phòng.
4. Mỗi lịch trùng cần chọn hủy và ghi lý do, hoặc có chỉ đạo cho phép giữ và cách tham dự. Chỉ hủy lịch phòng khi có người liên quan. Nếu chỉ trùng phòng hoặc phải giữ lịch cùng phòng, đổi phòng hoặc giờ. Nhập liệu từng dòng được lưu khi chốt. Nếu đổi giờ hoặc bổ sung lịch ngoài hãy rà soát lại.
5. Chốt và gửi lời mời. Đối chiếu lịch bị hủy, phòng trống, thông báo người bị ảnh hưởng và lời mời ưu tiên. Mở Nhật ký và thông báo để kiểm tra mã lịch, chỉ đạo, tài khoản thao tác, thời gian và trạng thái gửi email. Email local dùng Mailpit. Kiểm tra trên dữ liệu mẫu trước vì việc chốt có thể hủy nhiều cuộc họp của người khác.

Các ghi chú phiên bản cũ bên dưới chỉ dùng tham khảo. Hướng dẫn V0.9.8 thay thế các bước Điều phối lãnh đạo và Gửi KHĐH.
# V0.9.7 · Admin điều phối lịch lãnh đạo

- Nghiệm thu. Chạy 11-DUNG-NGHIEM-THU.bat, chép đè nội dung vào thư mục cũ, giữ .env.review rồi chạy 10-NGHIEM-THU.bat. Migration 012_admin_routes chỉ cấp hai tuyến cho admin@miza.test trên cơ sở dữ liệu mẫu miza_review09 nếu chưa phân tuyến. Cài mẫu mới được cấp sẵn khi khởi tạo.
- Hệ thống chính. Chạy 06-SAO-LUU.bat rồi 03-DUNG-HE-THONG.bat. Chép đè source, giữ .env và backups. Chạy 05-CAP-NHAT.bat. admin@miza.vn vẫn có toàn quyền khi giữ vai trò Admin.
- Trong Quản trị → Phân quyền chức năng, chọn một Admin khác. Ở Phân công điều phối chọn Lịch Tổng Giám đốc, Lịch Chủ tịch hoặc Xung đột KHĐH. Kiểm tra mục 05, nhất là Tiếp nhận đề nghị và Duyệt và chốt lịch. Chọn Xem lại và lưu, nhập lý do, xác nhận. Tài khoản được cập nhật đăng nhập lại. Bỏ chọn tuyến để thu hồi. Không tự chỉnh quyền của mình trên web.
- Nếu hệ thống chính chỉ có một Admin đã xác thực, đang hoạt động và có quyền phân quyền, chạy 12-DIEU-PHOI-ADMIN.bat sau khi cập nhật. Nhập email Admin đó để cấp cả hai tuyến lãnh đạo, bật tiếp nhận và duyệt, sau đó đăng nhập lại. Không cấp quyền ưu tiên Chủ tịch hay xử lý KHĐH qua tệp này.
- Nghiệm thu bằng Lan tạo đề nghị mới cho thời gian tương lai, mời cả Tổng Giám đốc và Chủ tịch. Admin vào Điều phối lãnh đạo, duyệt bước Tổng Giám đốc rồi làm mới và chốt bước Chủ tịch. Nếu hồ sơ cũ đã quá giờ, hãy tạo đề nghị mới. Để thử giới hạn, chỉ cấp một tuyến cho Admin thứ hai và kiểm tra hồ sơ chuyển khỏi hàng chờ sau khi duyệt bước đầu.

# V0.9.6 · Giao diện Miza và Giáng sinh

1. Hệ thống chính trên Windows. Sao lưu bằng 06-SAO-LUU.bat, chạy 03-DUNG-HE-THONG.bat rồi chép đè nội dung thư mục Miza-Workspace vào thư mục cũ. Giữ .env và backups. Mở Docker Desktop và chạy 05-CAP-NHAT.bat.
2. Nếu dùng bộ nghiệm thu, dừng bằng 11-DUNG-NGHIEM-THU.bat trước khi chép đè. Giữ .env.review rồi chạy 10-NGHIEM-THU.bat.
3. Migration 011_theme đặt chủ đề Giáng sinh cho tài khoản mới và tài khoản chưa có lựa chọn. Không tự đổi theo tháng. Bấm Giao diện ở thanh trên hoặc biểu tượng bảng màu trên điện thoại, chọn Miza hoặc Giáng sinh. Hủy để hoàn tác bản xem thử. Áp dụng để lưu.
4. Khi đăng nhập, tùy chọn lưu theo tài khoản. Màn hình đăng nhập dùng lựa chọn gần nhất trên trình duyệt. Đổi trên máy khác rồi tải lại Tổng quan để kiểm tra. Thử đăng nhập tài khoản thứ hai để đối chiếu.
5. Mở XEM-TRUOC.html để xem ví dụ ngoại tuyến với dữ liệu minh họa. Dùng các nút ở đáy màn hình để đổi giao diện và trang. Đây là bản xem thiết kế, các thao tác nghiệp vụ cần chạy phần mềm.

# V0.9.5 · Hồ sơ cá nhân và đăng ký cuộc họp

## Nâng cấp từ V0.9.4

- Hệ thống chính trên Windows. Sao lưu bằng 06-SAO-LUU.bat rồi chạy 03-DUNG-HE-THONG.bat. Chép đè nội dung thư mục Miza-Workspace vào đúng thư mục cũ. Giữ .env và backups. Mở Docker Desktop và chạy 05-CAP-NHAT.bat.
- Hệ thống nghiệm thu 9 tài khoản. Dừng bằng 11-DUNG-NGHIEM-THU.bat, chép đè source và giữ .env.review. Chạy lại 10-NGHIEM-THU.bat.
- API tự triển khai migration 010_profile. Tài khoản cũ giữ nguyên mật khẩu cho tới khi có thao tác đổi hoặc đặt lại.

## Nghiệm thu

1. Trên máy tính bấm tên người dùng ở góc phải. Trên điện thoại mở Menu → Tài khoản. Chọn Tên hiển thị và gửi một tên mới. Tên hiện tại vẫn xuất hiện cho đến khi duyệt. Tại mỗi thời điểm chỉ có một yêu cầu chờ.
2. Dùng tài khoản Admin khác có quyền Quản lý hồ sơ người dùng. Vào Quản trị hệ thống → Người dùng → Yêu cầu đổi tên. Từ chối kèm lý do. Người gửi kiểm tra trong Tài khoản rồi gửi lại. Duyệt và kiểm tra tên trên Tổng quan. Nếu chỉ có một Admin, cần cấp thêm một Admin để duyệt tên của chính Admin đó.
3. Trong Tài khoản → Đổi mật khẩu, nhập mật khẩu hiện tại và nhập hai lần mật khẩu mới dài 8–128 ký tự. Lưu xong, đăng nhập lại trên từng thiết bị.
4. Admin vào Người dùng, mở hồ sơ người khác và chọn Đặt lại mật khẩu mặc định. Sau khi xác nhận, các phiên cũ bị thu hồi. Người dùng đăng nhập với 123123123, lấy mã 6 chữ số trong Mailpit qua liên kết ở màn hình đặt lại mật khẩu và nhập mật khẩu mới. Mã có hiệu lực 10 phút. Đăng nhập lại với mật khẩu mới. Admin không thể tự đặt lại theo cách này. Đặt lại cho một Admin khác cần cả quyền phân quyền.
5. Trên Tổng quan, bấm Đăng ký cuộc họp bên dưới Thêm lịch làm việc. Kiểm tra biểu mẫu mở trực tiếp. Người dùng cần quyền xem và tạo cuộc họp.

Mailpit chỉ phục vụ thử nghiệm nội bộ, mọi người có quyền mở hộp thư chung đều có thể xem mã. Khi triển khai thật cần cấu hình email đến từng người và giới hạn truy cập Mailpit.
# V0.9.4 · Mở Google Meet từ lời mời

- Hệ thống chính đang chạy V0.9.3. Chạy 06-SAO-LUU.bat rồi 03-DUNG-HE-THONG.bat. Chép đè nội dung Miza-Workspace vào thư mục cũ, giữ .env và backups. Chạy 05-CAP-NHAT.bat rồi tải lại trình duyệt.
- Hệ thống nghiệm thu. Chạy 11-DUNG-NGHIEM-THU.bat trước khi chép đè. Giữ .env.review và chạy lại 10-NGHIEM-THU.bat. Không cần tạo lại tài khoản hoặc phòng.
- Trong Phòng họp, lưu URL Google Meet thật. Lan tạo cuộc họp trực tiếp tại phòng này, mời Minh. Minh mở thông báo hoặc Lời mời họp và chọn Tham gia Google Meet. Mở chi tiết để kiểm tra URL và Sao chép link. Nếu trình duyệt chặn sao chép, chọn URL và sao chép thủ công.
- Lịch cũ chưa kết thúc thiếu link sẽ dùng link hiện tại của phòng. Lịch có link riêng giữ nguyên link đó. Thư cũ không thay đổi. Thư mới trong Mailpit có đường dẫn khi lịch còn hiệu lực và người nhận đủ quyền.
- Nếu thiếu nút, kiểm tra cuộc họp đã phát hành, người dùng còn trong danh sách mời và được cấp Xem cuộc họp cùng Tham gia Google Meet. Kiểm tra quyền vào phòng trên Google Meet riêng. Mở đường dẫn không tự xác nhận hoặc điểm danh.

# V0.9.3 · Quyền của admin@miza.vn

Bản này áp dụng trên hệ thống chính có tài khoản admin@miza.vn. Không đổi mật khẩu, không tạo thêm tài khoản và không thay đổi dữ liệu phân quyền cũ. Không có migration mới.

1. Sao lưu bằng 06-SAO-LUU.bat. Chạy 03-DUNG-HE-THONG.bat.
2. Chép đè nội dung thư mục Miza-Workspace vào thư mục hiện tại. Giữ .env, .env.review nếu có và thư mục backups.
3. Mở Docker Desktop, chạy 05-CAP-NHAT.bat. Đăng xuất rồi đăng nhập lại bằng tài khoản admin@miza.vn.
4. Vào Quản trị → Phân quyền và chọn tài khoản của mình. Kiểm tra thông báo “Toàn quyền trên các chức năng đã triển khai”, các mục Điều phối lãnh đạo, Ưu tiên Chủ tịch và bộ lọc nhân viên trong Báo cáo.

Quyền đặc biệt chỉ có hiệu lực khi tài khoản đã xác thực, đang hoạt động và có vai trò Admin. Khi cài mới, cần xác thực tài khoản và cấp vai trò Admin theo quy trình hiện có. Bộ dữ liệu nghiệm thu riêng dùng admin@miza.test, được cấp hai tuyến lãnh đạo theo V0.9.7.

# V0.9.2 · Phản hồi lời mời và điểm danh

Dùng Docker Desktop trên Windows. Giải nén và mở thư mục Miza-Workspace trong VS Code.

- Nghiệm thu mới bằng 10-NGHIEM-THU.bat. Nếu đã có dữ liệu mẫu, chạy 11-DUNG-NGHIEM-THU.bat trước khi chép đè mã nguồn vào thư mục cũ. Giữ .env.review rồi chạy lại tệp 10.
- Hệ thống chính đang dùng V0.9.1 cần chạy 06-SAO-LUU.bat rồi 03-DUNG-HE-THONG.bat. Chép đè vào đúng thư mục cũ, giữ .env và backups. Chạy 05-CAP-NHAT.bat. Cài lần đầu dùng 01-CAI-DAT.bat.
- API tự triển khai migration 009_attendance. Các lời mời cũ đã quá hạn còn chờ phản hồi cũng được xử lý khi khởi động. Sao lưu trước khi nâng cấp.

## Nghiệm thu với Lan, Minh và An

1. Lan tạo cuộc họp sắp bắt đầu, mời Minh và An. Minh chọn Từ chối, thử nhập toàn khoảng trắng rồi nhập lý do thật. An không phản hồi.
2. Khi bắt đầu, Lan mở Cuộc họp → Tôi chủ trì. Minh có lý do đã nhập. An có lý do “chưa xác nhận tham gia”. Lời mời bổ sung trong giờ họp có hạn đến lúc kết thúc. Người chưa được phát hành lời mời do trùng lịch và người được bổ sung sau họp không thuộc quy tắc này.
3. Lan ghi nhận Minh vắng, An có mặt và tự điểm danh. Minh kiểm tra chuông, lịch và Lời mời họp → Tất cả lời mời → chi tiết. Minh cập nhật lý do vắng mặt. An thấy Đã tham gia dù trước đó hệ thống tự từ chối.
4. Sau giờ kết thúc Lan chốt điểm danh. Minh vẫn cập nhật được lý do của mình. Lan mở Báo cáo → Chi tiết từng cuộc họp, Minh mở Báo cáo → Được mời. Đối chiếu hai cột lý do và xuất CSV. Nếu sửa sau khi xuất, cần xuất lại để có dữ liệu mới.

# V0.9.1 · Phân quyền chức năng

Đọc [PHAN-QUYEN.md](PHAN-QUYEN.md) để nâng cấp, kiểm tra quyền và thử các vai trò. Bản này áp dụng migration 008_access sau 007_operations. Các hướng dẫn V0.9 dưới đây mô tả phiên bản nền.

# Miza Workspace V0.9 • Chạy local trên Windows

Gói chứa toàn bộ mã nguồn, sử dụng chung một thư mục Miza. Cần Docker Desktop chạy Linux containers với Compose v2 hỗ trợ --wait-timeout, Internet khi build và VS Code để mở mã nguồn.

## Chạy thử riêng

Chạy 10-NGHIEM-THU.bat trước nếu muốn thử với dữ liệu mẫu mà không cập nhật database cũ. Đọc NGHIEM-THU-V0.9.md để xem tài khoản và 12 tình huống đối chiếu. Chạy 11-DUNG-NGHIEM-THU.bat khi xong. Xem API-V0.9.md để đối chiếu quyền, migration và API.

## Nâng cấp từ V0.5.2, V0.5.1, V0.5, V0.4 hoặc V0.3.x

1. Mở Docker Desktop. Trong thư mục đang sử dụng chạy 06-SAO-LUU.bat. Kiểm tra có bản .dump trong backups rồi chạy 03-DUNG-HE-THONG.bat. Giữ lại một bản sao cả thư mục cũ.
2. Giải nén ZIP. Sao chép nội dung bên trong Miza-Workspace vào thư mục chứa compose.yaml hiện tại, ghi đè file trùng tên. Giữ .env và backups. Nếu có sửa source riêng, sao chép .env và backups sang thư mục mới và chạy tại đó.
3. Chạy 05-CAP-NHAT.bat. PowerShell trong VS Code dùng .\05-CAP-NHAT.bat. Trình cập nhật build, áp dụng các migration còn thiếu đến 007_operations và dùng lại volume miza_workspace_pg16.
4. Mở địa chỉ trình cập nhật hiển thị, nhấn Ctrl+F5, kiểm tra nhãn V0.9. Đăng nhập bằng tài khoản cũ. Quyền quản trị đã cấp vẫn sử dụng được.
5. Migration kích hoạt btree_gist trong PostgreSQL để chặn hai lịch cùng phòng giao giờ. Tài khoản khởi tạo PostgreSQL của Compose có quyền này. Nếu dùng PostgreSQL tùy chỉnh và thiếu extension hoặc dữ liệu phòng cũ đã trùng, kiểm tra log API bằng 08-KIEM-TRA-LOI.bat và xử lý nguyên nhân trước khi nâng cấp lại. Giữ bản sao lưu trước nâng cấp để phục hồi vào cơ sở dữ liệu sạch cùng phiên bản khi cần.

## Kiểm tra tạo lịch và nhận lời mời V0.5.2

1. Dùng hai cửa sổ trình duyệt tách phiên (thường và ẩn danh), đăng nhập hai tài khoản đã kích hoạt trên cùng máy chủ Miza. Không dùng hai bản cài local độc lập. Người A đăng ký họp, chọn giờ tương lai và mời B. Lần đầu thử nên chọn nhân viên thông thường chưa có lịch trùng.
2. Nhấn Gửi lời mời. Sau khi máy chủ xác nhận, kiểm tra dòng Vừa lưu trên đầu danh sách và số lời mời phát hành. Mở Cuộc họp → Tôi đăng ký để xem lịch do bạn tạo. Tôi chủ trì bao gồm cả cuộc họp do người khác đăng ký và giao bạn chủ trì. Bấm vào từng dòng để xem phản hồi của từng người.
3. B mở Miza, kiểm tra chuông và Lời mời họp → Chờ phản hồi. Lời mời mới không phụ thuộc tuần đang xem. Ứng dụng đang mở ở tab hoạt động kiểm tra khoảng 5 giây một lần. Khi đăng nhập lại, các lời mời chưa phản hồi và còn hạn vẫn hiển thị. Đóng thẻ thông báo chỉ ẩn thẻ, không từ chối cuộc họp. Trong trang Cuộc họp hoặc Lời mời họp, dùng chuông và danh sách thay cho thẻ nổi.
4. B mở chi tiết để Xác nhận tham dự hoặc Từ chối. Khi từ chối, nhập lý do. Rút xác nhận trước giờ họp. Lịch trùng chỉ được giữ khi có chỉ đạo ưu tiên đã ghi nhận. A và chủ trì kiểm tra số xác nhận, từ chối, chờ và chưa gửi. Điểm danh thực tế là thao tác riêng.
5. Chờ điều phối có nghĩa là lưu đề nghị, chưa gửi cho người dự. Trùng lịch đã nhận có nghĩa là người đó chưa được phát hành lời mời. Khi xung đột được xử lý, người tạo cần lưu lại trước giờ họp. Nếu biểu mẫu báo lỗi, kiểm tra giờ Việt Nam, chỗ trống của phòng, tài khoản khách và liên kết Meet. Nếu đã báo lưu thành công nhưng tải danh sách lỗi, nhấn Tải lại cuộc họp trước khi tạo lại để tránh trùng.

### Thay đổi kỹ thuật

- app/page.tsx dùng hộp thư riêng cho mọi tuần. app/meetings.tsx lọc theo vai trò, ghim bản ghi từ mã cuộc họp mà app/schedule.tsx trả về, hiển thị phản hồi và số lượng. app/auth.tsx dùng chung yêu cầu gia hạn phiên khi đồng thời cập nhật dữ liệu.
- api/meetings.ts bổ sung GET /api/meetings/inbox và POST /api/meetings/{id}/reply với JSON {"revision":0,"reply":"ACCEPTED"} hoặc DECLINED kèm reason. Dùng revision từ GET /api/meetings. Tài khoản được lấy từ phiên, không truyền personId. Lỗi 403 khi không được mời, 409 khi dữ liệu cũ, hết giờ hoặc trùng lịch đã nhận.
- POST /api/meetings trả id, state, sent và blocked. sent là số lời mời đang được phát hành trong Miza, không phải số người đã đọc. Kiểm tra tab Thông báo hoặc lịch sử gửi email trong chi tiết cuộc họp.

## Google Meet và điểm danh V0.5.1

1. Quản trị viên vào Phòng họp, thêm hoặc sửa phòng. Dán liên kết vào Google Meet mặc định. Ví dụ https://meet.google.com/abc-defg-hij chỉ minh họa định dạng. Bạn tự tạo link thật. Để trống để xóa mặc định. Danh sách phòng thông thường chỉ hiển thị có hay không có liên kết.
2. Khi đăng ký, chọn Kết hợp và chọn phòng đã gắn Google Meet. Để trống trường Google Meet để dùng link phòng hoặc dán link riêng. Hệ thống lưu link theo từng cuộc họp, đổi link phòng sau này không làm đổi lịch đã tạo. Trực tuyến cần nhập link riêng. Trực tiếp dùng link mặc định nếu phòng đã cấu hình. Khi sửa lịch cũ dùng nền tảng khác, cần nhập link Meet hợp lệ nếu họp trực tuyến hoặc kết hợp.
3. Chọn người chủ trì trong số người mời hoặc giữ mặc định là người đăng ký. Chủ trì trên Miza không cấp quyền quản trị trong Google Meet. Ưu tiên link riêng cho nội dung nhạy cảm vì người biết link cũ có thể tiếp tục sử dụng nó.
4. Vào Cuộc họp hoặc Lời mời họp và mở chi tiết. Nhấn Tham gia cuộc họp để mở link. Trong khung giờ đã đăng ký, quay lại Miza và nhấn Điểm danh có mặt. Hệ thống ghi thời gian máy chủ. Miza chưa kết nối Google API và không tự xác minh ai đã vào hoặc rời Meet.
5. Trong giờ họp, chủ trì tìm tài khoản đã kích hoạt ở ô Tìm người mời bổ sung rồi bấm Mời thêm. Người được mời vào Lời mời họp, bấm Làm mới. Mỗi người chỉ xuất hiện một lần, có nhãn Bổ sung tại cuộc họp, chưa tự động tính có mặt. Không mời trực tiếp lãnh đạo thuộc diện điều phối hoặc người đã xác nhận trùng giờ. Thư thử nghiệm đi vào Mailpit. Không tự thêm vào lịch Google.
6. Chủ trì ghi nhận Có mặt hoặc Vắng mặt cho từng người kể cả người đăng ký. Sau giờ kết thúc, rà soát từng dòng rồi Chốt điểm danh. Chưa xác nhận không được tính là vắng. Sửa sau chốt phải nhập lý do. Người đăng ký xem được toàn bộ điểm danh, người tham dự khác chỉ xem kết quả của mình.
7. Khi chạy local, người tham gia cần truy cập cùng hệ thống Miza và đăng nhập tài khoản riêng. Có thể dùng hai trình duyệt trên cùng máy. Liên kết Google Meet cần Internet.

### Mã nguồn và API bổ sung

- app/schedule.tsx và api/schedule.ts quản lý meetLink tùy chọn khi POST /api/rooms. app/meetings.tsx và api/meetings.ts quản lý hostId, link và danh sách. api/live.ts kiểm tra quyền và ghi điểm danh trong giao dịch khóa từng cuộc họp. prisma/migrations/006_live bổ sung trường và bảng Attendance.
- POST /api/meetings nhận thêm hostId, mặc định là người đăng ký. GET /api/meetings có phase, hostId, attendance, finalizedAt và addedAt trong guests.
- POST /api/meetings/{id}/live dùng cookie đăng nhập và JSON gồm action (invite, present, absent, supplement, explain, close), personId (chuỗi rỗng khi close), reason (bắt buộc khi giải trình hoặc sửa điểm danh sau chốt). Ví dụ {"action":"present","personId":"ha","reason":""}. Phản hồi 201 khi thành công, 400 khi dữ liệu sai, 403 khi không có quyền, 409 khi xung đột hoặc sai thời điểm.

## Lịch làm việc và cuộc họp V0.5

1. Lịch làm việc → + Thêm lịch tại ngày mong muốn. Nhập công việc rồi chọn Lưu và thêm tiếp. Biểu mẫu giữ ngày và gợi ý bắt đầu từ giờ kết thúc mục vừa lưu. Có thể sửa giờ. Nếu đã đến 23:59, chọn giờ khác phù hợp. Nhấn vào từng công việc để sửa hoặc xóa riêng.
2. Cuộc họp → Đăng ký cuộc họp. Chọn giờ tương lai theo giờ Việt Nam, người tham dự và đánh dấu ai bắt buộc. Trực tiếp cần phòng, trực tuyến cần liên kết, kết hợp cần cả hai. Lý do họp gấp là tùy chọn.
3. Để chuyển một lịch cá nhân, đánh dấu đề xuất họp và lưu trước. Mở lại mục → Tạo đề nghị họp từ lịch đã lưu. Kiểm tra tên và nội dung, chọn phòng hoặc liên kết. Chỉ người cùng làm việc có tài khoản được điền vào danh sách. Không gửi cho khách ngoài. Mỗi lịch có tối đa một cuộc họp chưa hủy.
4. Người nhận mở Lời mời họp → Làm mới. Người đăng ký vào Cuộc họp, chọn bản ghi để xem trạng thái từng người, sửa hoặc hủy trước giờ bắt đầu. Hủy sẽ trả phòng. Người đã nhận cuộc họp khác trùng giờ bị tạm giữ lời mời, xem trong chi tiết và lưu lại sau khi hết xung đột.
5. Chức danh Chủ tịch HĐQT, Chủ tịch Hội đồng quản trị hoặc Tổng Giám đốc trong danh mục kích hoạt chờ điều phối, chưa đặt phòng hay gửi lời mời. Cần đặt đúng tên chức danh. Mở Điều phối lãnh đạo theo quyền để duyệt. Theo dõi email ở Mailpit.

### Mã nguồn và API

app/schedule.tsx tách chế độ tạo và sửa, truyền ngày và giờ qua app/page.tsx khi đổi tuần. Trước đây nhấn mục đã có sẽ nạp mã mục vào biểu mẫu, nên lưu sẽ cập nhật chính mục đó. Nút thêm xóa mã mục khỏi biểu mẫu. PostgreSQL cho phép nhiều mục cùng ngày từ V0.4.

app/meetings.tsx quản lý biểu mẫu, tìm kiếm, chi tiết và lời mời. api/meetings.ts xử lý xác thực, giao dịch, xung đột và nhật ký. api/main.ts chỉ đưa lịch đã chốt và lời mời được phát hành lên tổng quan. prisma/migrations/005_meetings bổ sung trường có mặc định và chỉ mục đề nghị đang hoạt động.

- GET /api/meetings trả các cuộc họp do tài khoản tạo hoặc được mời. mine phân biệt người tạo. Phiên đăng nhập dùng cookie như V0.4.
- POST /api/meetings tạo mới. Khi sửa gửi thêm id và revision hiện tại. Ví dụ thay mã người nhận bằng mã từ GET /api/directory.

```json
{"title":"Giao ban","description":"Kế hoạch tuần","kind":"ONLINE","day":"2030-05-15","start":"09:00","end":"10:00","roomId":"","link":"https://example.org/meeting","sourceId":"","urgentReason":"","guests":["ma-nguoi-nhan"],"required":[],"revision":0}
```

- POST /api/meetings/{id}/cancel nhận {"reason":"Đổi kế hoạch","revision":0}. Dùng revision hiện tại. Lỗi 400 khi dữ liệu sai, 401 khi hết phiên, 409 khi xung đột, không có quyền chỉnh sửa hoặc lịch đã bắt đầu.

## Lịch tuần và phòng họp

- Lịch làm việc → chọn ngày trong tuần → khai báo và Tạo lịch. Trên điện thoại bấm ngày từ T2 đến CN. Bấm nội dung công việc để sửa, đánh dấu đã thực hiện hoặc xóa. Dùng giờ Việt Nam. Lịch cá nhân có thể trùng nhau và hiển thị theo thứ tự giờ.
- Nơi làm việc điền theo văn phòng mặc định được quản trị viên gán. Nếu chưa gán, dùng Văn phòng Miza. Nhập đơn vị làm việc riêng với địa điểm, chọn nhân sự nội bộ hoặc nhập tên bên ngoài. Không thêm lái xe. Kế hoạch họp dự kiến chỉ lưu trong lịch riêng.
- Quản trị viên có thêm quyền Quản lý dữ liệu lịch cá nhân mới thấy bộ chọn người trong Lịch làm việc. Khi xem lịch người khác chỉ đọc được mục cá nhân và không thể chỉnh sửa. Quyền này do một quản trị viên khác cấp.
- Trong Phòng họp, chọn cơ sở, ngày và khung giờ. Chọn tên phòng để xem giờ đã đặt. Chọn Giữ phòng với thời điểm tương lai. Để đổi giờ, bấm Đổi giờ tại dòng bạn đã giữ, chọn lại ngày, giờ hoặc phòng và lưu. Để hủy lượt của mình, bấm Trả phòng. Trong ngày đã chọn, các lượt do người khác đặt hiển thị giờ bận. Hai lượt liền kề được phép chạm mốc kết thúc.
- Quản trị → Phòng họp để thêm, đổi tên, vị trí và trạng thái. Phòng có lịch hiện tại hoặc tương lai cần xử lý lịch trước khi ngừng hoặc chuyển cơ sở. Quyền giữ phòng dành cho tài khoản đã đăng nhập. Giữ phòng không phát hành lời mời. Trả phòng trước khi đăng ký cuộc họp cùng khung giờ.
- Mã nguồn mới gồm app/schedule.tsx, app/schedule.css và api/schedule.ts. Dữ liệu trong prisma/migrations/004_schedule. Xem Swagger tại /api/docs trên cổng API. GET /api/directory, GET /api/personal/{ownerId}?day=YYYY-MM-DD, POST /api/personal, GET /api/rooms?day=YYYY-MM-DD, POST /api/rooms, POST /api/rooms/{id}/hold, POST /api/schedule/{id}/remove. Dùng giờ HH:mm và revision hiện tại khi cập nhật hoặc trả phòng. Nếu có thông báo thay đổi đồng thời, tải lại và chọn giờ trống.

## Cài mới

Giải nén, mở Docker Desktop và chờ Engine sẵn sàng. Mở thư mục có compose.yaml bằng VS Code. Chạy 01-CAI-DAT.bat. Script tự tạo .env và khóa bí mật. Từ lần sau chạy 02-KHOI-DONG.bat. Trang mặc định http://127.0.0.1:3000. Kiểm tra WEB_PORT trong .env nếu cổng đã đổi.

## Quản trị viên đầu tiên

1. Đăng nhập bằng tài khoản V0.2 đã kích hoạt hoặc chọn Tạo tài khoản. Chọn công ty, Ban/bộ phận, chức vụ có sẵn, nhập họ tên và số điện thoại 8–15 chữ số. Dùng mật khẩu thử nghiệm 8–128 ký tự. Để xem lịch mẫu cũ, dùng ha@miza.test (Nguyễn Thu Hà). Tài khoản khác có lịch riêng.
2. Khi đăng ký, mở hộp thư Mailpit tại http://127.0.0.1:8025 (MAIL_PORT) để lấy mã mới nhất của đúng người nhận. Mã 6 chữ số dùng một lần trong 10 phút, tối đa 5 lần nhập sai. Mailpit nhận mọi thư của môi trường local, kể cả thư đặt lại mật khẩu. Chỉ dùng dữ liệu thử nghiệm. 
3. Khi API đang chạy, nhấp đúp 09-CAP-QUYEN-ADMIN.bat, nhập email tài khoản đã xác thực cần cấp quyền. Lệnh chỉ có hiệu lực khi chưa có quản trị viên. Tải lại trang bằng Ctrl+F5. Quản trị viên tiếp theo do quản trị viên hiện có cấp trong giao diện.
4. Mở Quản trị → Người dùng → Chi tiết. Tìm kiếm, lọc, kiểm tra cảnh báo số điện thoại trùng, sửa tổ chức, chọn văn phòng cùng cơ sở và lưu quyền. Chỉ cấp quyền cho tài khoản đã xác thực. Người quản trị không thể tự khóa hoặc sửa quyền của mình. Khóa và mở khóa yêu cầu lý do. Khi bị khóa, các phiên và mã xác thực hiện có bị thu hồi.
5. Trong Danh mục tổ chức, thêm Công ty → Cơ sở → Ban → Bộ phận. Văn phòng thuộc cơ sở. Chức vụ dùng chung. Muốn chuyển nhánh, tạo mục ở cấp trên mới, cập nhật nhân sự rồi ngừng mục cũ. Khi ngừng một mục, các mục con không còn cho chọn mới. Hồ sơ đang liên kết và lịch sử vẫn được giữ.
6. Sáu quyền có thể cấp riêng gồm Chủ tịch yêu cầu trực tiếp, điều phối Chủ tịch, điều phối Tổng Giám đốc, tạo thay Chủ tịch, điều phối KHĐH và quản lý dữ liệu lịch cá nhân. Quyền cuối chỉ cấp cho quản trị viên. Xem API-V0.9.md để đối chiếu quyền với từng phân hệ.

## Vận hành và mã nguồn

03 dừng, 04 khởi động lại, 05 cập nhật, 06 sao lưu, 07 khôi phục, 08 xem trạng thái và nhật ký. Để khôi phục cùng phiên bản, nhập tên file .dump trong backups và xác nhận RESTORE. Thao tác này ghi đè dữ liệu. Giữ .env và bản sao dữ liệu ở nơi riêng. Nếu cổng bị chiếm, dừng dịch vụ và chỉnh WEB_PORT, API_PORT hoặc MAIL_PORT trong .env.

- app/admin.tsx và app/organization.tsx quản lý người dùng, phân quyền, danh mục và biểu mẫu đăng ký. app/page.tsx là Tổng quan. app/auth.tsx quản lý đăng nhập.
- api/admin.ts chứa API và quy tắc quản trị. api/organization.ts kiểm tra quan hệ tổ chức. api/auth.ts xử lý JWT, refresh token và phiên. api/bootstrap-admin.ts cấp quản trị viên ban đầu qua Docker. prisma/migrations lưu ba migration. scripts/local.ps1 điều khiển Compose.
- Swagger tại http://127.0.0.1:4000/api/docs. GET /api/organization trả lựa chọn đăng ký đang dùng. GET /api/admin trả người dùng và danh mục cho admin. POST /api/admin/units tạo hoặc sửa danh mục. POST /api/admin/users/{id} lưu hồ sơ và quyền. POST /api/admin/users/{id}/lock khóa hoặc mở khóa. Dùng cookie đăng nhập, JSON và revision mới nhất khi ghi. HTTP 409 yêu cầu tải lại dữ liệu hoặc kiểm tra tên trùng. Các trường tổ chức trong đăng ký dùng ID lấy từ /api/organization.
