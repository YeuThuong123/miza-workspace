# V0.9.3 · Quyền của admin@miza.vn

Bản này áp dụng trên hệ thống chính có tài khoản admin@miza.vn. Không đổi mật khẩu, không tạo thêm tài khoản và không thay đổi dữ liệu phân quyền cũ. Không có migration mới.

1. Sao lưu bằng 06-SAO-LUU.bat. Chạy 03-DUNG-HE-THONG.bat.
2. Chép đè nội dung thư mục Miza-Workspace vào thư mục hiện tại. Giữ .env, .env.review nếu có và thư mục backups.
3. Mở Docker Desktop, chạy 05-CAP-NHAT.bat. Đăng xuất rồi đăng nhập lại bằng tài khoản admin@miza.vn.
4. Vào Quản trị → Phân quyền và chọn tài khoản của mình. Kiểm tra thông báo “Toàn quyền trên các chức năng đã triển khai”, các mục Điều phối lãnh đạo, Ưu tiên Chủ tịch và bộ lọc nhân viên trong Báo cáo.

Quyền đặc biệt chỉ có hiệu lực khi tài khoản đã xác thực, đang hoạt động và có vai trò Admin. Khi cài mới, cần xác thực tài khoản và cấp vai trò Admin theo quy trình hiện có. Bộ dữ liệu nghiệm thu riêng dùng admin@miza.test, không được nâng quyền.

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
