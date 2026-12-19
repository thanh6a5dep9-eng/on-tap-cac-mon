# Ôn tập các môn — bản web đồng bộ online

Giao diện giống hệt không gian **Ôn tập các môn** (trắng–xanh phong cách phòng thi, thanh tiêu đề trắng hết khung hình, logo tròn, thanh nút đáy điện thoại), cộng thêm đồng bộ online cho bạn bè cùng mở một địa chỉ web.

Đã mở 2 môn:
- **Hóa học** cuối kì 1, 6 bài: Mục 1 đề thi demo theo ma trận 18 trắc nghiệm / 4 đúng sai / 6 trả lời ngắn, 45 phút, thang 10; Mục 2 ôn theo bài tích chọn bài/phần.
- **Sinh học** cuối kì I, 40 câu trắc nghiệm: chọn làm 10 câu/15 phút, 20 câu/30 phút hoặc cả 40 câu/45 phút (câu 3 đáp án C theo cô dặn, câu 37 đáp án B).

Tính năng online ở trang chủ: nhập tên hiển thị (không mật khẩu), danh sách đang online, bảng thành tích chung top 1/2/3 (lọc theo môn/mục), **Lịch sử của bạn** (chỉ của riêng từng người, lọc theo môn/mục), bấm **Xem quá trình** để xem chi tiết từng câu và dòng thời gian chọn/đổi đáp án của chính mình. Nộp bài xong điểm tự đồng bộ lên máy chủ.

## Chạy thử trên Windows
1. Cài Node.js từ https://nodejs.org (nếu chưa có).
2. Bấm đúp `CHAY-TAT-CA.bat`.
3. Trình duyệt mở `http://localhost:3000`. Nhập tên hiển thị ở mục "Bạn bè cùng ôn online" rồi vào môn Hóa học hoặc Sinh học.

## Chia sẻ cho bạn bè
- Cùng Wi-Fi/LAN: gửi địa chỉ dòng "Chia sẻ trong mạng LAN" hiện trong cửa sổ server, ví dụ `http://192.168.1.10:3000`. Máy của Huynh phải đang chạy server.
- Ngoài mạng: triển khai thư mục này lên một dịch vụ host Node.js công khai (Render, Railway, Fly.io, VPS...). Lệnh chạy: `npm start` hoặc `node server.js`. Server tự đọc biến môi trường `PORT` do host cấp. Sau khi triển khai, gửi link công khai cho bạn bè; mọi người mở cùng link sẽ thấy online, xếp hạng và lịch sử chung đồng bộ gần thời gian thực.

## Dữ liệu
- Lịch sử lần làm và thành tích: server tự tạo `data/db.json`. Sao lưu bằng cách chép file này. Lưu ý một số host miễn phí xóa dữ liệu khi khởi động lại; muốn giữ lâu dài hãy dùng ổ đĩa bền (persistent disk/volume) của host và sao lưu `data/db.json` định kỳ.
- Câu hỏi Hóa/Sinh đã nhúng sẵn trong trang; `data/questions.json` là ngân hàng Hóa dự phòng.
- Trạng thái online lưu trong bộ nhớ server, tự hết hạn sau khoảng 30 giây không hoạt động.
- Lịch sử riêng trên trình duyệt từng người vẫn hoạt động như trong không gian; bản ghi nộp bài đồng thời được gửi lên máy chủ cho bảng xếp hạng/lịch sử chung.

## Lưu ý
- Người dùng chỉ nhập tên hiển thị, không có mật khẩu. Ai có link cũng vào được, xem được lịch sử chung và ghi tên tùy ý; chỉ chia sẻ link cho người Huynh muốn.
- Không chứa khóa bí mật nào trong gói này.

## Đăng nhập Google (không bắt buộc, khách vẫn dùng được)
Web hỗ trợ nút **Đăng nhập bằng Google** ở mục "Bạn bè cùng ôn online". Ai không đăng nhập vẫn dùng bình thường với tên khách tự nhập; thành tích khách hiện nhãn **Khách**, thành tích Google hiện nhãn **Google** và gom theo tài khoản Google. Web không lưu mật khẩu hay email, chỉ lưu mã tài khoản Google (sub), tên và ảnh đại diện để hiển thị/xếp hạng.

Muốn bật nút Google cần một **OAuth Client ID** (không phải khóa bí mật) và đặt vào biến môi trường `GOOGLE_CLIENT_ID`:
1. Vào https://console.cloud.google.com, tạo hoặc chọn một project.
2. Vào **APIs & Services → OAuth consent screen**, chọn External, điền tên ứng dụng (ví dụ: Ôn tập các môn) và email liên hệ, lưu lại.
3. Vào **APIs & Services → Credentials → Create credentials → OAuth client ID**, Application type chọn **Web application**.
4. Ở **Authorized JavaScript origins** thêm cả hai địa chỉ: `https://on-tap-cac-mon.onrender.com` và `http://localhost:3000`.
5. Bấm Create, chép **Client ID** (dạng `xxxx.apps.googleusercontent.com`).
6. Trên Render: mở dịch vụ `on-tap-cac-mon` → **Environment** → Add Environment Variable, Key là `GOOGLE_CLIENT_ID`, Value dán Client ID vừa chép → Save Changes, chờ web triển khai lại.
7. Chạy thử trên máy mình: đặt biến môi trường `GOOGLE_CLIENT_ID` bằng Client ID đó rồi chạy `node server.js`, mở `http://localhost:3000`.

Chưa đặt `GOOGLE_CLIENT_ID` thì nút Google ẩn, trang ghi chú chưa cấu hình và khách vẫn ôn/nộp bài/xếp hạng bình thường.

## Admin sửa đáp án (lưu bền trên GitHub)
Trang admin ở `/admin.html` (ví dụ https://on-tap-cac-mon.onrender.com/admin.html): chỉ tài khoản Google có email trong `ADMIN_EMAILS` mới vào được. Admin tìm câu theo chữ/môn/phần, sửa nội dung câu, phương án/ý và đáp án, bấm **Lưu cập nhật** là web học sinh tải lại trang sẽ thấy bản mới; bản sửa được commit vào `data/overrides.json` trong kho GitHub `thanh6a5dep9-eng/on-tap-cac-mon` nên không mất khi Render khởi động lại. Bấm **Bỏ bản sửa** để về đáp án gốc.

Cấu hình một lần trên Render (dịch vụ `on-tap-cac-mon` → **Environment**):
1. `ADMIN_EMAILS`: email Google của admin, nhiều email cách nhau dấu phẩy.
2. `GITHUB_TOKEN`: fine-grained personal access token của GitHub — vào GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token; Repository access chọn **Only select repositories** → `on-tap-cac-mon`; Permissions → Repository permissions → **Contents: Read and write**; tạo token rồi dán thẳng vào Render Environment. **Không gửi token vào chat**, không ghi token vào code.
3. Đã có sẵn `GOOGLE_CLIENT_ID` từ phần đăng nhập Google. Save Changes, chờ triển khai lại, mở `/admin.html` đăng nhập thử.

Chưa đặt đủ 3 biến trên thì trang admin báo chưa cấu hình, web học sinh vẫn chạy bình thường.


## Riêng tư lịch sử làm bài

- Lịch sử chỉ hiện của riêng từng người, chặn ở máy chủ: Google theo phiên đăng nhập máy chủ cấp, khách theo mã thiết bị ngẫu nhiên lưu trên trình duyệt.
- Xếp hạng chung và danh sách online vẫn công khai tên + điểm cao nhất; không bấm tên người khác để xem lịch sử được nữa.
- Lần làm cũ không có mã thiết bị/tài khoản Google không hiện trong lịch sử của ai, vẫn tính xếp hạng.
