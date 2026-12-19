# Đưa web Ôn tập các môn lên Render miễn phí

Kết quả: có link dạng https://on-tap-cac-mon.onrender.com để gửi bạn bè.
Lưu ý gói free: web ngủ sau khoảng 15 phút không ai vào, người vào đầu tiên chờ khoảng 1 phút để web thức dậy. Dữ liệu lịch sử/xếp hạng lưu trong file trên host free có thể mất khi host khởi động lại hoặc triển khai lại.

## Bước 1: Tạo kho chứa code trên GitHub
1. Vào github.com, đăng nhập hoặc tạo tài khoản.
2. Bấm dấu + ở góc phải, chọn New repository.
3. Repository name nhập: on-tap-cac-mon
4. Chọn Public, bấm Create repository.
5. Bấm uploading an existing file.
6. Giải nén file on-tap-cac-mon-online.zip, kéo thả toàn bộ file và thư mục bên trong vào trang upload: server.js, package.json, render.yaml, public, data, README.md, CHAY-TAT-CA.bat, HUONG-DAN-DUA-LEN-RENDER.md.
7. Bấm Commit changes.

## Bước 2: Tạo web trên Render
1. Vào render.com, bấm Get Started, chọn đăng nhập bằng GitHub.
2. Cho phép Render truy cập GitHub khi được hỏi.
3. Trong Dashboard bấm New +, chọn Web Service.
4. Chọn kho on-tap-cac-mon, bấm Connect.
5. Điền:
   - Name: on-tap-cac-mon
   - Runtime: Node
   - Build Command: npm install
   - Start Command: npm start
   - Instance Type: Free
6. Bấm Create Web Service và chờ trạng thái Live.
7. Link web nằm ở trên cùng trang dịch vụ, dạng https://on-tap-cac-mon.onrender.com. Gửi link này cho bạn bè.

## Nếu lỗi
- Chụp màn hình lỗi hoặc dòng log đỏ gửi lại để được chỉ đúng chỗ sửa.
- Không gửi mật khẩu GitHub/Render vào chat.

## Bật đăng nhập Google (tùy chọn, không đăng nhập vẫn là khách)
1. Vào https://console.cloud.google.com, tạo hoặc chọn một project.
2. Vào **APIs & Services → OAuth consent screen**, chọn External, điền tên ứng dụng (ví dụ: Ôn tập các môn) và email liên hệ, lưu lại.
3. Vào **APIs & Services → Credentials → Create credentials → OAuth client ID**, Application type chọn **Web application**.
4. Ở **Authorized JavaScript origins** thêm: `https://on-tap-cac-mon.onrender.com` và `http://localhost:3000`.
5. Bấm Create, chép **Client ID** (dạng `xxxx.apps.googleusercontent.com`). Client ID không phải khóa bí mật.
6. Trên Render mở dịch vụ `on-tap-cac-mon` → **Environment** → Add Environment Variable: Key `GOOGLE_CLIENT_ID`, Value dán Client ID → Save Changes, chờ triển khai lại xong là nút "Đăng nhập bằng Google" hiện ở trang chủ.
7. Không đặt biến này thì web vẫn chạy, mọi người dùng tên khách như trước.

## Bật Admin sửa đáp án (lưu bền)
1. Mở trang admin: https://on-tap-cac-mon.onrender.com/admin.html — chỉ email Google trong `ADMIN_EMAILS` mới vào được.
2. Trên Render → dịch vụ `on-tap-cac-mon` → **Environment**, thêm:
   - `ADMIN_EMAILS`: email Google của Huynh (nhiều email cách nhau dấu phẩy).
   - `GITHUB_TOKEN`: token GitHub fine-grained chỉ cho kho `on-tap-cac-mon`, quyền **Contents: Read and write** (GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token → Only select repositories → `on-tap-cac-mon`).
3. Dán token thẳng vào Render, **không gửi token vào chat**. Save Changes, chờ Live rồi mở `/admin.html` đăng nhập.
4. Từ nay sửa đáp án ngay trong admin: tìm câu → sửa → Lưu cập nhật. Bản sửa tự commit vào `data/overrides.json` trên GitHub, Render khởi động lại không mất.
