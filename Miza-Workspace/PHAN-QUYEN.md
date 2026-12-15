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

1. Dùng tài khoản chair@miza.test để tạo trực tiếp hoặc secretary@miza.test để tạo thay. Mở Ưu tiên Chủ tịch → Đăng ký họp ưu tiên. Khi tạo thay, chọn Chủ tịch. Nhập chỉ đạo và danh sách người cần dự. Nếu cần Chủ tịch nhận lời mời, thêm Chủ tịch vào danh sách. Xác nhận người chủ trì vì mặc định là người tạo.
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

# V0.9.3 · Quyền của admin@miza.vn

Bản này áp dụng trên hệ thống chính có tài khoản admin@miza.vn. Không đổi mật khẩu, không tạo thêm tài khoản và không thay đổi dữ liệu phân quyền cũ. Không có migration mới.

1. Sao lưu bằng 06-SAO-LUU.bat. Chạy 03-DUNG-HE-THONG.bat.
2. Chép đè nội dung thư mục Miza-Workspace vào thư mục hiện tại. Giữ .env, .env.review nếu có và thư mục backups.
3. Mở Docker Desktop, chạy 05-CAP-NHAT.bat. Đăng xuất rồi đăng nhập lại bằng tài khoản admin@miza.vn.
4. Vào Quản trị → Phân quyền và chọn tài khoản của mình. Kiểm tra thông báo “Toàn quyền trên các chức năng đã triển khai”, các mục Điều phối lãnh đạo, Ưu tiên Chủ tịch và bộ lọc nhân viên trong Báo cáo.

Quyền đặc biệt chỉ có hiệu lực khi tài khoản đã xác thực, đang hoạt động và có vai trò Admin. Khi cài mới, cần xác thực tài khoản và cấp vai trò Admin theo quy trình hiện có. Bộ dữ liệu nghiệm thu riêng dùng admin@miza.test, được cấp hai tuyến lãnh đạo theo V0.9.7.

# Miza Workspace V0.9.1 · Phân quyền chức năng

## Nâng cấp

- Bản nghiệm thu V0.9 đã có dữ liệu mẫu. Chạy 11-DUNG-NGHIEM-THU.bat, giữ lại .env.review và sao chép nội dung bên trong Miza-Workspace vào đúng thư mục cũ. Chạy 10-NGHIEM-THU.bat để build và nâng cấp. Không xóa volume. Dùng mật khẩu từ lần khởi tạo nếu chưa đổi.
- Nghiệm thu lần đầu. Mở Docker Desktop và chạy 10-NGHIEM-THU.bat. Xem tài khoản, mật khẩu mẫu và địa chỉ trong cửa sổ khởi động.
- Bản chính. Chạy 06-SAO-LUU.bat, kiểm tra tệp .dump, chạy 03-DUNG-HE-THONG.bat, giữ bản sao thư mục cũ. Ghi đè mã nguồn, giữ .env và backups, chạy 05-CAP-NHAT.bat. Làm mới trang bằng Ctrl+F5. Tệp 01-CAI-DAT.bat dùng để cài mới. Không chạy hai tập lệnh nâng cấp song song.
- Hai môi trường sử dụng hai volume riêng. Tập lệnh 06 chỉ sao lưu môi trường chính. Trước khi cập nhật demo có dữ liệu cần giữ, sao lưu volume miza_review09_pg16 khi đã dừng demo.

## Dùng bảng phân quyền

1. Đăng nhập bằng Admin, mở Quản trị → Phân quyền chức năng hoặc bấm Phân quyền ngay trên dòng tài khoản.
2. Tìm người theo tên hoặc email. Tài khoản của chính bạn và tài khoản chưa xác thực chỉ cho xem.
3. Chọn một trong năm vai trò. Chuyển vai trò đặt lại quyền riêng trong bản nháp. Ban lãnh đạo chọn phạm vi công ty, cơ sở, ban hoặc bộ phận. Nếu không chọn, hệ thống dùng đơn vị trên hồ sơ. Điều phối viên chọn lịch Chủ tịch, Tổng Giám đốc hoặc xung đột KHĐH. Có thể chọn nhiều đầu mối.
4. Chọn phân hệ, nhập tên hoặc mã chức năng. Cột Mặc định là quyền của vai trò. Theo vai trò xóa ngoại lệ, Thu hồi chặn riêng, lựa chọn khác cấp phạm vi chỉ định. Chế độ So sánh 5 vai trò hiển thị mặc định, không sửa hàng loạt người dùng.
5. Xem các dòng thay đổi. Chọn Xem lại và lưu, nhập lý do rồi Xác nhận lưu. Người được thay đổi sẽ phải đăng nhập lại. Khôi phục theo vai trò chỉ xóa ngoại lệ, không thay đổi vai trò, đơn vị, tuyến đã giao. Phải lưu mới có hiệu lực.
6. Mở Nhật ký để xem tối đa 50 lần thay đổi gần nhất của người đã chọn. Nếu có người khác đã cập nhật cùng tài khoản, tải lại để đối chiếu rồi thao tác lại.

## Vai trò và giới hạn

| Vai trò | Phạm vi chính |
|---|---|
| ADMIN | Quản lý người dùng, tổ chức, phòng và phân quyền. Dữ liệu cá nhân khác cần quyền xem riêng. |
| EMPLOYEE | Công việc của mình và cuộc họp liên quan. |
| COORDINATOR | Quyền cơ bản và tuyến điều phối được phân công. Cấp riêng tạo thay, giữ và hủy lịch trùng khi được ủy quyền. |
| LEADER | Lịch và báo cáo của đơn vị được giao cùng các đơn vị con. |
| CHAIRMAN | Phạm vi điều hành toàn hệ thống và quyền yêu cầu ưu tiên. Không mặc nhiên là Admin. |

Quyền vào phân hệ là điều kiện trước khi thực hiện tác vụ con. Vai trò trong mỗi cuộc họp, trạng thái, thời gian, quyền sở hữu và phạm vi dữ liệu vẫn được kiểm tra. Ví dụ quyền điểm danh thay chỉ dành cho chủ trì. Quyền điều phối không cấp quyền xem nội dung lịch cá nhân. Tạo cuộc họp cần quyền xem, tạo, mời, cùng quyền xem phòng hoặc gán link phù hợp. Gửi lại lời mời cần cả meeting.resend và notice.retry.

Danh mục có 64 dòng thuộc 8 phân hệ. 57 dòng có điều khiển. 7 dòng để trạng thái Chưa hỗ trợ gồm cấu hình hệ thống, sao lưu, phục hồi, lập lịch thay, hủy cuộc họp khác theo thẩm quyền chung, hiệu suất phòng và dashboard điều hành. Backup và restore vẫn dùng tập lệnh local. Hủy theo chỉ đạo ưu tiên được kiểm soát riêng. Quyền in và CSV điều khiển nút trong ứng dụng, không ngăn người đã xem sao chép nội dung hay dùng tính năng in của trình duyệt.

## Chuyển đổi V0.9

Migration 008_access giữ ADMIN, chuyển USER có DIRECT_CHAIR sang CHAIRMAN, các đầu mối có CHAIR, CEO, COORDINATE hoặc PROXY sang COORDINATOR, các USER còn lại thành EMPLOYEE. Chức danh tự khai không tự cấp quyền Ban lãnh đạo. Với demo có từ V0.9, Admin có thể gán lại ceo@miza.test thành Ban lãnh đạo. Demo tạo mới có sẵn vai trò này.

Grant PERSONAL được chuyển thành quyền xem lịch và báo cáo toàn hệ thống. Tài khoản Admin kiêm nhiệm có thể còn quyền vận hành cũ, bảng hiển thị cảnh báo riêng. Kiểm tra lại các tài khoản có quyền cao sau nâng cấp, đặc biệt Chủ tịch vì vai trò mới cho phép xem dữ liệu toàn hệ thống. Không chia sẻ tài khoản quản trị.

## Các bước nghiệm thu

| Tài khoản | Thao tác | Kỳ vọng |
|---|---|---|
| admin@miza.test | Mở hồ sơ chính mình | Không thay đổi quyền của mình |
| admin@miza.test | Chọn Lan, thu hồi work.remove và meeting.create, nhập lý do, lưu | Có lịch sử, phiên cũ của Lan hết hiệu lực |
| lan@miza.test | Đăng nhập lại bằng cửa sổ riêng | Không có quyền xóa công việc hoặc đăng ký cuộc họp mới |
| admin@miza.test | Chọn Lan, khôi phục theo vai trò, lưu | Sau khi đăng nhập lại Lan có quyền mặc định |
| admin@miza.test | Đổi một nhân viên mẫu thành Ban lãnh đạo, chọn đơn vị | Chỉ xem lịch chi tiết trong phạm vi đã giao |
| admin@miza.test | Chọn Điều phối, chỉ giao tuyến Tổng Giám đốc | Không xử lý hồ sơ riêng của Chủ tịch |
| Hai Admin | Mở cùng hồ sơ rồi lần lượt lưu | Lần thứ hai cần tải lại, không ghi đè bản mới |

## Mã nguồn và API

- app/access.tsx, app/access.css và app/rights.ts cung cấp màn hình và quyền dùng trong giao diện. api/catalog.ts lưu ma trận. api/policy.ts xác định quyền, kiểm tra phạm vi. api/access.ts xác thực, ghi dữ liệu, thu hồi phiên và lưu lịch sử.
- GET /api/admin/access trả danh mục, mặc định và mức cấp được phép theo vai trò. GET /api/admin/access/{id} trả trạng thái, phiên bản, quyền hiệu lực và lịch sử theo quyền. POST /api/admin/access/{id} thay thế cấu hình của một người, yêu cầu đầy đủ dữ liệu hiện có. Không gửi mật khẩu. Dùng cookie phiên đăng nhập.
- Ví dụ cấp quyền cho một nhân viên và thu hồi riêng quyền xóa công việc. Thay revision bằng giá trị mới đọc.

```json
{"role":"EMPLOYEE","scope":"","routes":[],"rights":{"work.remove":"0"},"reason":"Giới hạn quyền xóa trong kỳ đối soát","revision":0}
```

- Mức 0 là thu hồi, P cá nhân, R liên quan, D đơn vị, A toàn hệ thống, Y cho phép, H chủ trì, O người đăng ký, L phân công, U ủy quyền, B rảnh/bận, I người được mời, F theo quyền xem. Bỏ khóa khỏi rights để dùng mặc định. API trả 400 khi mức cấp không hợp lệ, 403 khi thiếu quyền hoặc tự sửa, 409 khi phiên bản cũ.
- API bổ sung GET /api/busy/{id}?day=YYYY-MM-DD chỉ trả giờ bắt đầu và kết thúc. POST /api/admin/users/{id}/reset gửi mã đặt lại qua Mailpit local. Không hiển thị mật khẩu hoặc mã trong bảng quyền.
