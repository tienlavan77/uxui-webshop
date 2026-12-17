/** Stable proportions chosen by field role, independent of fetched cell contents. */
const columnWeights = {
  id: 6, featured_image_id: 8, status: 11, account_status: 11,
  actions: 12, values_count: 12, currency_code: 8,
  name: 24, title: 30, description: 28, content: 30, data: 30,
  slug: 18, category: 16, parent_id: 17,
  customer: 24, product: 24, customer_email: 26, email: 26,
  username: 20, product_code: 14, mime_type: 16, created_at: 16,
  total: 15, key: 20,
};

export function sizeAdminColumns(columns) {
  const total = columns.reduce((sum, column) => sum + (columnWeights[column.id] ?? 18), 0);
  return columns.map((column) => ({ ...column, width: column.width ?? `${((columnWeights[column.id] ?? 18) / total * 100).toFixed(3)}%` }));
}
