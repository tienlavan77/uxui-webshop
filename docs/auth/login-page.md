# Kế hoạch trang đăng nhập

## Phạm vi

Tạo trang đăng nhập tối giản, chỉ có logo và form. Tài liệu này là kế hoạch
trước khi code; chưa triển khai trang hoặc endpoint đăng nhập.

## Route và điều hướng

- Route giao diện: `/login`, dùng chung cho user và admin.
- Dùng path thật, không dùng hash route như `/#/login`.
- Khi mở trực tiếp hoặc reload `/login`, Rust phục vụ trang đăng nhập. Trong
  môi trường Vite, dùng entry hiện tại để router UI hiển thị trang này.
- Khi điều hướng nội bộ đến `/login`, router client đổi view bằng History API.
- Khi vào trang cần đăng nhập, chuyển đến `/login?next=<path>`; ví dụ
  `/login?next=%2Fadmin` hoặc `/login?next=%2Fcheckout`.
- Sau đăng nhập thành công, chuyển về `next` hợp lệ; nếu không có thì về `/`.
- Chỉ chấp nhận `next` là đường dẫn nội bộ cùng origin; từ chối URL ngoài,
  protocol-relative URL và đường dẫn đăng nhập tự lặp. Nếu không hợp lệ, về `/`.
- Đăng nhập không đồng nghĩa có quyền admin. Backend webshop kiểm tra quyền
  cho mọi API quản trị; UI xử lý `403` bằng thông báo không có quyền.
- Khi đã có session hợp lệ, không yêu cầu đăng nhập lại; điều hướng về đích
  hợp lệ. Không xác định trạng thái đăng nhập bằng token ở client.
- Route đăng nhập chưa được cài đặt trong router hiện tại. Cần thêm và kiểm
  tra cả deep link, reload, back/forward khi triển khai.

## Bố cục

- Một vùng nội dung căn giữa, chiều rộng form khoảng 360–400px.
- Logo Webshop phía trên; dùng wordmark/code-native cho đến khi có logo chính thức.
- Form phía dưới, có tiêu đề “Đăng nhập”, label tài khoản, label mật khẩu,
  nút “Đăng nhập” và vùng thông báo lỗi.
- Không thêm menu, banner, footer, đăng ký hoặc quên mật khẩu ngoài phạm vi.
- Responsive: padding đủ trên mobile, không tràn ở chiều rộng 320px.
- Dùng Tailwind CSS v4 và semantic tokens hiện có, tương thích sáng/tối.

## Component và file dự kiến

```text
ui/src/
├── app/
│   └── router.js                    # Route và History API, khi cần bổ sung
├── shared/
│   └── brand-logo.js                # Logo dùng chung
└── modules/auth/
    ├── components/
    │   └── login-form.js            # Trường nhập, submit, trạng thái và lỗi
    ├── login-page.js                # Ghép logo và form, bố cục trang
    └── index.js                     # API công khai của module auth
```

- `createBrandLogo()` trả native DOM element, không phụ thuộc auth/API.
- `createLoginForm({ onSubmit })` dùng input/button từ `@lib`, nhận callback
  bất đồng bộ và có cleanup cho event listener, request đang chờ nếu có.
- `createLoginPage({ onLogin })` ghép logo/form, không chứa URL upstream hoặc token.
- Controller chỉ thêm khi cần lifecycle; giữ factory function đơn giản.
- `main.js` khởi tạo theme/router và mount trang; không chứa toàn bộ form.
- Không đưa nghiệp vụ đăng nhập vào thư viện `ui/lib/`.

## Trường nhập và khả năng truy cập

- Tài khoản: text input, `autocomplete="username"`, bắt buộc. Chưa ép email
  vì cần xác minh webshop dùng username, email hay số điện thoại.
- Mật khẩu: password input, `autocomplete="current-password"`, bắt buộc.
- Label liên kết bằng `for`/`id`; lỗi trường dùng `aria-invalid` và
  `aria-describedby` khi phù hợp.
- Cho phép password manager và paste; không tự sửa hoặc trim mật khẩu.
- Submit bằng nút hoặc Enter; thứ tự Tab tự nhiên, focus rõ ràng.
- Lỗi toàn form có vùng thông báo accessible; không chỉ phân biệt bằng màu.

## Trạng thái form

1. Ban đầu: trường trống, không báo lỗi trước khi người dùng tương tác.
2. Thiếu dữ liệu: validation bắt buộc, không gửi request, đưa focus vào trường lỗi.
3. Đang gửi: ngăn submit trùng, nút hiển thị “Đang đăng nhập…”, có `aria-busy`.
4. Sai thông tin: báo lỗi dễ hiểu từ kết quả đã chuẩn hóa, cho phép thử lại.
5. Lỗi mạng/server: thông báo có thể thử lại; không giả định tài khoản sai.
6. Thành công: server đã đặt cookie session; router chuyển về đích hợp lệ.
7. Trang bị hủy hoặc rời route: cleanup listener; phản hồi cũ không được cập
   nhật view hoặc điều hướng ngoài ý muốn.

## Kết nối server

Luồng đã thống nhất:

```text
Form → Rust UI server → API đăng nhập backend webshop
                         ↓ thành công
          Rust lưu token trong session Redis
                         ↓
          Cookie session ID HttpOnly → browser
```

- Endpoint phía UI dự kiến: `POST /api/auth/login`; đây là đề xuất, cần xác
  minh mapping và hợp đồng request/response trước khi triển khai tích hợp.
- Webshop tự xác thực tài khoản; Rust chỉ chuyển tiếp, tạo session và lọc phản hồi.
- Không gọi webshop trực tiếp từ browser, không trả token xuống UI và không
  lưu mật khẩu/token trong browser storage hoặc log.
- Form dùng callback trước khi có API; không giả lập đăng nhập thành công.
- Khi nối API, HTTP client gọi cùng origin với cookie, áp dụng bảo vệ CSRF
  theo thiết kế server, gồm kiểm soát nguồn request đăng nhập.
- Thông báo lỗi hiển thị dạng text, không render HTML lỗi upstream.

## HTML, session và route admin

- `/login` là trang user có thể mở trực tiếp; có thể sinh HTML chung theo cơ
  chế template của Rust khi triển khai render server.
- HTML dùng chung chỉ chứa form trống và giao diện; không nhúng tài khoản,
  mật khẩu, token, session ID hay thông báo lỗi riêng của một người.
- Khi JavaScript hoạt động, gắn tương tác lên DOM có sẵn; tránh tạo hai form
  hoặc thay toàn bộ nội dung server render gây nháy giao diện.
- Admin vẫn là SPA tại `/admin/*`, không sinh HTML theo từng màn hình admin.

## Thứ tự triển khai

1. Thêm logo, form và page component bằng DOM factories và component `@lib`.
2. Mount `/login` qua router; bổ sung điều hướng `next` nội bộ an toàn.
3. Hoàn thiện validation, loading, lỗi và cleanup; chưa mock thành công.
4. Xác minh API webshop, triển khai Rust session/proxy rồi nối callback thật.
5. Khi triển khai HTML server: thêm template login dùng cùng styles và hook JS.

## Tiêu chí nghiệm thu

- Trang chỉ gồm logo và form; mobile/desktop không tràn nội dung.
- Mở trực tiếp/reload `/login` được; route nội bộ và back/forward hoạt động.
- Label, Tab, Enter, focus, password manager hoạt động đúng.
- Trường trống không gửi request; submit liên tiếp chỉ có một request.
- Phân biệt lỗi thông tin đăng nhập và lỗi kết nối; loading kết thúc đúng.
- `next` không cho chuyển sang website ngoài hoặc tạo vòng lặp đăng nhập.
- Không lộ token/mật khẩu trong HTML, storage, URL hoặc log.
- Chạy `npm run build`; chạy test liên quan cho validation, điều hướng và
  trạng thái bất đồng bộ khi các hành vi này được triển khai.

## Cập nhật triển khai: kết nối backend theo tài liệu webshop

- Đã thêm History router, kiểm tra `/api/me`, chuyển `/admin` chưa có session
  sang `/login?next=...` và lọc đích `next` nội bộ.
- Form đã nối `POST /api/auth/login` cùng origin qua Rust. Session hợp lệ tự
  bỏ qua trang login; thành công chuyển đến đích, logout quay về login.
- Rust chuyển `username/password` đến webshop, giữ cặp token trong Redis,
  trả cookie HttpOnly, tự refresh có khóa và thu hồi session khi logout.
- Vite proxy `/api` đến Rust. Cần chạy Redis và cấu hình môi trường theo
  `server/README.md` để dùng thật; không có mock đăng nhập thành công.
- HTML template/hydration và nội dung user dựng sẵn vẫn chưa triển khai.
