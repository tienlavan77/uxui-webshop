# Light color system

## Bộ màu đã chọn

| Màu | Token | Vai trò |
| --- | --- | --- |
| `#3674B5` | `primary` | Nút chính, logo, liên kết và tiêu điểm thương hiệu |
| `#578FCA` | `secondary` | Hover, viền, nút phụ và thành phần bổ trợ |
| `#A1E3F9` | `accent` | Focus ring nhẹ, badge và vùng nhấn |
| `#D1F8EF` | `background-soft` | Nền phụ, vùng thông tin và trạng thái thành công |

## Áp dụng cho giao diện

- Nền tổng thể: `#D1F8EF` hoặc nền trung tính rất sáng khi cần độ tương phản cao.
- Card/form: trắng, dùng `#578FCA` cho viền nhẹ.
- Logo và nút hành động chính: `#3674B5`, chữ trắng.
- Hover nút chính: `#578FCA`.
- Input border: `#578FCA`; focus ring: `#A1E3F9`.
- Badge, vùng nổi bật và thành công: `#D1F8EF`, chữ đậm.
- Chữ chính: màu trung tính đậm như `#18324A`.
- Chữ phụ: màu trung tính có độ tương phản đủ trên nền sáng.

## Quy tắc tương phản

- Không dùng `#A1E3F9` hoặc `#D1F8EF` làm nền nút có chữ trắng.
- Dùng `#3674B5` cho chữ hoặc nền hành động trên các nền sáng.
- Màu lỗi/destructive giữ token riêng, không dùng màu thương hiệu để biểu thị lỗi.
- Các trạng thái focus phải còn rõ khi nhìn bằng bàn phím và không chỉ dựa vào màu.

## Token CSS đề xuất

```css
:root {
  --brand-primary: #3674b5;
  --brand-secondary: #578fca;
  --brand-accent: #a1e3f9;
  --brand-background-soft: #d1f8ef;
  --brand-foreground: #18324a;
}
```

Khi đưa vào design tokens hiện tại, map các màu này vào token semantic
`--primary`, `--secondary`, `--accent` và một token nền phụ; component dùng
semantic token thay vì ghi mã màu trực tiếp.
