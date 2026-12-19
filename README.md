# Ôn tập các môn — bản web đồng bộ online

Giao diện giống hệt không gian **Ôn tập các môn** (trắng–xanh phong cách phòng thi, thanh tiêu đề trắng hết khung hình, logo tròn, thanh nút đáy điện thoại), cộng thêm đồng bộ online cho bạn bè cùng mở một địa chỉ web.

Đã mở 2 môn:
- **Hóa học** cuối kì 1, 6 bài: Mục 1 đề thi demo theo ma trận 18 trắc nghiệm / 4 đúng sai / 6 trả lời ngắn, 45 phút, thang 10; Mục 2 ôn theo bài tích chọn bài/phần.
- **Sinh học** cuối kì I, 40 câu trắc nghiệm: chọn làm 10 câu/15 phút, 20 câu/30 phút hoặc cả 40 câu/45 phút (câu 3 đáp án C theo cô dặn, câu 37 đáp án B).

Tính năng online ở trang chủ: nhập tên hiển thị (không mật khẩu), danh sách đang online, bảng thành tích chung top 1/2/3 (lọc theo môn/mục), lịch sử làm bài chung của mọi người (lọc theo người/môn/mục), bấm tên để xem lịch sử của người đó, bấm **Xem quá trình** để xem chi tiết từng câu và dòng thời gian chọn/đổi đáp án. Nộp bài xong điểm tự đồng bộ lên máy chủ.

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
