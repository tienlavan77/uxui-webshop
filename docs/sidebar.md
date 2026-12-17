# Admin sidebar

Sidebar quản trị dùng menu nhóm cố định. **Menu con luôn mở và không có thao tác đóng/mở nhóm.** Chỉ toàn bộ sidebar có thể thu gọn trên desktop bằng nút toggle.

## Cấu trúc menu

- Tổng quan
- CMS: Bài viết, Trang, Trang landing, Media, Danh mục, Tag, Bình luận
- Sản phẩm: Danh sách, Thuộc tính, Danh mục, Đánh giá
- Đơn hàng: Danh sách, Coupons
- Người dùng: Danh sách, Thêm mới
- Cửa hàng: VAT, Giao nhận, Phương thức thanh toán
- Cấu hình: Status, Template, Setting

## Quy tắc hành vi

- Tiêu đề nhóm chỉ là nhãn, không phải nút toggle.
- Tất cả menu con hiển thị ngay khi sidebar mount.
- Không dùng `aria-expanded`, `aria-controls` hoặc trạng thái collapsed cho nhóm.
- Menu con hiện tại dùng active state và `aria-current="page"`.
- Thu gọn desktop chỉ ẩn chữ; icon vẫn hiển thị.
- Mobile đóng/mở toàn sidebar bằng drawer, không đóng từng nhóm.
