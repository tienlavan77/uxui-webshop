# UI Design Rules

Tài liệu bắt buộc cho toàn bộ giao diện Webshop: trang user, login và admin SPA.
Mọi component hoặc module mới phải tuân thủ các rule dưới đây.

## 1. Font family

- Font chính: `Montserrat`.
- Dùng cho heading, body, label, button, input, table và navigation.
- Fallback chuẩn:

```css
font-family: Montserrat, ui-sans-serif, system-ui, sans-serif;
```

- Không chọn font khác riêng cho từng component.
- Theme light dùng trọng lượng mặc định `font-weight: 400` (Regular).
- Theme dark giữ trọng lượng mặc định `font-weight: 300` (Light).
- Heading, label, button, navigation và bảng kế thừa trọng lượng của theme.
  Theme light dùng Regular (`400`), theme dark dùng Light (`300`). Chỉ dùng
  `500` khi cần biểu thị trạng thái, tiêu đề đang chọn hoặc dữ liệu cần nhấn
  mạnh. Không dùng `600`/`700` tùy tiện.

```css
body {
  font-family: Montserrat, ui-sans-serif, system-ui, sans-serif;
  font-weight: 400;
}

.dark body {
  font-weight: 300;
}
```

## 2. Outline và focus

- Outline đúng `1px`.
- `outline-offset: 0px`.
- Chỉ dùng một lớp focus; không ghép outline với ring hoặc box-shadow.

```css
:focus-visible {
  outline: 1px solid var(--ring);
  outline-offset: 0;
}
```

## 3. Border radius

- Mọi radius phải `<= 6px`.
- Card, input, select, button: `6px`.
- Menu item, badge và control nhỏ: `4px`.
- Chỉ dùng `50%` cho avatar hoặc thành phần hình tròn.
- Không dùng `rounded-xl`, `rounded-2xl`, `rounded-3xl`.

## 4. Khung, border và shadow

- Khung không dùng shadow: card, sidebar, topbar, modal, popover, panel,
  input và button.
- Dùng border `1px` và màu nền semantic để tạo phân cấp.
- Không dùng `shadow-*`, `box-shadow` hoặc hiệu ứng nổi cho component mới.

## 5. Background

- Không dùng gradient dưới bất kỳ dạng nào:
  `linear-gradient`, `radial-gradient`, `conic-gradient` hoặc class gradient.
- Chỉ dùng background token: `background`, `card`, `muted`, `accent`,
  `primary`, `secondary`, `success`, `warning`, `destructive`, `info`.
- Không ghi mã hex trực tiếp trong component.

## 6. Hệ thống màu AdminPro

Đây là palette duy nhất của runtime. Light và dark dùng cùng tên token; chỉ
giá trị thay đổi theo theme.

### Light

| Token | Giá trị | Sử dụng |
| --- | --- | --- |
| `background` | `#F4F6F9` | Nền ứng dụng |
| `card` | `#FFFFFF` | Card, sidebar, popover |
| `foreground` | `#28333E` | Chữ chính |
| `muted-foreground` | `#7C8997` | Chữ phụ |
| `primary` | `#186DDE` | Nút chính, link, active navigation |
| `primary-hover` | `#1564CC` | Hover primary |
| `primary-foreground` | `#FFFFFF` | Chữ trên primary |
| `secondary` | `#545B62` | Nút phụ |
| `muted` | `#F0F3F7` | Hover và nền phụ |
| `accent` | `#E9EDF2` | Vùng nhấn nhẹ |
| `border` / `input` | `#E7EBF0` | Border và input |
| `ring` | `#186DDE` | Focus outline |
| `success` | `#0ACC95` | Thành công |
| `warning` | `#FFB22B` | Cảnh báo |
| `destructive` | `#EF5350` | Lỗi hoặc thao tác nguy hiểm |
| `info` | `#42B8CE` | Thông tin |

### Dark

| Token | Giá trị | Sử dụng |
| --- | --- | --- |
| `background` | `#161B22` | Nền ứng dụng |
| `card` | `#1D2228` | Card, sidebar, popover |
| `foreground` | `#EAEFF4` | Chữ chính |
| `muted-foreground` | `rgb(234 239 244 / 60%)` | Chữ phụ |
| `primary` | `#186DDE` | Nút chính, link, active navigation |
| `primary-hover` | `#1564CC` | Hover primary |
| `primary-foreground` | `#FFFFFF` | Chữ trên primary |
| `secondary` | `#545B62` | Nút phụ |
| `muted` | `#292F37` | Hover và nền phụ |
| `accent` | `#333F55` | Vùng nhấn |
| `border` / `input` | `#303841` | Border và input |
| `ring` | `#186DDE` | Focus outline |
| `success` | `#0ACC95` | Thành công |
| `warning` | `#FFB22B` | Cảnh báo |
| `destructive` | `#EF5350` | Lỗi hoặc thao tác nguy hiểm |
| `info` | `#01C0C8` | Thông tin |

Component phải dùng token semantic, ví dụ:

```html
<div class="border border-border bg-card text-card-foreground"></div>
<button class="bg-primary text-primary-foreground hover:bg-[var(--primary-hover)]">
  Lưu
</button>
```

Không dùng mã màu trực tiếp hoặc trộn palette light-1/dark-1/dark-2 cũ vào
runtime. Khi cần màu mới, cập nhật bảng token này trước.

## 7. Component và module

- Dùng native DOM và Factory Functions hiện có.
- Tái sử dụng component trong `ui/lib/` trước khi tạo component mới.
- Component nhận một object options và trả native element hoặc controller có
  lifecycle rõ ràng.
- Dùng HTML semantic, keyboard interaction, focus và ARIA phù hợp.
- CSS riêng phải scope trong module; không thêm selector toàn cục tùy tiện.
- Module user và admin có thể khác layout nhưng phải dùng chung font, token,
  border, radius và focus rules.

## 8. Kiểm tra bắt buộc

Chạy trước khi hoàn tất thay đổi UI:

```bash
npm run check
rg -n "gradient|shadow-|box-shadow|rounded-(xl|2xl|3xl)|#[0-9A-Fa-f]{6}" ui/src ui/lib
```

Kết quả không được có gradient, shadow khung, radius lớn hơn 6px hoặc mã màu
hex trong component. Kiểm tra cả light/dark, focus bàn phím và mobile/desktop.
