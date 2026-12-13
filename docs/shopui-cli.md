# Kế hoạch CLI `shopui`

## 1. Mục tiêu

`shopui` là CLI viết bằng Rust để cài đặt, cập nhật và vận hành Webshop UI trên
VPS. CLI được build thành binary; không dùng `install.sh`, Node.js hoặc Cargo
trên VPS.

VPS chỉ tải binary `shopui` bootstrap một lần. Sau đó chính CLI tải release,
cài binary Rust UI server và bản build Vite từ GitHub Releases.

## 2. Mô hình phát hành

Developer tạo tag Git:

```bash
git tag v0.1.0
git push origin v0.1.0
```

GitHub Actions (tùy chọn/manual backup) thực hiện:

1. Build UI bằng Vite: `npm ci && npm run build`.
2. Build Rust UI server và CLI bằng `cargo build --locked --release`.
3. Đóng gói `ui/dist/` và binary server cho target Linux được hỗ trợ.
4. Tạo checksum SHA-256 và manifest release.
5. Ký manifest/artifact nếu signing key được cấu hình.
6. Tạo GitHub Release theo tag.

Một release gồm tối thiểu:

```text
shopui-linux-x86_64
webshop-ui-server-linux-x86_64
ui-dist-vX.Y.Z.tar.gz
manifest.json
manifest.json.sha256
```

Tên target phải được xác định rõ. Không dùng artifact của kiến trúc khác với
VPS. CLI phải từ chối release sai target hoặc thiếu file bắt buộc.

## 3. Release local trên máy phát triển

Artifact release được tạo trong thư mục `releases/` ở root source project, không
đặt trong `ui/dist/` và không trộn với source runtime:

```text
frontend/
├── releases/
│   └── v0.1.0/
│       ├── manifest.json
│       ├── manifest.json.sha256
│       ├── webshop-ui-server
│       ├── shopui
│       └── ui/dist/
├── app/
├── ui/
└── server/
```

Lệnh release chạy tại root project:

```bash
shopui release --version v0.1.0 --package
```

Phát hành trực tiếp lên GitHub:

```bash
shopui release --version v0.1.1 --publish
```

`--publish` không tự commit. Nó yêu cầu working tree sạch, đúng remote
`origin`, `gh auth status` thành công và tag/release chưa tồn tại; sau đó build,
kiểm thử, tạo annotated tag, push branch hiện tại cùng tag bằng atomic push,
tạo draft GitHub Release, upload artifact và publish release. Nếu preflight fail,
không tag/push/build. Nếu upload/publish fail sau khi push tag, CLI giữ tag và
báo rõ để chạy lại bước GitHub thủ công; không force push hoặc xóa tag tự động.

CLI tự thực hiện:

1. Kiểm tra source tree và version.
2. Chạy `npm ci`/dependency check theo policy của project.
3. Chạy `npm run build` để tạo `ui/dist/`.
4. Chạy `cargo build --locked --release` cho UI server và CLI.
5. Tạo `releases/v0.1.0/` mới, không ghi đè release đã tồn tại.
6. Copy binary server, binary CLI và `ui/dist/` vào artifact.
7. Tạo manifest gồm version, target, file size và SHA-256.
8. Ký manifest/artifact nếu signing được bật.
9. Có tùy chọn đóng gói tar.gz để upload GitHub Release.

`shopui release` là workflow dành cho máy phát triển/CI. VPS không build Vite
hoặc Cargo; VPS chỉ tải artifact đã build.

## 4. Cài đặt lần đầu

Người dùng tải binary `shopui` rồi chạy:

```bash
chmod +x ./shopui-linux-x86_64
./shopui-linux-x86_64 install --dir /home/tienlavan/shopui
```

Nếu không truyền `--dir`, installer dùng thư mục làm việc hiện tại (`$PWD`).
Không mặc định `/opt`. Có thể cài tại bất kỳ đường dẫn nào người dùng có quyền
ghi, đặc biệt trên SSD mount dưới `/home`.

CLI phải:

1. Chuẩn hóa và xác minh installation root.
2. Tải release được chọn từ GitHub Releases.
3. Kiểm tra checksum/chữ ký trước khi ghi file.
4. Tạo cấu trúc thư mục.
5. Giải nén release vào version riêng.
6. Giữ config và dữ liệu ngoài release.
7. Tạo symlink `current` trỏ tới version mới.
8. Đặt bản thân CLI vào `bin/shopui`.
9. Ghi metadata installation để các lần gọi sau tự biết root.
10. Tạo hoặc cập nhật service nếu người dùng yêu cầu.

Không chạy binary chưa qua checksum/chữ ký. Không xóa dữ liệu cũ khi cài lần
đầu bị lỗi giữa chừng; cài đặt phải có tính nguyên tử và có thể chạy lại.

## 5. Cấu trúc installation

Nếu người dùng chọn `/home/tienlavan/shopui`:

```text
/home/tienlavan/shopui/
├── bin/
│   └── shopui
├── releases/
│   ├── v0.1.0/
│   │   ├── webshop-ui-server
│   │   └── ui/
│   │       └── dist/
│   └── v0.2.0/
├── current -> releases/v0.2.0
├── previous -> releases/v0.1.0
├── config/
│   └── ui.env
├── data/
│   └── pages/
├── logs/
└── install.toml
```

- `releases/`: immutable artifact theo version.
- `current`: version đang phục vụ.
- `previous`: version trước để rollback nhanh.
- `config/`: cấu hình và secret, không nằm trong artifact.
- `data/pages/`: HTML đã sinh, giữ qua update/restart.
- `logs/`: log nếu service được cấu hình ghi file.
- `install.toml`: root, channel, target, version hiện tại và service metadata.

Không ghi đè release đã cài. Không đặt `data/pages/` trong `releases/`.

## 6. Cách CLI tìm installation root

Sau lần cài đầu, người dùng chạy lệnh ngắn:

```bash
shopui update
shopui status
shopui health
shopui rollback
```

CLI tìm root theo thứ tự:

1. `--dir <path>` nếu lệnh hỗ trợ override.
2. Vị trí binary đang chạy nếu binary nằm trong `<root>/bin/shopui`.
3. `SHOPUI_ROOT` nếu được cấu hình rõ.
4. Metadata người dùng tại `~/.config/shopui/install.toml`.

Nếu có nhiều installation, yêu cầu `--dir` hoặc `SHOPUI_ROOT`; không tự chọn
một root mơ hồ.

CLI không yêu cầu người dùng truyền lại `--dir` mỗi lần khi binary đang nằm
trong `bin/` của installation đó.

## 7. Các lệnh

### `shopui install`

```bash
shopui install --dir /home/tienlavan/shopui --release ./releases/v0.1.0
shopui install --dir /home/tienlavan/shopui --version v0.1.0
```

Cài lần đầu hoặc khôi phục installation thiếu file. Không dùng để ghi đè config
hoặc data nếu chúng đã tồn tại.

### `shopui update`

```bash
shopui update
shopui update --version v0.2.0
```

Quy trình:

1. Đọc version hiện tại.
2. Lấy release mới nhất hoặc version chỉ định.
3. Kiểm tra target, checksum và chữ ký.
4. Tải vào thư mục tạm cùng filesystem.
5. Giải nén và kiểm tra binary/assets.
6. Tạo `releases/<version>/`.
7. Đổi symlink `previous` và `current` atomically.
8. Restart service nếu service đang được quản lý.
9. Gọi health endpoint.
10. Rollback tự động nếu health fail.

Update không xóa `config/`, `data/pages/` hoặc release trước đang cần rollback.
Giữ tối thiểu hai release gần nhất; có lệnh dọn release cũ riêng.

### `shopui status`

Hiển thị root, version current/previous, target, service state, đường dẫn config
và thời điểm update gần nhất. Không in secret, token hoặc toàn bộ env.

### `shopui health`

Kiểm tra:

- Symlink current tồn tại.
- Binary server tồn tại và đúng target.
- `ui/dist/index.html` tồn tại.
- Config có thể đọc với quyền phù hợp.
- Rust server trả `/health`.
- Redis và upstream webshop trả lời khi endpoint health yêu cầu.

Exit code khác 0 nếu health fail để dùng trong systemd/automation.

### `shopui restart`

Restart service đã cấu hình, sau đó chờ readiness và báo lỗi nếu process không
lên. Không tự restart process không thuộc installation root.

### `shopui rollback`

```bash
shopui rollback
shopui rollback --version v0.1.0
```

Chỉ chuyển `current` sang release đã xác minh tồn tại, restart service và health
check. Nếu health fail, giữ nguyên version đang chạy và báo lỗi rõ ràng.

### `shopui releases`

Liệt kê version đã cài, version đang chạy, thời gian cài và checksum. Có thể có
`shopui releases prune --keep 3` để xóa release cũ sau khi xác nhận không phải
current/previous.

## 8. Service và quyền chạy

CLI tạo service tùy chọn, không giả định systemd là môi trường duy nhất. Với
systemd, unit dùng đường dẫn tuyệt đối đến:

```text
<root>/current/webshop-ui-server
```

Service đọc:

```text
<root>/config/ui.env
```

Service chạy bằng user đã chọn, không chạy root thường trực. CLI phải cảnh báo
nếu cần quyền hệ thống để tạo unit, nhưng không tự sửa quyền ngoài installation
root nếu chưa được cho phép.

Nếu không có systemd, `shopui restart` chỉ quản lý process do CLI khởi chạy
và ghi PID/runtime metadata trong root.

## 9. Cấu hình runtime

Cấu hình server nằm ngoài artifact:

```env
UI_SERVER_ADDR=127.0.0.1:3030
UI_DIST_DIR=/home/tienlavan/shopui/current/ui/dist
WEBSHOP_URL=http://127.0.0.1:3400
REDIS_URL=redis://127.0.0.1:6379/
UI_COOKIE_SECURE=true
UI_ORIGINS=https://shop.example.com
```

CLI không in secret trong output hoặc log. Update không thay thế `ui.env`; chỉ
cập nhật đường dẫn current nếu đường dẫn có version được tham chiếu gián tiếp.

## 10. An toàn update và rollback

- Chỉ HTTPS khi tải GitHub Release.
- Kiểm tra checksum trước giải nén và chữ ký nếu release có signing metadata.
- Không theo URL redirect tùy ý ngoài GitHub API/release domain được allowlist.
- Không giải nén path traversal hoặc file symbolic link nguy hiểm.
- Tải và giải nén vào thư mục tạm cùng filesystem để rename atomically.
- Không xóa current/previous trước health check thành công.
- Không rollback database khi rollback binary; migration là quy trình riêng.
- Ghi audit log không chứa token, password hoặc cookie.
- Dừng nếu version target không tương thích với OS/CPU hoặc manifest sai.

## 11. Cấu trúc source Rust dự kiến

Đặt CLI cạnh UI server:

```text
server/
├── Cargo.toml
├── src/
│   ├── main.rs                 # UI server
│   └── bin/
│       └── shopui.rs           # CLI
├── src/cli/
│   ├── mod.rs
│   ├── config.rs
│   ├── github.rs
│   ├── manifest.rs
│   ├── install.rs
│   ├── update.rs
│   ├── rollback.rs
│   ├── service.rs
│   └── health.rs
└── tests/
    └── cli_release.rs
```

CLI không chứa logic nghiệp vụ webshop. Nó quản lý artifact, filesystem, service
và health. UI server tiếp tục quản lý session/proxy API.

## 12. Kiểm thử

- Unit test phát hiện root từ binary/metadata/`--dir`.
- Test manifest, checksum, chữ ký sai và target sai.
- Test archive path traversal/symlink.
- Test install vào thư mục tạm dưới `/home`.
- Test update giữ config/data/pages.
- Test update health fail tự rollback.
- Test rollback không xóa release hiện tại nếu release đích lỗi.
- Test nhiều process/update đồng thời không làm hỏng symlink.
- Test systemd command được tạo với đường dẫn tuyệt đối.
- Integration test dùng GitHub fixture/local HTTP server, không gọi release thật.
- Test không in secret ra stdout/stderr/log.

## 13. Thứ tự triển khai

1. Tạo workspace/binary `shopui` và parser lệnh.
2. Implement `shopui release` local build/package vào `frontend/releases/`.
3. Implement location discovery và `install.toml`.
4. Implement GitHub release client + manifest/checksum.
5. Implement install atomic vào `releases/` và symlink current.
6. Implement `status`, `health`, `releases`.
7. Implement service adapter/systemd.
8. Implement update, health gate và rollback.
9. Tạo GitHub Actions build artifact cho Linux target.
10. Kiểm thử local fixture rồi mới thử release trên VPS staging.

## 14. Phạm vi chưa làm

- Chưa chọn signing technology cuối cùng (Minisign, Sigstore hoặc tương đương).
- Chưa chốt Linux targets (glibc/musl, x86_64/aarch64).
- CLI và workflow được triển khai theo tiến độ bên dưới. Workflow chưa được chạy trên GitHub hoặc publish release thật.
- Chưa có cơ chế migration database trong `shopui`; backend webshop chịu trách
  nhiệm migration riêng.


## 15. Triển khai CLI phiên bản đầu

Mã nằm tại `server/src/cli/`, entry `server/src/bin/shopui.rs`.

```bash
cargo build --locked --manifest-path server/Cargo.toml --bin shopui
server/target/debug/shopui release --version v0.1.0 --package
```

- `release`: chạy npm ci, build Vite, build cả hai binary Rust release, tạo
  manifest/hash và tùy chọn archive tar.gz tại root `releases/`. Không overwrite.
- `install`: mặc định cài tại thư mục hiện tại, hoặc `--dir`; nhận `--release`
  local hay `--version` GitHub (không có version thì tải latest).
- Sau install, tự bind `~/.local/bin/shopui`. Có `--no-bind` để không ghi vị trí
  này; lệnh `bind` có thể chạy sau. PATH cần chứa `~/.local/bin`.
- `update`: tải latest/version hoặc dùng local release, xác minh và kích hoạt.
  Cùng version/content thì báo đã mới nhất. Giữ config/data, cập nhật CLI qua
  `bin/shopui -> current/shopui`.
- `rollback`, `restart`: dùng systemd user unit riêng cho installation và health gate.
- `service`: tạo systemd user unit, in lệnh enable/start; không nâng quyền hoặc
  tự bật dịch vụ khi config production chưa được chỉnh.
- `status`, `health`, `releases`: xem root/links, xác minh file + HTTP health,
  liệt kê bản đã cài hoặc release local trong source root.
- Unit/integration fixtures dùng thư mục tạm và systemctl giả, không thay service
  đang chạy hoặc config trong HOME thật.

Target ghi đúng compiler triple (ví dụ `x86_64-unknown-linux-gnu`); archive tên
`shopui-vX.Y.Z-<target>.tar.gz`. CI chạy Ubuntu 22.04 x86_64; không giả định hỗ
trợ musl hay glibc cũ hơn máy build. Release binary `shopui --version` lấy
version từ lệnh release.

Chưa bật chữ ký độc lập vì chưa có lựa chọn signing key. SHA-256 hiện kiểm tra
hỏng file, HTTPS/GitHub repo là nguồn tin cậy; không gọi đó là chữ ký xác thực.
Chưa có prune tự động hoặc process manager thay thế systemd. Các lệnh vận hành
hiện yêu cầu systemd user service. Không thay đổi backend DB hoặc Redis service.

GitHub workflow: `.github/workflows/shopui-release.yml` chạy thủ công với tag đã có;
workflow không tự chạy khi push tag để tránh phát hành trùng. Cách chính thức là
`shopui release --publish`.

Health gate đối chiếu version từ `/health` và kiểm tra `/ready` (Redis + webshop).
Audit thao tác nằm tại `logs/operations.jsonl`, không ghi config/token.

Đã kiểm tra bản local `releases/v0.1.0/`: manifest/checksum, cài vào root tạm,
chạy binary Rust thật, nhận diện root từ `bin/shopui`, đối chiếu version,
Redis/webshop readiness và trả `/login` từ UI build. Đây là kiểm tra trên
máy dev hiện tại, không phải xác nhận tương thích mọi VPS hoặc publish GitHub.
