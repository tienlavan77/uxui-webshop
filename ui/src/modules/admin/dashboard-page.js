/** Dashboard composition with clearly marked demonstration data. */
import { createBadge, createCard, createDataTable, createElement } from "@lib";
import { createStatCard } from "./components/stat-card.js";
import { createRevenueChart } from "./components/revenue-chart.js";

export function createDashboardPage() {
  const table = createDataTable({
    ariaLabel: "Đơn hàng minh họa",
    columns: [
      { id: "id", header: "Đơn hàng" }, { id: "customer", header: "Khách hàng", cell: ({ value }) => createElement("div", {
        className: "flex items-center gap-3",
        children: [
          createElement("span", { className: "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-light text-primary", text: value.split(" ").slice(-2).map((part) => part[0]).join("") }),
          createElement("span", { className: "font-light", text: value }),
        ],
      }) },
      { id: "product", header: "Sản phẩm" }, { id: "total", header: "Tổng tiền" },
      { id: "status", header: "Trạng thái", cell: ({ row }) => createBadge({ children: row.status, variant: row.status === "Hoàn tất" ? "success" : "secondary" }) },
    ],
    data: [
      { id: "#WS-1024", customer: "Nguyễn Minh Anh", product: "Túi Everyday", total: "890.000 ₫", status: "Hoàn tất" },
      { id: "#WS-1023", customer: "Trần Hoàng Nam", product: "Giày Classic", total: "1.250.000 ₫", status: "Đang xử lý" },
      { id: "#WS-1022", customer: "Lê Thanh Hà", product: "Áo Linen", total: "650.000 ₫", status: "Hoàn tất" },
      { id: "#WS-1021", customer: "Phạm Tuấn Kiệt", product: "Balo Urban", total: "980.000 ₫", status: "Đang giao" },
    ],
  });
  const page = createElement("div", { className: "space-y-6", children: [
    createElement("div", { className: "flex flex-wrap items-end justify-between gap-3", children: [
      createElement("div", { children: [createElement("p", { className: "mb-1 text-xs text-muted-foreground", text: "Quản trị / Tổng quan" }), createElement("h1", { className: "text-2xl font-light", text: "Tổng quan cửa hàng" })] }),
      createBadge({ children: "Dữ liệu minh họa · Chưa kết nối API", variant: "outline" }),
    ] }),
    createElement("div", { className: "grid gap-5 sm:grid-cols-2 xl:grid-cols-4", children: [
      createStatCard({ label: "Doanh thu", value: "128,5 tr ₫", change: "+12,8%", symbol: "revenue" }),
      createStatCard({ label: "Đơn hàng", value: "1.248", change: "+8,2%", symbol: "orders" }),
      createStatCard({ label: "Khách hàng", value: "892", change: "+6,4%", symbol: "customers" }),
      createStatCard({ label: "Sản phẩm", value: "356", change: "+4,1%", symbol: "products" }),
    ] }),
    createElement("div", { className: "grid gap-6 xl:grid-cols-[2fr_1fr]", children: [
      createRevenueChart(),
      createCard({ className: "p-6", children: [
        createElement("h2", { className: "text-lg font-light", text: "Nguồn đơn hàng" }),
        createElement("p", { className: "mt-1 text-sm text-muted-foreground", text: "Phân bổ theo kênh bán hàng" }),
        ...[["Website", "68%", "w-[68%]"], ["Ứng dụng", "24%", "w-[24%]"], ["Khác", "8%", "w-[8%]"]].map(([label, value, width]) => createElement("div", { className: "mt-7", children: [
          createElement("div", { className: "mb-3 flex justify-between text-sm", children: [label, createElement("span", { className: "text-muted-foreground", text: value })] }),
          createElement("div", { className: "h-2 overflow-hidden rounded-full bg-muted", children: createElement("div", { className: `h-full rounded-full bg-primary ${width}` }) }),
        ] })),
      ] }),
    ] }),
    createCard({ className: "p-6", children: [
      createElement("h2", { className: "text-lg font-light", text: "Đơn hàng gần đây" }),
      createElement("p", { className: "mb-5 mt-1 text-sm text-muted-foreground", text: "Các đơn hàng mới nhất của cửa hàng" }),
      createElement("div", { className: "overflow-x-auto", children: table.element }),
    ] }),
  ] });
  page.destroy = table.destroy;
  return page;
}
