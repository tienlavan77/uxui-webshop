# Webshop UI

Thư viện component và ứng dụng dùng Factory Functions, native DOM,
JavaScript ES Modules, Tailwind CSS v4 và Vite; không dùng framework frontend.

## Cấu trúc

- `../app/index.html`: HTML entry point.
- `../app/public/`: ảnh và file tĩnh, phục vụ trực tiếp từ URL gốc.
- `src/`: code các trang webshop.
- `vite.config.js`: cấu hình dev server, build và test.
- `lib/`: thư viện dùng chung qua alias `@lib`, gồm `components/`,
  `core/` và `styles/`.

## Lệnh chạy

Chạy từ thư mục này:

```bash
npm ci
npm run dev          # Webshop
npm run build       # Build ứng dụng
npm test            # Test ứng dụng và thư viện
npm run check       # Build và test
```

## Phát triển

Ứng dụng import thư viện qua alias `@lib` trong Vite:

```js
import "@lib/styles/index.css";
import { createButton } from "@lib";

const button = createButton({ children: "Thêm vào giỏ" });
document.querySelector("#app").append(button);
```

Component dùng chung đặt tại `lib/components/`.
Tính năng cửa hàng đặt tại `src/`; tạo module theo nhu cầu.
Giữ logic nghiệp vụ trong ứng dụng, tách khỏi thư viện UI.

Bản build webshop nằm tại `dist/`.

Ví dụ: đặt ảnh tại `app/public/images/banner.jpg`, dùng URL `/images/banner.jpg`
trong HTML hoặc JavaScript. Không thêm `public` vào URL.
