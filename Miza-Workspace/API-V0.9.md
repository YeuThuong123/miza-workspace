# Miza Workspace · API V0.9

Swagger ở /api/docs trên cổng API. Dùng cổng được ghi trong .env hoặc .env.review. Tất cả đường dẫn bên dưới có tiền tố /api. Mọi thao tác nghiệp vụ dùng cookie access, refresh. POST dùng application/json, không nhận actor từ payload. Bản local đặt cookie cho đường dẫn /api. Không lưu token vào mã nguồn.

## Cấu trúc

| Tệp | Trách nhiệm |
|---|---|
| app/page.tsx | Menu, điều hướng liên kết trong email, tuần làm việc và chuông |
| app/meetings.tsx | Đăng ký, phản hồi, chủ trì, điểm danh |
| app/operations.tsx và app/operations.css | Hàng chờ điều phối, lịch sử gửi, thông báo và báo cáo |
| api/meetings.ts và api/live.ts | Nghiệp vụ cuộc họp, quyền của chủ trì, kiểm soát xung đột |
| api/operations.ts | Điều phối, quyền trên từng hồ sơ, chốt, truy vấn báo cáo |
| api/delivery.ts và api/worker.ts | Ghi thông báo trong giao dịch, xử lý hàng đợi SMTP lưu ở PostgreSQL. BullMQ và Redis dùng cho trạng thái worker |
| prisma/migrations/007_operations | Bổ sung Notice, Review, thông tin điều phối, phản hồi và xác nhận diễn ra. Phân tuyến lại các lịch đang chờ từ phiên bản cũ |
| api/demo.ts, compose.review.yaml, scripts/review.ps1 | Khởi tạo và chạy môi trường nghiệm thu riêng |

## Phân quyền

- DIRECT_CHAIR cho Chủ tịch yêu cầu trực tiếp. PROXY cho đầu mối tạo thay và xử lý lịch ưu tiên. Khi tạo thay, cần một tài khoản có quyền DIRECT_CHAIR còn hoạt động. Nếu có nhiều người, chọn đúng một người trong thành phần. Hệ thống lưu requesterId và ownerId riêng.
- CEO điều phối Tổng Giám đốc. CHAIR điều phối Chủ tịch. Cả hai lãnh đạo cùng được mời thì CEO xử lý trước và CHAIR chốt cuối. Chọn lại giờ sau bước duyệt đầu sẽ yêu cầu duyệt lại.
- COORDINATE cho KHĐH kiểm tra và phát hành lời mời sau khi người bắt buộc hết trùng giờ. Không tự rút phản hồi của người khác.
- PERSONAL chỉ có hiệu lực cho ADMIN được cấp quyền này. Chỉ nhóm này được tra cứu báo cáo cá nhân khác. Không tự cấp quyền cho bản thân.
- Danh mục chức vụ quyết định lịch nào cần điều phối. Không dùng tên chức vụ để tự cấp quyền ưu tiên. Tạo đủ đầu mối trước khi thử nghiệm.

## Cuộc họp

| Phương thức | Đường dẫn | Hành vi |
|---|---|---|
| GET | /meetings | Hồ sơ do mình đăng ký hoặc được mời |
| GET | /meetings/inbox | Lời mời còn hạn chưa phản hồi |
| POST | /meetings | Tạo hoặc sửa. Có thể truyền priority và urgentReason để yêu cầu ưu tiên |
| POST | /meetings/{id}/reply | revision, reply bằng ACCEPTED hoặc DECLINED. Khi từ chối, reason bắt buộc, tối đa 500 ký tự. Chỉ rút xác nhận đã nhận trước giờ bắt đầu |
| POST | /meetings/{id}/live | action, personId, reason. Hành động invite, present, absent, supplement, explain hoặc close. supplement thêm người có mặt sau giờ kết thúc, trước khi chốt |
| POST | /meetings/{id}/cancel | revision, reason. Người đăng ký hủy khi lịch chưa bắt đầu |
| GET | /ops/queue | Hàng chờ theo quyền. free và conflicts biểu diễn giờ trống và bận, không trả nội dung lịch cá nhân |
| POST | /ops/decision/{id} | Ghi quyết định trên hồ sơ |
| GET | /ops/history/{id} | Người đăng ký hoặc chủ trì xem lịch sử và 100 lượt thông báo gần đây theo phạm vi |
| GET | /ops/notices | 100 thông báo mới nhất và tổng chưa đọc của tài khoản hiện tại |
| POST | /ops/read/{id} | Đánh dấu một thông báo đã đọc. Dùng all để đánh dấu tất cả. Body {} |
| GET | /ops/report?from=2026-12-01&to=2026-12-31 | Theo ngày diễn ra, bao gồm hai đầu ngày theo giờ Việt Nam. Tối đa 366 ngày. person tùy chọn theo quyền |

Ví dụ gửi lại lời mời. Luôn dùng mã người nhận và revision thực tế.

```json
{"action":"resend","revision":0,"note":"","person":"minh","start":"","choices":"{}"}
```

Mọi quyết định gửi đủ sáu trường. choices là chuỗi JSON ánh xạ mỗi mã xung đột và phiên bản dạng id@revision tới keep hoặc cancel. Khi thay đổi dữ liệu, tải lại trước khi xử lý. Với room trùng, không cho phép keep. Không cho phép cancel khi lịch liên quan đã bắt đầu. Không tự xóa lịch chưa có quyết định.

| action | Điều kiện |
|---|---|
| approve | Duyệt hoặc chốt theo tuyến. Khi xử lý lịch trùng ưu tiên phải nhập note và choices |
| reschedule | start là một giá trị ISO từ free. Chưa phát hành lời mời |
| return, reject | Nhập note làm lý do |
| note | Ghi trao đổi khi hồ sơ đang chờ |
| escalate | Người đăng ký gửi KHĐH khi có thành viên bắt buộc bị chặn |
| release | KHĐH kiểm tra lại và phát hành cho người đã hết trùng |
| resend | person là tài khoản đã nhận lời mời. Giới hạn mỗi phút cho từng người và cuộc họp. Không xóa phản hồi |
| occurred | Chủ trì hoặc người đăng ký xác nhận cuộc họp đã diễn ra sau giờ kết thúc, độc lập với chốt điểm danh |

## Vận hành

Lỗi 400 khi dữ liệu chưa hợp lệ, 401 khi phiên hết hạn, 403 khi thiếu quyền, 409 khi bản ghi thay đổi hoặc giao giờ. Các mốc ISO trả về dùng UTC, giao diện hiển thị giờ Việt Nam. Khung giờ liền nhau không trùng.

Định kỳ 4 giây worker lấy tối đa 20 thông báo đủ điều kiện, dùng thời điểm nhận việc để tránh gửi đồng thời. Gửi tối đa 4 lần, thời gian chờ tăng dần. SENT nghĩa là SMTP đã nhận, không chứng minh người nhận đã đọc. Thông báo cũ chưa gửi có thể bị thay thế khi sửa hoặc hủy lịch. Cấu hình local chỉ dùng Mailpit. Không triển khai môi trường demo ra Internet.

Chuyển về bản trước cần phục hồi cả mã cũ và bản sao database trước nâng cấp vào môi trường riêng. Không hạ phiên bản bằng cách xóa bảng hoặc volume đang có dữ liệu.

## V0.9.2

- api/deadline.ts cập nhật có điều kiện các lời mời PENDING đã phát hành. Worker rà soát mỗi 4 giây và API đồng bộ khi đọc. POST /api/meetings/{id}/reply trả 409 từ giờ bắt đầu, trừ lời mời thêm trong cuộc họp có hạn đến giờ kết thúc.
- api/live.ts xử lý POST /api/meetings/{id}/live với {"action":"explain","personId":"minh","reason":"Đi công tác"}. Chỉ tài khoản có quyền meeting.read, thuộc danh sách và đã được đánh dấu vắng mới được cập nhật lý do của chính mình. Kể cả sau chốt, thao tác này giữ nguyên người điểm danh và thời điểm ghi nhận. Thành công trả 201. Dữ liệu sai trả 400, sai quyền trả 403.
- GET /api/meetings trả attendance[].absenceReason. GET /api/ops/report trả actual, reason và absenceReason cho từng người theo quyền report.attend. Khi vắng và chưa giải trình riêng, báo cáo dùng lý do từ chối. Khi đổi kết quả sang có mặt, lý do vắng riêng được xóa, phản hồi lời mời giữ nguyên.
- app/meetings.tsx chứa biểu mẫu và danh sách. app/operations.tsx dùng chung dữ liệu cho bảng, CSV và bản in. Thông báo gửi qua bảng Notice và hàng đợi email cấu hình sẵn. Không gửi nội dung lý do trong email.

## V0.9.3

- api/policy.ts xác định quyền từ hồ sơ tài khoản ở máy chủ. Danh sách 57 quyền cố định ưu tiên hơn cấu hình riêng của admin@miza.vn còn vai trò ADMIN, đã xác thực và không bị khóa. Khi đổi vai trò, mức đặc biệt hết hiệu lực. Các điều kiện sở hữu, lời mời, chủ trì và thời hạn vẫn áp dụng.
- GET /api/admin/access/{id} trả fullAdmin, effective và grants. app/access.tsx hiển thị quyền thực tế. Không thể ghi đè từng quyền khi chế độ toàn quyền đang bật.
- api/delivery.ts bổ sung tài khoản vào danh sách nhận thông báo điều phối mới. POST /api/meetings hỗ trợ onBehalf kiểu boolean cho lịch ưu tiên. Để đăng ký thay, chọn đúng một người có quyền DIRECT_CHAIR trong danh sách mời. Nếu bỏ chọn, quản trị viên đứng tên trực tiếp.

## V0.9.4

- api/meetings.ts lưu link mặc định cho cuộc họp trực tiếp tại phòng đã cấu hình. api/join.ts kiểm tra trạng thái lịch, quyền meeting.read và attendance.join, quan hệ với cuộc họp và URL hợp lệ. Lịch cũ chưa kết thúc thiếu link được tra theo phòng. Không thay đổi cấu trúc dữ liệu.
- GET /api/meetings, /api/meetings/inbox, /api/overview và /api/ops/notices trả trường link kiểu string hoặc null trên từng mục. editLink ở chi tiết phục vụ người đăng ký sửa lịch. Không gửi cấu hình phòng trong hộp lời mời.
- app/meet-link.tsx hiển thị đường dẫn ở lời mời, thông báo và chi tiết. api/delivery.ts chỉ đưa link vào email mới cho người đủ quyền khi cuộc họp chưa kết thúc.

## V0.9.5

Các đường dẫn sau dùng tiền tố /api. Swagger có mô tả kiểu dữ liệu DTO.

| Phương thức | Đường dẫn | Quyền và dữ liệu |
|---|---|---|
| GET | /profile/name | Phiên hiện tại, trả về latest |
| POST | /profile/name | name từ 1 đến 120 ký tự, mỗi tài khoản chỉ có một yêu cầu chờ |
| GET | /admin/names | admin.users, danh sách chờ duyệt |
| POST | /admin/names/{id} | admin.users, status APPROVED hoặc REJECTED, note là chuỗi tối đa 500 ký tự, bắt buộc có nội dung khi từ chối |
| POST | /auth/password | current, password, confirm. Thành công thu hồi mọi phiên |
| POST | /admin/users/{id}/default-password | admin.password và thêm admin.assign nếu đích là Admin. Body {} |
| POST | /auth/login | Với mật khẩu tạm trả changeRequired=true và gửi mã nếu chưa có mã còn hạn. Không cấp phiên. Dùng /auth/reset với email, code, password, confirm |

api/profile.ts xử lý yêu cầu đổi tên, phê duyệt và đặt lại mật khẩu mặc định. api/auth.ts xử lý đổi mật khẩu và mã một lần. app/profile.tsx hiển thị hồ sơ và danh sách duyệt. app/page.tsx mở nhanh biểu mẫu app/meetings.tsx. Migration 010_profile tạo quan hệ người gửi và người duyệt, chỉ mục duy nhất cho yêu cầu đang chờ và cờ buộc đổi mật khẩu. Nhật ký quản trị chỉ lưu loại hành động và định danh.

## V0.9.6

GET /api/overview trả thêm theme. POST /api/profile/theme yêu cầu phiên hợp lệ, nhận {"theme":"christmas"} hoặc {"theme":"miza"} và trả lại giá trị đã lưu. Tài khoản nhận diện từ phiên đăng nhập. Mã không hợp lệ trả 400. Migration 011_theme thêm cột Account.theme và ràng buộc giá trị. api/profile.ts xử lý cập nhật, app/theme.tsx chứa bộ chọn và logo, app/theme.css chứa màu sắc và bố cục. public/noel.svg và public/snow.svg là minh họa tĩnh chạy ngoại tuyến.

## V0.9.7

POST /api/admin/access/{id} cho phép role ADMIN với routes gồm CEO, CHAIR, COORDINATE. Quyền coord.* của Admin thường nhận L (theo tuyến) hoặc 0 (thu hồi). API kiểm tra quyền admin.assign, phiên bản hồ sơ và lý do. GET /api/ops/queue lọc theo tuyến, hồ sơ BOTH yêu cầu CEO trước CHAIR. api/catalog.ts và api/policy.ts định nghĩa quyền, api/access.ts lưu phân công, api/delivery.ts lọc người nhận thông báo, app/access.tsx hiển thị lựa chọn, api/admin-routes.ts hỗ trợ Admin duy nhất qua Docker local.

## V0.9.8 · Thay thế phân hệ điều phối cũ

- api/catalog.ts, api/access.ts, api/policy.ts và app/access.tsx bổ sung CHAIR_ASSISTANT. COORDINATOR có thể nhận priority.proxy, priority.keep, priority.cancel mức U. Không còn routes CEO, CHAIR, COORDINATE. Khi lưu gửi routes rỗng.
- GET /api/meetings/chairs trả người có vai trò CHAIRMAN đang hoạt động cho người tạo thay. POST /api/meetings dùng priority=true, urgentReason và requesterId khi được ủy quyền. Chủ tịch trực tiếp được xác định từ phiên. api/meetings.ts lưu người thực hiện ở ownerId, thời điểm requestedAt và lịch sử Review.
- GET /api/ops/queue chỉ trả đề nghị ưu tiên chờ chốt. api/operations.ts tính lại lịch trùng khi chốt bằng giao dịch Serializable. POST /api/ops/decision/{id} giữ cấu trúc revision, action, note, person, start, choices. Dùng action external với note mô tả tham chiếu lịch ngoài. Dùng approve với choices là chuỗi JSON ánh xạ khóa mãLịch@revision hoặc ext:mãReview tới {"action":"keep","note":"Chỉ đạo của Chủ tịch"}. Các phương án khác là cancel cho lịch tương lai hoặc confirmed cho lịch ngoài và lịch đã bắt đầu. Thiếu kết quả hoặc lịch thay đổi sẽ chặn phát hành. Không còn escalate và release.
- GET /api/ops/priority-log hiển thị nhật ký và trạng thái gửi thông báo cho tài khoản có quyền. app/operations.tsx cung cấp màn hình rà soát và nhật ký. api/delivery.ts liên kết thông báo hủy với yêu cầu ưu tiên qua Notice.priorityId. Migration 013_priority cập nhật ràng buộc vai trò và xử lý hồ sơ cũ.

## V0.9.9

- api/meetings.ts và app/meetings.tsx đồng bộ người yêu cầu họp ưu tiên với danh sách mời khi tạo thay. Chủ tịch tự đăng ký được ghi nhận ở dòng chủ sở hữu. api/operations.ts và app/operations.tsx hiển thị dòng này ở báo cáo chi tiết, không cộng vào số khách được mời.
- POST /api/meetings/{id}/live nhận {"action":"finish","personId":"","reason":""}. api/live.ts khóa dòng cuộc họp và kiểm tra chủ trì có meeting.read và attendance.occurred. Trả 403 khi thiếu quyền, 409 khi chưa bắt đầu hoặc đã kết thúc. Lưu plannedEnd và thay end bằng thời điểm xác nhận, gửi thông báo, giữ liên kết phòng và lịch sử. Không tự chốt điểm danh.
- GET /api/rooms?day=YYYY-MM-DD trả now theo giờ máy chủ, rooms[].current cho lượt sử dụng đang diễn ra hoặc null, slots cho ngày tra cứu. api/schedule.ts dùng khoảng nửa mở bao gồm giờ bắt đầu và loại trừ giờ kết thúc. app/schedule.tsx tách trạng thái hiện tại khỏi bộ lọc thời gian. Không cần tác vụ xóa lịch phòng.
