export const groups = [
  ["website", "Website", [["site.name", "Tên website", "text", 255], ["site.description", "Mô tả", "textarea", 2000], ["site.url", "URL website", "url"], ["site.logo_media_id", "Logo", "media"]]],
  ["localization", "Địa phương", [["site.locale", "Ngôn ngữ", "select"], ["site.timezone", "Múi giờ IANA", "timezone"]]],
  ["commerce", "Bán hàng", [["shop.country", "Quốc gia", "select"], ["shop.currency", "Tiền tệ", "select"], ["shop.number_of_decimals", "Số chữ số thập phân", "number"], ["shop.currency_position", "Vị trí ký hiệu tiền tệ", "select"]]],
  ["units", "Đơn vị", [["shop.weight_unit", "Đơn vị khối lượng", "select"], ["shop.dimension_unit", "Đơn vị kích thước", "select"], ["shop.thousand_separator", "Dấu phân cách hàng nghìn", "select"], ["shop.decimal_separator", "Dấu thập phân", "select"]]],
  ["contact", "Liên hệ", [["shop.phone", "Điện thoại", "text", 40], ["shop.email", "Email", "email", 254], ["shop.address", "Địa chỉ", "address"]]],
  ["identity", "Nhận diện", [["site.favicon_media_id", "Favicon", "media"], ["shop.business_name", "Tên doanh nghiệp", "text", 255], ["shop.tax_code", "Mã số thuế", "text", 50]]],
];
export const addressFields = [["address_line", "Địa chỉ", 500], ["address_line_2", "Địa chỉ bổ sung", 500], ["ward", "Phường / xã", 150], ["province", "Tỉnh / thành phố", 150], ["country_code", "Mã quốc gia", 2], ["postal_code", "Mã bưu chính", 20]];
