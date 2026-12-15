# V0.9.9

Bổ sung Chủ tịch vào danh sách điểm danh, trạng thái phòng theo giờ máy chủ và thao tác trả phòng sớm. Migration 014_room_attendance.

# V0.9.8

Bỏ Điều phối lãnh đạo, thêm vai trò Trợ lý Chủ tịch. Rà soát lịch, lưu quyết định từng xung đột và theo dõi thông báo. Đọc HUONG-DAN.md trước khi nâng cấp.

# V0.9.7

Bổ sung tuyến điều phối cho Admin, cập nhật bảng quyền, thông báo theo bước duyệt và tài khoản nghiệm thu. Xem PHAN-QUYEN.md.

# V0.9.6

Thêm chủ đề Miza và Giáng sinh, chọn giao diện theo tài khoản, nhận diện đỏ #ED1C24, xanh #2E3192 và trắng.

# V0.9.5

Đổi mật khẩu, duyệt tên hiển thị, đặt lại mật khẩu tạm và mở nhanh biểu mẫu họp từ Tổng quan. Migration 010_profile.

# V0.9.4

Sửa lỗi bỏ qua link Google Meet khi đăng ký họp trực tiếp. Thêm nút vào họp, hiển thị URL, sao chép đường dẫn và đưa link vào lời mời.

# V0.9.3

Cấp 57 quyền đang hỗ trợ cho admin@miza.vn trong vai trò Admin. Bổ sung lựa chọn đăng ký thay Chủ tịch. Xem PHAN-QUYEN.md.

# V0.9.2

Thêm ô từ chối bắt buộc, tự xử lý lời mời quá hạn, thông báo điểm danh, lý do vắng mặt cá nhân và hai cột lý do trong báo cáo. Xem HUONG-DAN.md trước khi cập nhật.

# V0.9.1 · Phân quyền chức năng

Đọc [PHAN-QUYEN.md](PHAN-QUYEN.md) để nâng cấp, kiểm tra quyền và thử các vai trò. Bản này áp dụng migration 008_access sau 007_operations. Các hướng dẫn V0.9 dưới đây mô tả phiên bản nền.

# V0.9.0 · Gói tích hợp nghiệm thu

- V0.6 · Điều phối Chủ tịch và Tổng Giám đốc, hai bước duyệt, tìm giờ trống, yêu cầu bổ sung và giải quyết xung đột ưu tiên. KHĐH phát hành lại khi hết trùng.
- V0.7 · Chuông, lịch sử theo người nhận, email local Mailpit, thử lại, gửi lại, bắt buộc lý do từ chối.
- V0.8 · Xác nhận đã diễn ra, bổ sung người thực tế, báo cáo theo người, thành phần và nơi làm việc. Xuất CSV và in.
- V0.9 · Mở các menu, liên kết từ email, tách môi trường nghiệm thu, 9 tài khoản mẫu. Migration 007_operations tích hợp cả bốn giai đoạn. Không cần cài từng bản trung gian.

# 0.5.2
- Ghim cuộc họp vừa lưu, thêm danh sách Tôi chủ trì và Tôi đăng ký. Gợi ý giờ tương lai.
- Chuông thông báo theo tài khoản và hộp thư không giới hạn tuần. Xác nhận hoặc từ chối, kiểm tra giao giờ khi xác nhận.
- Hiển thị kết quả phát hành và phản hồi. Không thay đổi schema V0.5.1.

# 0.5.1
- Link Google Meet theo phòng hoặc theo cuộc họp. Có thể chỉ định người chủ trì.
- Tự điểm danh, mời bổ sung khi đang họp, chốt danh sách sau giờ kết thúc và ghi nhật ký chỉnh sửa.
- Migration 006_live bổ sung dữ liệu cho V0.5. Lịch cũ mặc định người đăng ký là chủ trì.

# 0.5.0
- Thêm nhiều công việc trong ngày, lưu liên tiếp và chuyển kế hoạch sang đăng ký họp.
- Đăng ký họp trực tiếp, trực tuyến, kết hợp. Chọn thành phần bắt buộc, xem lời mời trong ứng dụng, sửa và hủy trước giờ họp.
- Migration 005_meetings giữ dữ liệu cũ, bổ sung trạng thái chờ điều phối, kiểm tra phòng và người đã nhận lịch trùng.

# 0.4.0
- Thêm lịch tuần và chỉnh sửa công việc cá nhân, người đi cùng, trạng thái thực hiện và quyền tra cứu.
- Tra cứu phòng trống, giữ, đổi và trả phòng. Quản trị cơ sở, vị trí và trạng thái phòng.
- Thêm migration 004_schedule, kiểm tra trùng giờ tại PostgreSQL và bảo vệ thay đổi đồng thời.
- Tổng quan tuần hiển thị các mục cùng giờ theo danh sách trong ngày.

# 0.3.1
- Hiện lối vào Quản trị với hướng dẫn theo tình trạng tài khoản. Giữ kiểm tra quyền ở API.
- Thanh bên cuộn được, thao tác người dùng hiển thị trên màn hình nhỏ, chỉ rõ chức năng theo phiên bản.
- Giữ trang quản trị khi mở hộp thoại, lọc đúng mục cá nhân từ thẻ thống kê.
- Cập nhật định kỳ quyền sau đăng nhập, hiển thị phiên bản đang chạy.

# 0.3.0
- Quản trị người dùng, phân quyền, khóa và mở khóa, ghi nhật ký thay đổi.
- Chuẩn hóa danh mục tổ chức và liên kết dữ liệu đăng ký cũ qua migration 003_admin.
- Thêm 09-CAP-QUYEN-ADMIN.bat để chỉ định quản trị viên đầu tiên.

# 0.2.0
- Đăng ký hai bước, kích hoạt email, gửi lại mã, đăng nhập, đăng xuất, quên và đặt lại mật khẩu.
- JWT, refresh token, giới hạn yêu cầu, bảo vệ lịch từng tài khoản. Thêm Mailpit cho local.
- Nâng cấp từ V0.1 qua migration 002_auth, giữ lịch và volume cũ.

# 0.1.0
- Tổng quan Desktop và Mobile, lịch mẫu, API, PostgreSQL, Redis, worker và bộ chạy Windows.
