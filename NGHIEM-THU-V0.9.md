# V0.9.1 · Phân quyền chức năng

Đọc [PHAN-QUYEN.md](PHAN-QUYEN.md) để nâng cấp, kiểm tra quyền và thử các vai trò. Bản này áp dụng migration 008_access sau 007_operations. Các hướng dẫn V0.9 dưới đây mô tả phiên bản nền.

# Nghiệm thu Miza Workspace V0.9

## Bắt đầu trên Windows

1. Mở Docker Desktop, chọn Linux containers. Giải nén ZIP vào thư mục riêng. Dùng VS Code mở thư mục chứa compose.yaml. Cần Internet khi Docker tải image và cài thư viện lần đầu.
2. Nhấp đúp **10-NGHIEM-THU.bat**. Không cần cài Node, Redis hay PostgreSQL trên Windows. Nếu chạy trong PowerShell của VS Code, dùng `.\10-NGHIEM-THU.bat`.
3. Đợi khi cửa sổ hiện địa chỉ, tài khoản và mật khẩu. Cổng mặc định là http://localhost:3900, Mailpit là http://localhost:8900. Nếu cổng bận lần đầu, dùng địa chỉ thực tế được in ra. Đừng đóng cửa sổ trước khi lưu mật khẩu. Mở cửa sổ thường và ẩn danh để dùng hai tài khoản độc lập.
4. Dùng **11-DUNG-NGHIEM-THU.bat** để dừng. Chạy lại tệp 10 sẽ giữ dữ liệu. Không xóa .env.review. Các giờ mẫu được tính ở lần tạo dữ liệu đầu, không tự thay đổi khi khởi động lại.
5. Bản nghiệm thu dùng Compose project miza-review09 và volume miza_review09_pg16. Tệp 10 và 11 không thao tác trên volume miza_workspace_pg16. Chỉ dùng dữ liệu giả. Mật khẩu chung của chín tài khoản được tạo ngẫu nhiên trên máy, lưu tại DEMO_PASSWORD trong .env.review. Không gửi tệp này cho người khác, không công khai môi trường nghiệm thu. Nếu chạy song song bản cũ, giữ localhost cho bản demo và 127.0.0.1 cho bản chính để tách cookie.

Để cập nhật dữ liệu V0.5.2 thật, đọc HUONG-DAN.md. Không dùng dữ liệu mẫu để thay thế dữ liệu cũ.

## Tài khoản có sẵn

| Email | Vai trò thử nghiệm |
|---|---|
| lan@miza.test | Đăng ký và chủ trì các cuộc họp mẫu |
| minh@miza.test | Người được mời, có hai lịch cá nhân liên tiếp |
| an@miza.test | Người tham dự và khách mời bổ sung |
| assistant@miza.test | Đầu mối điều phối lịch Tổng Giám đốc |
| secretary@miza.test | Đầu mối Chủ tịch, tạo thay mặt Chủ tịch |
| chair@miza.test | Chủ tịch, có quyền yêu cầu trực tiếp |
| ceo@miza.test | Tổng Giám đốc, nhận lời mời sau khi chốt |
| plan@miza.test | KHĐH xử lý thành phần bắt buộc bị trùng lịch |
| admin@miza.test | Quản trị và xem dữ liệu lịch cá nhân theo quyền riêng |

## 12 tình huống cần đối chiếu

| STT | Thao tác | Kết quả cần thấy |
|---|---|---|
| 1 | Lan mở Cuộc họp → Tôi chủ trì, chọn Họp đang diễn ra. Minh mở cùng lịch bằng tài khoản riêng. | Minh tự điểm danh. Lan thấy kết quả khi dữ liệu làm mới. Lịch này kéo dài đến 55 phút sau lần tạo dữ liệu đầu. |
| 2 | Lan chọn Mời thêm → An trong lúc họp. | An có lời mời mới và dòng Bổ sung tại cuộc họp. Không tự đánh dấu có mặt. Không thể mời hai lần. |
| 3 | Lan mở Kiểm tra chốt điểm danh, chọn Xác nhận đã diễn ra, đánh dấu từng người và chốt. | Dấu Đã diễn ra độc lập với chốt điểm danh. Sửa sau chốt cần lý do. Có thể bổ sung người thực tế trước khi chốt, không gửi lời mời hồi tố. |
| 4 | Minh mở Lịch làm việc ngày kế tiếp, tạo thêm công việc bằng Lưu và thêm tiếp. | Giữ nguyên ngày. Mỗi công việc có mã riêng, sửa hoặc xóa một mục không làm mất các mục còn lại. |
| 5 | Lan đăng ký cuộc họp mới ngày tương lai, mời Minh và An, chỉ định Minh chủ trì. | Bản ghi Vừa lưu ở đầu danh sách của Lan. Minh thấy trong Tôi chủ trì. An thấy chuông và Lời mời họp, kể cả cuộc họp ở tuần khác. |
| 6 | An từ chối, thử bỏ trống lý do rồi nhập lý do. Minh xác nhận. Lan gửi lại một lời mời, sau đó đổi giờ. | Lý do bắt buộc. Gửi lại giữ phản hồi. Đổi giờ cần xác nhận lại. Xem lịch sử email và hộp Mailpit. |
| 7 | Assistant mở Điều phối lãnh đạo, chọn Kế hoạch hai lãnh đạo, duyệt bước đầu. Secretary mở cùng menu và chốt. | Trước bước cuối chưa phát hành lời mời, chưa giữ phòng. Sau chốt, cả hai lãnh đạo nhận được lịch. |
| 8 | Lan tạo yêu cầu mới có Tổng Giám đốc, Assistant chọn Cần bổ sung và nhập lý do. Lan sửa, gửi lại. | Giữ mã cuộc họp, lưu vết xử lý. Có thể thử từ chối có lý do trên một hồ sơ khác. |
| 9 | Chair mở Ưu tiên Chủ tịch → Kiểm tra lịch trùng, xem giờ bận của Minh. | Không lộ nội dung lịch riêng. Chưa xử lý thì không chốt được. Thử giữ theo chỉ đạo hoặc hủy có ghi chú trên lịch mẫu. Kiểm tra thông báo ở Minh. Hủy là thao tác có hiệu lực thực sự trên dữ liệu đang dùng. |
| 10 | Minh nhận Giao ban · chờ phản hồi. Lan tạo cuộc họp trực tuyến khác cùng giờ, đặt Minh bắt buộc và thêm An. Chọn Gửi KHĐH xử lý trùng lịch. Minh rút xác nhận cũ trước giờ họp có lý do. Plan kiểm tra và gửi lại. | Chỉ người bị trùng chưa nhận lịch mới. Sau xử lý, Minh nhận lời mời đề nghị mới. |
| 11 | Admin thêm phòng và lưu liên kết Google Meet do bạn tạo. Lan chọn họp Kết hợp, để trống liên kết riêng và chọn phòng này. | Lấy link của phòng tại thời điểm lưu. Thử đặt cùng phòng trùng giờ bị chặn. Hủy trước giờ bắt đầu giải phóng phòng. |
| 12 | Lan và admin xem Báo cáo. Admin chọn người khác, lọc ngày, xuất CSV hoặc In / PDF. | Chọn khoảng bao trùm ngày mẫu, có thể nằm ở tháng liền kề. Cuộc họp tính một lần. Chưa chốt không tính vắng. Tài khoản thường chỉ xem dữ liệu trong phạm vi của mình. |

Nếu giờ mẫu đã qua, tạo lịch tương lai để thử lại. Kiểm tra múi giờ máy tính. Giờ ứng dụng là giờ Việt Nam. Để thử điểm danh nhanh, đặt giờ bắt đầu sau hiện tại vài phút và giờ kết thúc sau đó vài phút.

## Giới hạn bản nghiệm thu

- Chỉ mở cổng trên máy local. Không truy cập trực tiếp từ điện thoại qua 4G/5G. Chưa cấu hình tên miền, TLS hoặc hạ tầng production.
- SMTP gửi vào Mailpit. Email không đến hộp thư doanh nghiệp. Không có SMS hoặc push hệ điều hành. Tab đang hoạt động làm mới lời mời khoảng 5 giây và trung tâm thông báo khoảng 15 giây.
- Link Meet do người dùng tạo. Tham gia và quyền quản trị trong Google Meet độc lập với Miza. Điểm danh là thao tác trên Miza.
- Lịch ngoài hệ thống cần đầu mối tự xử lý và ghi chú. Không đồng bộ Google Calendar, Outlook, Teams. Miza không tự hủy lịch đang diễn ra. Gợi ý giờ xét 7 ngày từ ngày đề nghị, theo bước 30 phút trong khoảng 08–18 giờ. Dùng gợi ý hoặc trả lại để chọn giờ khác.
- Bộ lọc công ty, ban hỗ trợ tìm người để xem báo cáo từng cá nhân, chưa tổng hợp đa công ty. Xuất CSV có BOM để mở trong Excel. In / PDF dùng trình duyệt.
- Báo cáo chưa phải chứng từ đã ký số. Chưa nghiệm thu tải thực tế, chưa kiểm thử Jest hoặc Playwright của V1.0.

## Khi gặp lỗi

Trong VS Code tại thư mục dự án, kiểm tra dịch vụ bản mẫu bằng hai lệnh dưới đây. Không gửi mật khẩu, tệp môi trường hoặc cookie kèm nhật ký.

```powershell
docker compose -p miza-review09 --env-file .env.review -f compose.review.yaml ps
docker compose -p miza-review09 --env-file .env.review -f compose.review.yaml logs --tail 80 api worker web
```

Khi ghi nhận lỗi, lưu lại tên menu, vai trò, giờ họp, trạng thái hiển thị và bước cuối trước khi lỗi xảy ra.
