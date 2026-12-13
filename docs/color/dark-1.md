# Dark theme 1

Bộ màu dark xanh rêu, có độ sâu và cảm giác tự nhiên.

| Màu | Token | Vai trò |
| --- | --- | --- |
| `#040D12` | `background` | Nền sâu nhất |
| `#183D3D` | `card` | Card, panel và vùng nền phụ |
| `#5C8374` | `primary` | Nút chính, logo và điểm nhấn |
| `#93B1A6` | `accent` | Hover, focus và highlight nhẹ |

Chữ chính nên dùng màu sáng trung tính. Kiểm tra tương phản khi dùng chữ trắng
trên `#5C8374` hoặc `#93B1A6`.

```css
.dark {
  --brand-background: #040d12;
  --brand-card: #183d3d;
  --brand-primary: #5c8374;
  --brand-accent: #93b1a6;
  --brand-foreground: #f1f5f3;
}
```
