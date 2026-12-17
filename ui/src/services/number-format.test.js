import { expect, it } from "vitest";
import { configureNumberFormat, formatMoney, formatNumber } from "./number-format.js";
it("uses configured separators, precision and currency position with exact rounding", () => {
  configureNumberFormat({ "shop.thousand_separator": ".", "shop.decimal_separator": ",", "shop.number_of_decimals": 2, "shop.currency_position": "right_space" });
  expect(formatMoney("1234.5", "VND")).toBe("1.234,50 ₫");
  expect(formatMoney("999.995", "VND")).toBe("1.000,00 ₫");
  expect(formatNumber("9007199254740993.12")).toBe("9.007.199.254.740.993,12");
  configureNumberFormat({ "shop.thousand_separator": ",", "shop.decimal_separator": ".", "shop.number_of_decimals": 0, "shop.currency_position": "left" });
  expect(formatMoney("1234.5", "USD")).toBe("US$1,235");
});
