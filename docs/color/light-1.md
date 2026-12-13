# Light theme 1

Bộ màu light dịu, ấm và phù hợp cho webshop.

| Màu | Token | Vai trò |
| --- | --- | --- |
| `#96B6C5` | `primary` | Logo, nút chính và liên kết |
| `#ADC4CE` | `secondary` | Viền, input và hover nhẹ |
| `#EEE0C9` | `accent` | Vùng nhấn, card phụ và thông tin bổ trợ |
| `#F1F0E8` | `background` | Nền tổng thể |

Màu chữ chính nên dùng màu trung tính đậm như `#263238` để bảo đảm độ tương
phản. Nút chính cần kiểm tra tương phản trước khi dùng chữ trắng.

```css
:root {
  --brand-primary: #96b6c5;
  --brand-secondary: #adc4ce;
  --brand-accent: #eee0c9;
  --brand-background: #f1f0e8;
  --brand-foreground: #263238;
}
```
