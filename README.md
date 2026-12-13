# Webshop UI

Frontend cửa hàng dùng JavaScript thuần, native DOM, Tailwind CSS v4 và Vite.

## Cấu trúc

```text
ui/
├── app/
│   ├── index.html      # HTML entry point
│   ├── public/         # Ảnh và file tĩnh
│   └── pages/          # HTML bài viết đã sinh
├── src/                # Giao diện webshop
├── vite.config.js      # Cấu hình Vite cho webshop
├── lib/                # Component dùng chung, theme và design tokens
├── package.json        # Scripts và cấu hình ứng dụng
└── package-lock.json   # Phiên bản dependencies
```

## Chạy ứng dụng

Dùng Node.js 22.12+ hoặc bản LTS mới hơn.

```bash
npm ci
npm run dev -- --host 0.0.0.0
```

Mở địa chỉ Vite in trong terminal (mặc định `http://localhost:5173`).
Sửa giao diện tại `ui/src/main.js`.

## Kiểm tra và build

Chạy trong thư mục `ui/`:

```bash
npm run check
```

`npm run check` build ứng dụng và chạy test.
Sau khi build, cấu hình document root của web server vào
`ui/dist/` để phục vụ webshop.

Xem [hướng dẫn UI](ui/README.md) để phát triển component và ứng dụng.

## Rust UI server

Rust server nằm tại `server/`, phục vụ `ui/dist/` sau khi build và là nơi triển
khai session/proxy API theo kế hoạch.

```bash
npm run build
cargo run --manifest-path server/Cargo.toml
```
