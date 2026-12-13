# Kỹ thuật Webshop backend

Đối chiếu code ngày 12/12/2026, package `webshop-backend` version `1.1.11`. Tài liệu mô tả source hiện tại; version đã triển khai trên VPS phải kiểm tra riêng.

## Công nghệ và executable

| Thành phần | Công nghệ/vai trò |
|---|---|
| Ngôn ngữ | Rust edition 2024; Rust/Cargo cần trên máy build |
| HTTP | Axum 0.8, runtime Tokio; JSON REST API, multipart upload |
| Database | MariaDB/MySQL qua SQLx 0.8, MySqlPool, migrations nhúng trong binary |
| DTO | Serde/serde_json; một số payload động dùng allowlist thay DTO đầy đủ |
| CLI | Clap; executable `webshop` |
| Server | Executable `webshop-server` |
| Cài đặt ban đầu | Executable Rust `webshop-bootstrap`, tải và xác minh release |
| Mật khẩu | Argon2id cho mật khẩu mới; verifier có hỗ trợ bounded WordPress PHPass/bcrypt |
| Xác thực | JWT access token, refresh token rotation; RBAC đọc trạng thái DB |
| Tiền/số đo | rust_decimal và DECIMAL SQL; API dùng chuỗi decimal |
| Nội dung | ammonia sanitize HTML; SHA-256, word count, reading time |
| Ảnh | image với PNG/JPEG/WebP/GIF; lưu file local ngoài release |
| Release | tar.gz, manifest, SHA-256, chữ ký Minisign, semantic version |
| Vận hành | tracing, request ID, health/readiness, systemd và reverse proxy ở production |

Version dependency chính xác theo Cargo.lock; không suy phiên bản runtime MariaDB từ dependency SQLx. Không có Redis/message broker bắt buộc trong kiến trúc hiện tại. Máy production chạy binary tương thích CPU/libc, không cần cài Rust để chạy ứng dụng.

## Kiến trúc source

```text
src/main.rs → bootstrap/startup → config + MySqlPool + AppState
                                      ↓
                              server/router theo profile
                                      ↓
                           middleware → handler → service
                                                    ↓
                                           repository/SQLx
                                                    ↓
                                                MariaDB

src/bin/webshop.rs → CLI dispatcher → install/update/migrate/release/...
src/bin/webshop-bootstrap.rs → bootstrap distribution installer
```

| Đường dẫn | Trách nhiệm |
|---|---|
| src/bootstrap/ | Khởi tạo server, logging, listener và graceful shutdown |
| src/config/ | Đọc/validate môi trường, DB pool settings, JWT, host/port |
| src/app_state.rs | Chia sẻ pool và service giữa handler |
| src/server/ | Router, request ID middleware và OpenAPI nhúng |
| src/modules/ | API, nghiệp vụ, persistence, importer theo miền |
| src/shared/ | Error contract, HTTP helpers, security và thành phần dùng chung |
| src/infrastructure/database/ | Pool, health, profile migrator, checkpoint recovery |
| src/cli/ | Parse và điều phối lệnh quản trị |
| migrations/ | SQL up/down bất biến theo version |
| migration-history/ | Catalog schema checkpoint phục vụ xác minh/resume migration |
| scripts/ | Kiểm tra API contract và sinh catalog trên DB tạm |
| releases/ | Đóng gói, ký, preflight và phát hành |
| tests/ | Test integration/HTTP, gồm test MariaDB disposable |

Ranh giới handler/service/repository chưa đồng nhất hoàn toàn: một số module mới gộp handler và SQL trong mod.rs hoặc api.rs. Source legacy còn trong repo không phải bằng chứng module đó đang mount hoặc được hỗ trợ.

## Router và profile

Profile lấy từ cấu hình site đã cài trong DB qua database/profile, không chọn theo tham số của mỗi HTTP request.

| Profile | API mount |
|---|---|
| blog | Health/auth/accounts, CMS/comments/terms, media, SEO, settings, migration reports |
| shop | Toàn bộ blog + catalog/brands/variants, attributes và orders/payment/shipping/refund |

Có 105 path/172 thao tác trong inventory OpenAPI hiện tại, thêm `/api/openapi.json` do router chính mount. Endpoint debug chỉ có ở debug build. Bộ API không phải generic CRUD cho mọi bảng SQL: financial records, session và migration history có giới hạn nghiệp vụ.

Danh sách route, DTO, permission, ví dụ curl và giới hạn: [api-crud.md](api-crud.md). OpenAPI response aggregate/object động vẫn có phần generic; chưa phải contract typed đầy đủ cho toàn bộ response.

## Dữ liệu và transaction

Schema ứng dụng hiện có 44 bảng, ngoài bảng hệ thống `_sqlx_migrations`.

| Miền | Bảng chính |
|---|---|
| Identity | users, user_profiles, user_addresses, roles, user_roles, permissions, role_permissions, refresh_tokens |
| Media | media_files, media_metadata |
| CMS/taxonomy | posts, contents, terms, term_assignments, comments, comment_metadata |
| Catalog | product_brands, products, product_variants, product_meta, product_images và năm bảng attribute/assignment/selection |
| Bán hàng | orders, order_items, order_addresses, order_adjustments, order_coupons, order_notes, payments, shipments, refunds, refund_items |
| Site/SEO | settings, content_seo |
| Migration | migration_sources, migration_runs, migration_entity_maps, migration_checkpoints, migration_error_logs, migration_meta_audits |

Nhóm attribute thực tế gồm năm bảng: product_attributes, product_attribute_values, product_attribute_assignments, product_attribute_value_assignments, product_variant_attribute_values. Không có attribute_list trong product_meta.

- Customer đăng ký là users có role customer; guest order giữ snapshot, không tạo user giả.
- Username unique; migration 040 cho email trùng, không dùng email để tự gộp tài khoản.
- Body/excerpt ở contents với entity_type/relation_id và version; products.description không phải nơi ghi body mới.
- Product/variant dùng chung product_meta; override variant và kế thừa cha theo quy tắc field.
- Terms dùng chung post/product category/tag; pa_* đi vào hệ attribute.
- Order item/address là snapshot lịch sử; không đồng bộ ngược bằng dữ liệu catalog/profile hiện tại.
- ID BIGINT/tiền trong API CRUD mới thường là string; DTO legacy có ngoại lệ, xem tài liệu API.

Writer dùng transaction và parent locks theo miền: content khóa owner, address default khóa user, financial commands khóa order, role/admin có last-admin guard. Optimistic content dùng expected_version; order transition dùng expected_status. Không coi các guard này là bảo đảm cho SQL thủ công ngoài ứng dụng.

Manual payment/refund dùng request_id để đối soát idempotency; receipt hiện ở internal order notes. Chưa có outbox/idempotency table riêng cho gọi hệ thống ngoài.

## Bảo mật

- Credential mới hash Argon2id với salt ngẫu nhiên; không trả password hash qua API account.
- Import WP giữ hash gốc có validator/verifier; không thể chuyển hash thành Argon2 bằng giải mã. Không khẳng định mọi format legacy đều được hỗ trợ.
- Access token được kiểm tra cùng trạng thái account; role/permission lấy từ DB. Refresh rotation/revocation quản lý riêng.
- Chặn thao tác làm mất admin hoạt động cuối. Self endpoints kiểm tra ownership.
- SQL dùng bind cho dữ liệu; SQL identifier động phải qua allowlist.
- HTML sanitize khi ghi qua CMS API; không thực thi shortcode/PHP từ WP.
- Upload xác minh loại ảnh/dimensions, giới hạn 10 MiB, checksum bytes và root confinement; file serve phụ thuộc public reference.
- Runtime settings chỉ expose allowlist; env/DB/JWT secrets không phải API settings công khai.
- Chưa có MFA, quy trình xác minh email/mail reset password đầy đủ hoặc cơ chế anti-spam guest comment hoàn chỉnh.

## Cấu hình dev và production

Ứng dụng hỗ trợ APP_ENV development/production/test. Nhóm cấu hình: DATABASE_URL, DB_MAX_CONNECTIONS, DB_ACQUIRE_TIMEOUT_SECS, APP_HOST/APP_PORT, LOG_LEVEL và AUTH_JWT_*; kiểm tra key chính xác trong src/config/settings.rs trước khi thêm env mới.

Server có thể chọn file env tường minh qua WEBSHOP_ENV_FILE; CLI migrate có --env-file/--site theo lệnh. Không coi server và mọi lệnh CLI đều có thứ tự tìm env giống nhau. `.env` dùng ở source dev; site production có `sites/<site>/webshop.env` do installer quản lý. Secrets nằm ngoài release và không commit Git.

URL database phải percent-encode ký tự đặc biệt trong username/password. Giá trị WP_PASSWORD tách riêng dùng cơ chế đọc env của importer; không ghép mật khẩu vào shell command.

```bash
# Chạy tại source root; .env đã cấu hình đúng
cargo run --locked --bin webshop-server

# Build CLI
cargo build --locked --bin webshop

# Tạo/cập nhật schema theo lệnh CLI
./target/debug/webshop migrate

# Đăng ký binary cho user
cargo run --locked --bin webshop -- install-bin
```

Server khởi tạo settings/logging/pool, kiểm tra kết nối, đọc profile, bind TCP rồi serve Axum. Shutdown SIGTERM/Ctrl+C cho graceful shutdown tối đa 30 giây trước đóng pool. Khởi động server không thay thế bước schema migration.

## Host, cổng và địa chỉ truy cập

| Thành phần | Cấu hình/địa chỉ |
|---|---|
| HTTP server mặc định | APP_HOST=0.0.0.0, APP_PORT=3300 |
| Dev hiện tại trong .env của workspace | APP_HOST=0.0.0.0, APP_PORT=3400 |
| URL kiểm tra dev hiện tại | http://127.0.0.1:3400/api/health/ready |
| API dev hiện tại | http://127.0.0.1:3400/api/posts |
| MariaDB | Thường TCP 3306; giá trị thực theo DATABASE_URL hoặc Unix socket cấu hình |
| Public production | Domain HTTPS cổng 443 (HTTP 80 theo cấu hình proxy); reverse proxy tới cổng riêng của site |

`0.0.0.0` là địa chỉ bind trên mọi interface, không phải hostname dùng trên client. Trên cùng máy dùng 127.0.0.1; từ máy khác dùng IP/domain có thể truy cập. Chỉ bind 127.0.0.1 nếu muốn backend nhận kết nối nội bộ qua reverse proxy. Firewall và proxy quyết định cổng nào được công khai.

Đổi cổng bằng APP_PORT trong đúng file env của site, sau đó restart server/service. Nếu chạy nhiều process site trên cùng địa chỉ, mỗi process cần cổng riêng. Cổng 3300 trong ví dụ API là ví dụ mặc định; với dev hiện tại thay bằng 3400.

```bash
# Kiểm tra API dev hiện tại
curl -i http://127.0.0.1:3400/api/health/ready
curl -i http://127.0.0.1:3400/api/posts

# Xem process đang nghe cổng dev
sudo ss -tulpn 'sport = :3400'
```

## Migration schema và WordPress

SQLx migration nhúng khi build; không sửa bytes migration đã phát hành. Thêm migration mới phải bổ sung catalog recovery checksum-bound, kiểm chứng trên MariaDB tạm và thử các trạng thái DDL bị ngắt. Không sửa SQLx history để lách lỗi.

`webshop migrate` chỉ xử lý schema. WP importer đọc kết nối nguồn riêng; migrate all điều phối dependency. Preflight không tạo row/mapping; confirm ghi entity và mapping trong cùng transaction. Batch có transaction theo module, không atomic toàn batch. Module sau lỗi không rollback module đã commit.

Identity mapping gồm source identity, entity namespace, source ID, target type/ID và fingerprint. Không dùng ID WP làm ID đích. Terms canonical resolve bằng term_taxonomy_id; source_id trong row terms có thể vẫn là term_id. Cùng fingerprint được đối soát khi rerun; thay đổi nguồn/xung đột không được tự ghi đè.

Batch hiện nhận users, media, taxonomy, cms, products, variants, attributes, orders, seo. “all” chỉ là toàn bộ module được chọn và hỗ trợ, không cam kết mọi dữ liệu WP đã chuyển. Inventory để sau; comments/settings/brands và coverage metadata variant có phần cần hoàn tất theo kế hoạch. DB media metadata không đồng nghĩa đã copy/checksum file.

Chi tiết: [cli-migrate-all.md](cli-migrate-all.md), [mapping-wp/plan.md](mapping-wp/plan.md). Bộ mapping khai báo và engine mới trong kế hoạch chưa được triển khai chỉ bởi việc có tài liệu.

## Cài đặt và cập nhật VPS

Một bộ binary release có thể dùng cho nhiều site; mỗi site là cấu hình/database/service riêng. Đây là dùng chung bản phân phối, không phải một request tự chọn tenant/database tùy ý trong một process.

```text
<install-root>/
  releases/vVERSION/       # Các binary và artifact của release
  current -> releases/... # Release đang dùng
  previous -> ...         # Release trước nếu có
  sites/<site>/           # Env/dữ liệu site theo installer
  update.toml             # Cấu hình updater
```

Install root chọn theo ổ đĩa thực tế, không bắt buộc /opt. Domain trỏ IP VPS; reverse proxy/TLS chuyển request tới host/port service site, không trỏ DNS vào releases/current. Env/uploads/backup không được ghi đè bằng archive release mới.

Bootstrap/installer kiểm tra quyền đường dẫn và release; thao tác OS/service/DB admin cần quyền phù hợp. Server chạy bằng user service theo installer, không chạy root thường trực. Release tải về phải phù hợp target/glibc.

Updater xác minh chữ ký/manifest/hash, archive, version, cấu hình/schema tương thích trước activation và readiness. Không diễn giải rollback binary thành rollback database. Release có migration mới phải qua gate tương thích/backup/migration được triển khai; không bỏ chặn inventory hay yêu cầu người dùng sửa SQLx history.

Chi tiết và cú pháp hiện hành: [install-binary.md](install-binary.md), [../install.md](../install.md), [../releases/README.md](../releases/README.md). Code updater/release tooling là nguồn quyết định nếu tài liệu lịch sử có mâu thuẫn.

## Build, kiểm thử và release

```bash
cargo fmt --check
cargo check --locked --all-targets
python3 scripts/api_contract.py --check
cargo test --locked --lib infrastructure::database:: -- --skip disposable_
```

API/database acceptance cần MariaDB disposable đúng prefix và uploads test riêng, xem tests/api_crud.rs và releases/preflight.py. Không chạy test ghi dữ liệu trên database production.

Release command cần source/version/Cargo.lock đã commit, release notes, private/public signing key bên ngoài repo và quyền GitHub. Pipeline build ba binary, đóng gói/ký, chạy preflight rồi mới publish khi có --publish. Gói đã tồn tại không bị overwrite. Full release preflight gồm API/database recovery và xác minh signed bootstrap; cargo check đơn lẻ không thay thế preflight.

Không tuyên bố performance/load capacity, high availability, zero downtime hay readiness production chỉ từ unit test. Các phần chưa hoàn tất như kho/cart/gateway/partial fulfilment và OpenAPI response cần kế hoạch/test riêng.
