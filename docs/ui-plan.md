# Kế hoạch UI webshop

## 1. Mục tiêu và phạm vi

Xây dựng giao diện webshop và một server Rust phục vụ UI, giữ session người
dùng và chuyển tiếp request đến backend webshop đang chạy.

Backend webshop hiện có tiếp tục chịu trách nhiệm xác thực tài khoản, phân
quyền và toàn bộ nghiệp vụ. Server Rust phía UI không viết lại các chức năng đó.
Với bài viết công khai, Rust còn render template UI và lưu trang HTML hoàn chỉnh vào kho `app/pages/`.

Token truy cập webshop được giữ ở server, không trả về JavaScript của browser
và không lưu trong localStorage hoặc sessionStorage.

## 2. Kiến trúc đã thống nhất

```text
Browser — JavaScript + Tailwind CSS
    │
    │ Request /api/* + cookie session ID
    ▼
Rust UI server
    ├── Phục vụ giao diện đã build
    ├── Tạo, kiểm tra và xóa session
    ├── Đọc token người dùng từ Redis
    └── Chuyển tiếp request bằng token sang backend webshop
                │
                ▼
        Backend webshop hiện có
        Xác thực, phân quyền, nghiệp vụ và dữ liệu

Rust UI server ↔ Redis: session và token của từng người dùng
```

Server Rust phía UI là một process riêng với backend webshop hiện có. Vai trò
của process này chỉ là phục vụ UI, giữ session và làm cầu nối API.

Browser gọi Rust UI server; server này gọi backend webshop thay cho browser.
Trong production, phục vụ UI và `/api/*` cùng origin.

## 3. Luồng đăng nhập

1. Browser gửi thông tin đăng nhập đến Rust UI server qua HTTPS.
2. Rust chuyển thông tin đến API đăng nhập mà webshop đã cung cấp.
3. Nếu webshop xác thực thành công, Rust lấy token và thông tin người dùng
   từ phản hồi, tạo session trong Redis.
4. Rust trả cookie chứa session ID ngẫu nhiên cho browser. Cookie dùng
   `HttpOnly`, `Secure` khi chạy HTTPS và `SameSite` phù hợp.
5. Chỉ trả thông tin người dùng cần cho giao diện; không chuyển token trong
   body hoặc header phản hồi về browser.
6. Nếu webshop từ chối đăng nhập, Rust trả lỗi phù hợp cho client và không
   tạo session.

Rust UI server không tự đối chiếu mật khẩu, không lưu mật khẩu và không tạo
cơ chế xác thực tài khoản riêng. Không ghi mật khẩu, token hoặc session ID
vào log.

## 4. Luồng gọi API sau đăng nhập

1. Browser gọi `/api/*`; browser tự gửi cookie session.
2. Rust đọc session ID và tìm session tương ứng trong Redis.
3. Nếu session hợp lệ, Rust lấy token của đúng người dùng, gắn token vào
   request rồi gọi backend webshop.
4. Rust trả dữ liệu và trạng thái phản hồi cần thiết cho client, loại bỏ
   token và các thông tin xác thực phía upstream.
5. Nếu session thiếu, hết hạn hoặc bị hủy, trả `401` để UI yêu cầu đăng nhập.

Backend webshop vẫn kiểm tra quyền truy cập bằng token của người dùng.
Server UI không triển khai lại nghiệp vụ sản phẩm, giỏ hàng hoặc thanh toán.

Proxy chỉ gọi địa chỉ backend webshop được cấu hình, không nhận URL đích tùy
ý từ client. Chỉ chuyển tiếp các route, phương thức và header được cho phép;
không chuyển cookie session UI sang webshop. Đặt timeout và giới hạn request
phù hợp, xử lý lỗi kết nối upstream rõ ràng.

Vì browser xác thực qua cookie, các request thay đổi dữ liệu cần bảo vệ CSRF;
không xem `HttpOnly` là biện pháp chống CSRF.

## 5. Session và đăng xuất

- Session lưu trong Redis, không lưu vào database SQL.
- Browser chỉ giữ session ID dạng opaque trong cookie `HttpOnly`.
- Redis lưu token, thông tin người dùng tối thiểu và thời hạn của session.
- Tạo session ID mới sau mỗi lần đăng nhập thành công và đặt TTL.
- Nếu webshop có refresh token, server UI xử lý việc làm mới theo hợp đồng
  API thực tế; token mới tiếp tục nằm ở server.
- Khi webshop xác nhận token không còn hợp lệ và không thể làm mới, hủy
  session và yêu cầu đăng nhập lại.
- Khi đăng xuất, Rust gọi API đăng xuất webshop bằng thông tin xác thực
  tương ứng, xóa session Redis và xóa cookie. Phiên phía UI vẫn phải được
  hủy khi lời gọi đăng xuất upstream gặp lỗi.
- Khi Redis không khả dụng, không cho request vượt qua bước kiểm tra session;
  trả lỗi dịch vụ phù hợp.

## 6. Công nghệ

| Phần | Công nghệ |
| --- | --- |
| UI | JavaScript thuần, ES Modules, native DOM |
| Component | Factory Functions, dùng chung qua alias `@lib` |
| CSS | Tailwind CSS v4, semantic design tokens, sáng/tối |
| Dev và build UI | Vite |
| Server UI | Rust, Axum, Tokio |
| Gọi API webshop | reqwest |
| Session và token | Redis |

Chọn thư viện quản lý session và Redis adapter tương thích khi triển khai;
ưu tiên cơ chế session có sẵn thay vì tự viết xử lý bảo mật cookie/session.

## 7. Cấu trúc UI đã chốt

```text
ui/
├── app/
│   ├── index.html             # HTML entry point
│   ├── public/                # Ảnh và file tĩnh
│   └── templates/             # Template trang HTML render bởi Rust
├── src/                       # Code giao diện webshop
│   ├── main.js                # Khởi động ứng dụng
│   ├── app/                   # Router và thiết lập ứng dụng
│   ├── modules/               # Module giao diện theo tính năng
│   ├── shared/                # Header, footer và phần dùng chung
│   ├── services/              # HTTP client gọi Rust UI server
│   └── styles/                # CSS riêng của webshop
├── lib/
│   ├── components/
│   ├── core/
│   ├── styles/
│   └── index.js
├── package.json               # Một package chung cho UI và lib
├── package-lock.json
├── vite.config.js
└── node_modules/              # Dependencies và cache tập trung
```

Các thư mục chức năng trong `src/` được tạo dần khi cần; hiện chưa triển khai
đầy đủ cấu trúc đề xuất này. Giữ `src/` ngoài `app/` theo quyết định đã chốt.

Không dùng package riêng cho `lib/`, không dùng npm Workspaces và không có
trang docs/playground riêng. Component dùng Tailwind và token chung; không
chứa nghiệp vụ của webshop.

```js
import { createButton } from "@lib";
import "@lib/styles/index.css";
```

Ảnh đặt tại `app/public/images/banner.jpg` được browser truy cập qua
`/images/banner.jpg`, không có `public` trong URL.

Module UI có thể gồm `auth`, `products`, `cart`, `checkout`, `account` theo
nhu cầu màn hình. Các module này tổ chức hiển thị và tương tác; nghiệp vụ vẫn
thuộc backend webshop. Module giao tiếp qua API công khai, tránh import vào
chi tiết riêng của nhau.

## 8. Cấu trúc Rust UI server dự kiến

Đề xuất đặt server tại `server/`, cạnh `ui/` để phân biệt với backend webshop
đã tồn tại:

```text
server/
├── Cargo.toml
└── src/
    ├── main.rs
    ├── app.rs                 # Khởi tạo state, router và middleware
    ├── config.rs              # Upstream URL, Redis và cấu hình cookie
    └── modules/
        ├── auth/              # Chuyển tiếp đăng nhập/đăng xuất, tạo/hủy phiên
        ├── session/           # Redis session và kiểm tra phiên
        └── proxy/             # Chuyển tiếp API bằng token người dùng
```

Đây là cấu trúc dự kiến, chưa tạo mã Rust. Các module có ranh giới và API công
khai rõ ràng; không chia cơ học thành nhiều file khi chưa cần.

`auth` chỉ điều phối API xác thực của webshop và session phía UI. Không có
module nghiệp vụ `products`, `cart`, `checkout` trong Rust UI server.

## 9. Phát triển và triển khai

### Khi phát triển

- Chạy Vite để phục vụ `app/index.html` và code trong `ui/src/`.
- Chạy Rust UI server và Redis.
- Cấu hình Vite proxy `/api/*` sang Rust UI server để browser gọi cùng origin.
- Rust UI server gọi backend webshop đang chạy.
- Cấu hình cookie phù hợp môi trường HTTP local hoặc HTTPS; không áp cấu hình
  local thiếu `Secure` vào production.

```bash
npm ci
npm run dev -- --host 0.0.0.0
```

### Khi triển khai

```bash
npm run build
```

- Vite tạo bản build tại `ui/dist/`, bao gồm file trong `app/public/`.
- Rust UI server phục vụ file tĩnh từ `ui/dist/` và nhận request `/api/*`.
- Route bài viết do Rust phục vụ từ kho HTML `app/pages/` xử lý trước. Chỉ fallback về `index.html`
  cho route giao diện dùng router phía client; không áp dụng cho bài viết bị
  thiếu, `/api/*` hoặc file tĩnh bị thiếu.
- Production chạy Rust UI server, Redis và backend webshop; không chạy Vite.

## 10. Thứ tự thực hiện

1. Kiểm tra hợp đồng API webshop: đăng nhập, đăng xuất, token, thông tin người
   dùng, lỗi xác thực, cơ chế làm mới và các endpoint cần chuyển tiếp.
2. Tạo khung Rust UI server theo module, cấu hình môi trường và kết nối Redis.
3. Hoàn thiện luồng đăng nhập → session Redis → cookie; sau đó đăng xuất và
   hết hạn session.
4. Triển khai proxy có kiểm tra session và gắn token của từng người dùng.
5. Cấu hình Vite proxy khi phát triển và Rust phục vụ bản build khi triển khai.
6. Xây dựng router, layout dùng chung và các module giao diện trong `ui/src/`.
7. Kiểm tra luồng thực tế: đăng nhập đúng/sai, phiên hết hạn, đăng xuất,
   nhiều người dùng, upstream lỗi và token không bị lộ về browser.

## 11. Thông tin cần xác minh trước khi code server

- Địa chỉ và hợp đồng API backend webshop, tên trường request/response.
- Cách gửi token: loại token và header mà webshop yêu cầu.
- Thời hạn token, có refresh token hay không và hành vi API đăng xuất.
- Đường dẫn API được phép proxy; API nào công khai, API nào cần session.
- Cấu hình Redis, thời hạn session và domain triển khai.

Tài liệu này ghi lại phương án đã thống nhất; Rust UI server và kết nối API
webshop chưa được triển khai.

## 12. Sinh và lưu trang HTML hoàn chỉnh — đã chốt

### Phân biệt kho HTML và cache

Rust phía UI chịu trách nhiệm lấy dữ liệu bài viết từ webshop, render giao
diện UI và lưu thành file HTML hoàn chỉnh. Các file là bản trang đã sinh,
được lưu lâu dài trong `app/pages/`, không phải cache tạm thời.

Cache chỉ là lớp tăng tốc đọc/trả dữ liệu, có thể xóa hoặc xây dựng lại mà
không làm mất các file HTML trong kho trang. Redis session vẫn có vai trò
riêng, không phải nơi lưu chính các trang HTML.

### Cấu trúc lưu trữ

```text
frontend/
├── app/
│   ├── pages/                 # Kho HTML đã sinh, giữ qua restart/deploy
│   │   └── articles/
│       ├── bai-viet-a.html
│       └── bai-viet-b.html
├── ui/
│   │   ├── index.html
│   │   ├── public/
│   │   └── templates/
│   ├── src/
│   └── lib/
└── server/                    # Rust phía UI
```

`app/pages/` nằm trong thư mục `app/`, cạnh `ui/`. Đây là kho trang HTML
được Rust phía UI sinh và phục vụ.
Không đặt kho trang trong `ui/dist/`, `ui/cache/` hay `/var/cache/`.
Cấu hình vị trí bằng `HTML_PAGES_DIR` (mặc định trỏ tới `app/pages/`); đường dẫn được resolve rõ ràng khi
khởi động server, không phụ thuộc thư mục làm việc ngẫu nhiên của process.

File sinh ra không commit vào Git. Production phải giữ kho trang qua build,
restart và deploy; Docker dùng persistent volume nếu cần. Khi chạy nhiều
instance, dùng kho chung hoặc cơ chế đồng bộ phiên bản trang trên mọi instance.

### Giao diện và tài nguyên

- Dùng MiniJinja trong Rust để ghép template UI với dữ liệu từ webshop.
- Template nằm tại `app/templates/`: layout chung, header, footer, bài viết.
- Các route user cần SEO nhận HTML đầy đủ nội dung chính ngay trong phản hồi
  đầu tiên, không cần JavaScript gọi API rồi dựng bài viết. Admin không dùng
  cơ chế HTML sinh theo từng trang.
- CSS Tailwind và JavaScript vẫn build bằng Vite. Tailwind quét cả template;
  Vite build manifest cung cấp đường dẫn CSS/JS có hash cho Rust.
- Component native DOM trong `ui/lib/` không tự chạy trên Rust. Template dựng
  HTML ban đầu; JavaScript gắn tương tác vào DOM và tải phần cá nhân hóa riêng.
- Dùng chung design tokens, styles và quy ước UI giữa template và component JS.
- Deploy template, manifest và assets đồng bộ. Giữ assets được các trang HTML
  đang phục vụ tham chiếu cho đến khi các trang đó được sinh lại thành công.

### Luồng sinh và phục vụ trang

```text
Webshop cung cấp dữ liệu bài viết công khai
    → Rust phía UI ghép template + dữ liệu + assets
    → Lưu HTML hoàn chỉnh vào app/pages/articles/

Browser yêu cầu /bai-viet/{slug}
    → Rust xác định trang được phép công khai
    → Đọc file HTML tương ứng từ app/pages/
    → Trả HTML cho browser
    → Có thể dùng cache để tăng tốc việc đọc/trả file
```

Nếu bài viết hợp lệ nhưng chưa có file hoặc bản đã sinh cần cập nhật, Rust
lấy dữ liệu và sinh lại trang. Kho trang không dùng TTL để tự xóa như cache;
việc sinh lại dựa trên phiên bản nội dung và giao diện.

Bài viết không tồn tại hoặc đã gỡ trả đúng `404`/`410` theo hợp đồng API.
Không ghi lỗi upstream thành một trang HTML thành công. Khi upstream lỗi,
chỉ phục vụ bản đã lưu nếu vẫn xác nhận được nội dung đó được phép công khai.

Trang gồm title, description, canonical URL và metadata chia sẻ phù hợp.
Module Rust `pages/` phụ trách render và lưu/phục vụ file; bổ sung lớp cache
riêng khi cần. Đây là logic trình bày, không triển khai lại nghiệp vụ bài viết.

### Cập nhật, độ bền và an toàn nội dung

- Sinh trang khi xuất bản/cập nhật bài viết; có thể sinh bổ sung ở request đầu
  tiên nếu chưa có file. Cơ chế thông báo từ webshop cần xác minh theo API.
- Khi bài viết thay đổi: sinh lại trang và vô hiệu hóa cache liên quan.
- Khi giao diện hoặc assets thay đổi: sinh lại các trang bị ảnh hưởng và
  vô hiệu hóa cache; quản lý phiên bản nội dung/UI để nhận biết bản cần cập nhật.
- Khi bài viết bị gỡ hoặc chuyển riêng tư: ngừng phục vụ, xóa/vô hiệu hóa bản
  HTML công khai và mọi cache liên quan. Phải có cơ chế đồng bộ trạng thái này.
- Ghi file nguyên tử để tránh trả file đang ghi dở; điều phối các request hoặc
  tác vụ cùng sinh một trang. Xử lý lỗi ghi đĩa và giữ bản hợp lệ khi phù hợp.
- Tạo đường dẫn từ ID/slug đã chuẩn hóa, ngăn path traversal và va chạm tên;
  xét ngôn ngữ/site nếu hệ thống hỗ trợ nhiều phiên bản nội dung.
- Chỉ sinh kho HTML dùng chung từ bài viết được xác nhận công khai. Nếu API
  đọc bài viết yêu cầu token từng người dùng, cần xác minh luồng lấy nội dung
  công khai, không dùng dữ liệu riêng của một người để sinh trang dùng chung.
- Không ghi token, session ID, tài khoản hoặc giỏ hàng vào HTML công khai.
  Phần cá nhân hóa tải riêng qua API có kiểm tra session.
- Escape dữ liệu template mặc định; làm sạch rich text/HTML từ API theo chính
  sách cho phép trước khi render.
- Có thể dùng RAM cache hoặc HTTP cache để tăng tốc. Chính sách cache phải
  đồng bộ với cập nhật/gỡ bài viết; xóa cache không được xóa kho `app/pages/`.

### Kiểm tra trước khi triển khai

Kiểm tra HTML user khi tắt JavaScript, SPA admin khi reload deep link, metadata
SEO, assets sau build, sinh lại khi đổi giao diện/bài viết, gỡ bài hoặc đổi quyền
truy cập, chuyển trang không reload, nhiều request đồng thời, restart/deploy giữ
nguyên kho trang, và cách ly nội dung riêng.

Phần sinh trang, kho HTML và lớp cache mới nằm trong kế hoạch, chưa viết code.

## 13. Khung Rust UI server đã tạo

Khung ban đầu nằm tại `server/`: Axum phục vụ bản build UI và endpoint
`/health`. Session Redis, render template và proxy API sẽ được triển khai sau
khi chốt hợp đồng API webshop.

## 14. Hai khu vực giao diện — đã chốt

UI có hai khu vực với cách phục vụ khác nhau:

| Khu vực | Lần mở đầu hoặc reload | Các lần chuyển trang trong cùng phiên |
| --- | --- | --- |
| `/admin/*` | Tải một app shell SPA; không sinh và không lưu file HTML cho từng trang quản trị | SPA dùng History API, thay đổi view trên client và gọi `/api/*` khi cần |
| Trang người dùng (`/`, bài viết, sản phẩm, giỏ hàng, checkout...) | Rust trả HTML hoàn chỉnh đã sinh trong `app/pages/` hoặc sinh trang rồi lưu vào đó | JavaScript tiếp quản link nội bộ và điều hướng SPA, không tải lại toàn bộ document |

### Khu vực quản trị

- Admin là một SPA độc lập về route và state UI.
- Không render SSR/HTML file cho từng màn hình admin và không đưa nội dung
  quản trị vào kho `app/pages/`.
- Rust chỉ phục vụ app shell admin, assets build và API proxy có session.
- Quyền quản trị vẫn do backend webshop kiểm tra bằng token người dùng; UI
  server không tự quyết định quyền nghiệp vụ.
- Khi truy cập trực tiếp hoặc reload `/admin/...`, Rust trả đúng app shell
  admin để router client khôi phục route. Route `/api/*` và asset thiếu không
  được fallback thành HTML.

### Khu vực người dùng

- Các route công khai cần SEO và tải đầu tiên nhanh, như bài viết và trang
  sản phẩm, có HTML hoàn chỉnh trong `app/pages/`.
- HTML đã sinh chứa nội dung chính, metadata SEO và các điểm mount/hook cần
  cho JavaScript. Trang vẫn đọc được khi JavaScript tắt.
- Sau khi JavaScript khởi động, client gắn sự kiện điều hướng nội bộ bằng
  History API. Link ngoài, tải file, thay đổi origin và các trường hợp không
  an toàn vẫn dùng navigation bình thường.
- Khi SPA điều hướng sang trang người dùng khác, client gọi endpoint dữ liệu
  cần thiết hoặc endpoint page được thiết kế cho navigation, cập nhật vùng
  nội dung và metadata, rồi `history.pushState`/`replaceState`; không tạo
  document reload.
- Khi người dùng reload, mở URL trực tiếp hoặc vào từ công cụ tìm kiếm, Rust
  lại phục vụ HTML file tương ứng trong `app/pages/`. Vì vậy luồng SPA không
  làm mất lợi ích SEO và deep link.
- Phần cá nhân hóa như trạng thái đăng nhập, giỏ hàng và thông tin tài khoản
  tải sau bằng API proxy có session; không ghi vào HTML dùng chung.

### Phân tách build và route

Có thể dùng một bundle chung nếu router và điểm khởi động giữ ranh giới rõ,
nhưng admin và user phải có route/module entry riêng. Nếu bundle chung làm
ảnh hưởng tải trang công khai, tách bundle admin để không tải code quản trị
khi người dùng chỉ đọc/mua hàng.

Rust cần phân loại route theo thứ tự:

1. `/api/*`: session/proxy API, không trả HTML.
2. `/admin/*`: app shell SPA admin, không đọc `app/pages/`.
3. Route user: đọc/sinh HTML trong `app/pages/`, rồi để client tiếp quản các
   lần điều hướng nội bộ.
4. Asset hoặc file tĩnh: trả file tương ứng; thiếu thì trả `404`.

### Kiểm tra bắt buộc

- Mở trực tiếp và reload `/admin/dashboard` vẫn vào đúng SPA admin.
- Mở trực tiếp `/bai-viet/slug` nhận HTML có nội dung và metadata khi tắt JS.
- Từ bài viết chuyển sang sản phẩm/giỏ hàng không reload document khi JS hoạt
  động bình thường.
- Back/forward của browser khôi phục đúng view và metadata.
- Route user không tồn tại trả `404`/`410`, không trả app shell admin.
- Token, session ID và dữ liệu riêng không xuất hiện trong HTML đã sinh.

## 15. Tiến độ kết nối API webshop

Đã triển khai Rust modules `auth`, `session`, `proxy` theo hợp đồng trong
`docs/webshop-backend/`: login, Redis session, refresh rotation có khóa, logout,
proxy method/path allowlist và same-origin write checks. Browser không nhận token.
Route user công khai được chuyển tiếp không dùng token người dùng; route private
kiểm tra session và để webshop quyết định quyền. UI router và form đã nối API;
Vite chuyển `/api` đến Rust port 3030. Cấu hình và lệnh chạy: `server/README.md`.

Đã có admin shell/SPA và các widget minh họa; chưa triển khai CRUD UI đầy đủ,
HTML template/hydration hoặc sinh kho `app/pages/`. Backend không có hợp đồng
inbox/notice/cart hoàn chỉnh nên không suy diễn API cho các tính năng đó.

Các trang danh sách admin Sản phẩm, Đơn hàng, Tài khoản (`/api/admin/users`)
và Bài viết đã đọc API phân trang qua proxy; hồ sơ đọc từ `/api/me`. Chưa có
CRUD ghi đầy đủ hoặc endpoint tổng hợp số liệu dashboard. Kiểm thử chấp nhận
server dùng Redis thật tạm thời và webshop giả lập, không ghi dữ liệu thật.
