# Quy trình UI với dữ liệu API

**Phạm vi:** toàn bộ UI webshop, gồm trang user, login và admin SPA.  
**Kiến trúc:** JavaScript ES Modules, Factory Functions, Native DOM, Vite và
UI Library trong `ui/lib/`.  
**Mục tiêu:** lấy đúng dữ liệu cần thiết, cập nhật đúng vùng thay đổi và giữ
nguyên trạng thái giao diện không liên quan.

Tài liệu này phải được đọc cùng với [`design.md`](./design.md). Quy trình dữ
liệu không được tạo ra component hoặc kiểu hiển thị trái với design rule.

## 1. Luồng xử lý bắt buộc

```text
Thao tác người dùng
    ↓
Component UI
    ↓
Feature action / module action
    ↓
API client
    ↓
UI server và webshop API
    ↓
Frontend state
    ↓
Renderer cập nhật vùng bị ảnh hưởng
```

| Lớp | Trách nhiệm |
| --- | --- |
| Component UI | Hiển thị dữ liệu, nhận thao tác và phát sự kiện |
| Feature action | Điều phối use case và cập nhật state |
| API client | Gửi request, chuẩn hóa response và lỗi |
| Frontend state | Giữ dữ liệu hiện tại của module |
| Renderer | Cập nhật đúng subtree DOM cần thay đổi |

Component không tự chứa business rule hoặc tự ghép logic transport API. API
client không được thao tác trực tiếp lên DOM.

## 2. Quy tắc thiết kế áp dụng cho mọi trạng thái dữ liệu

Mọi trạng thái `loading`, `empty`, `error`, `success` và `disabled` đều phải
tuân thủ `design.md`:

- Dùng font `Montserrat`. Theme light dùng `font-weight: 400`; theme dark dùng
  `font-weight: 300`.
- Dùng token semantic trong `ui/lib/styles/tokens.css`; không ghi mã màu hex
  trực tiếp trong component.
- Focus chỉ dùng `outline: 1px` và `outline-offset: 0`; không ghép thêm ring
  hoặc shadow.
- `border-radius` tối đa `6px`. Component hình tròn như avatar, badge trạng
  thái hoặc chỉ báo nhỏ được phép dùng `50%`.
- Không dùng `box-shadow`, class `shadow-*` hoặc gradient.
- Card, table, form, modal và thông báo dùng border `1px` cùng token nền và
  border tương ứng.
- Dùng component có sẵn trong `ui/lib/` trước khi tạo component mới.
- Trạng thái lỗi phải có thông báo rõ ràng và dùng `role="alert"`; trạng thái
  đang xử lý dùng `role="status"` hoặc `aria-busy`.

Không tạo riêng một kiểu loading, modal, button hoặc input chỉ vì response API
có trạng thái khác nhau.

## 3. State và định danh resource

1. Mỗi resource hoặc collection có một state owner rõ ràng.
2. Dùng `id` ổn định làm key; không dùng array index, tên hiển thị hoặc slug
   có thể thay đổi để thay thế item.
3. Form được phép có local state, nhưng sau khi lưu phải đồng bộ với resource
   canonical do backend trả về.
4. Không để component giữ bản sao độc lập của cùng một collection.
5. State không liên quan phải được giữ nguyên, gồm pagination, page size,
   filter, search, sorting, selection, expanded state, focus và scroll khi có
   thể.

## 4. Đọc dữ liệu (query)

- Chỉ gọi API ở lần tải ban đầu, khi người dùng refresh, hoặc khi query
  parameters thay đổi.
- Query phải truyền rõ pagination, filter, sorting và search theo hợp đồng API.
- Kiểm tra response trước khi ghi vào state. Với collection phân trang, kiểm
  tra cả `items` và `pagination`.
- Khi request mới thay thế request cũ, hủy request cũ bằng `AbortController`
  hoặc bỏ qua response cũ.
- Không gọi lại toàn bộ collection khi chỉ cần cập nhật một resource.
- Trong lúc tải lại vùng dữ liệu, giữ layout và các vùng UI không liên quan;
  không dựng lại application root.

## 5. Mutation CRUD

CRUD thông thường không được reload toàn bộ browser page.

| Thao tác | Cách xử lý |
| --- | --- |
| Create | Gửi request, nhận resource canonical, thêm đúng item vào state và render vùng danh sách liên quan |
| Update | Tìm item theo `id`, thay thế hoặc reconcile đúng item, giữ nguyên các item khác |
| Delete | Chờ backend xác nhận, xóa đúng item theo `id`, sau đó reconcile pagination và selection |

Sau mutation:

- Ưu tiên dữ liệu backend trả về, không mặc định payload gửi đi là dữ liệu đã
  lưu.
- Nếu response là `204 No Content`, chỉ cập nhật local state hoặc fetch lại
  resource liên quan theo chiến lược đã xác định.
- Nếu thay đổi ảnh hưởng filter, sorting, total count hoặc aggregate, chỉ
  reconcile hoặc invalidate query liên quan.
- Không tự động fetch lại mọi module hoặc mọi collection.

## 6. Cập nhật DOM có chọn lọc

- Cập nhật item, row, card hoặc panel bị ảnh hưởng; giữ nguyên các sibling
  không đổi.
- Không thay thế toàn bộ page, table hoặc application root cho một thay đổi
  nhỏ.
- Tránh dùng `innerHTML` cho cập nhật thông thường; dùng Factory Functions và
  `replaceChildren` trên subtree nhỏ khi cần.
- Reuse component instance khi identity và lifecycle còn hợp lệ.
- Không đăng ký lặp event listener. Component có lifecycle phải cleanup bằng
  controller hoặc cleanup scope.
- Không tạo duplicate `id`; label, dialog và control phải liên kết đúng bằng
  `for`, `aria-labelledby` hoặc `aria-controls`.
- Khi chuyển route SPA, chỉ thay đổi module nội dung cần thiết và giữ layout
  dùng chung.

## 7. Loading, empty và error state

Mỗi màn hình gọi API phải định nghĩa đủ bốn trạng thái:

1. **Loading:** khóa thao tác có thể gây request trùng, đặt `aria-busy="true"`
   trên vùng dữ liệu và giữ kích thước layout ổn định.
2. **Success:** hiển thị dữ liệu canonical, cập nhật status và pagination.
3. **Empty:** hiển thị thông báo rõ ràng cùng thao tác tiếp theo nếu có.
4. **Error:** giữ state hợp lệ gần nhất, hiển thị lỗi có thể xử lý và cho phép
   retry; không xóa dữ liệu hợp lệ chỉ vì request phụ thất bại.

Thông báo phải dùng token semantic, không dùng màu hoặc style riêng cho từng
endpoint.

## 8. Modal và form

- Form thêm/sửa dùng component form và input dùng chung trong `ui/lib/`.
- Modal dùng native `<dialog>` hoặc controller dialog hiện có, đặt focus hợp
  lý và đóng được bằng nút Hủy hoặc phím Escape.
- Sau khi lưu thành công, đóng modal rồi cập nhật đúng resource trong list.
- Khi lỗi validation hoặc API, giữ nguyên dữ liệu form để người dùng sửa và
  thử lại.
- Checkbox, label và trạng thái phải nằm trong một hàng flex được căn chỉnh;
  label phải có thể kích hoạt control.
- Không mở browser popup/window cho thao tác thêm hoặc sửa.

## 9. Optimistic UI và request cũ

Optimistic UI là tùy chọn, không phải mặc định. Nếu dùng, module phải:

1. lưu state trước thay đổi;
2. áp dụng thay đổi tạm thời;
3. gửi request;
4. reconcile với response canonical khi thành công;
5. rollback khi thất bại;
6. ngăn response cũ ghi đè response mới.

Với thao tác xóa hoặc thao tác quan trọng, ưu tiên cập nhật sau khi backend xác
nhận.

## 10. Kiểm thử bắt buộc

Test của module phải kiểm tra:

- chỉ resource mục tiêu thay đổi;
- response canonical được dùng trong state;
- state, DOM node, filter, sorting, pagination và selection không liên quan
  được giữ nguyên;
- lỗi request không làm mất state hợp lệ và có thể retry;
- response cũ không ghi đè response mới;
- event listener không bị đăng ký trùng;
- create, update và delete không reload toàn trang;
- trạng thái loading, empty và error có đúng ARIA và token thiết kế.

Chạy kiểm tra trước khi hoàn tất:

```bash
npm run check
rg -n "gradient|shadow-|box-shadow|rounded-(xl|2xl|3xl)" ui/src ui/lib
```

## 11. Nguyên tắc kết thúc

**Fetch tối thiểu. Cập nhật có chọn lọc. Render tăng dần. Giữ nguyên mọi thứ
không bị ảnh hưởng.**

Mọi thay đổi UI phải đồng thời đúng với quy trình dữ liệu trong tài liệu này
và các token, typography, radius, border, focus rule trong `design.md`.
