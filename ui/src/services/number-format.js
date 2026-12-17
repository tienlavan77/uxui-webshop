import { request } from "./auth.js";

const defaults = { "shop.thousand_separator": ".", "shop.decimal_separator": ",", "shop.number_of_decimals": 0, "shop.currency_position": "right_space", "shop.currency": "VND" };
let settings = { ...defaults };

export function configureNumberFormat(values) {
  const next = { ...settings };
  for (const key of Object.keys(defaults)) if (Object.hasOwn(values, key)) next[key] = values[key];
  if (![".", ",", " ", ""].includes(next["shop.thousand_separator"]) || ![".", ","].includes(next["shop.decimal_separator"]) || next["shop.thousand_separator"] === next["shop.decimal_separator"]) return;
  if (!Number.isInteger(next["shop.number_of_decimals"]) || next["shop.number_of_decimals"] < 0 || next["shop.number_of_decimals"] > 4) return;
  if (!["left", "right", "left_space", "right_space"].includes(next["shop.currency_position"])) return;
  settings = next;
}
export async function loadNumberFormat() {
  try { configureNumberFormat(await request("/api/settings/public")); } catch { /* Keep defaults when public settings are unavailable. */ }
}

/** Format API decimal strings without converting exact monetary amounts to floating point. */
export function formatNumber(value, { decimals = settings["shop.number_of_decimals"], trim = false } = {}) {
  if (value === null || value === undefined || value === "") return "—";
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(value));
  if (!match) return "—";
  const fraction = match[3] ?? "";
  let scaled = BigInt(match[2]) * 10n ** BigInt(decimals) + BigInt(fraction.slice(0, decimals).padEnd(decimals, "0") || "0");
  if (Number(fraction[decimals] ?? "0") >= 5) scaled += 1n;
  const digits = scaled.toString().padStart(decimals + 1, "0");
  const whole = (decimals ? digits.slice(0, -decimals) : digits).replace(/\B(?=(\d{3})+(?!\d))/g, () => settings["shop.thousand_separator"]);
  let remainder = decimals ? digits.slice(-decimals) : "";
  if (trim) remainder = remainder.replace(/0+$/, "");
  return `${match[1] && scaled !== 0n ? "-" : ""}${whole}${remainder ? settings["shop.decimal_separator"] + remainder : ""}`;
}
export function formatMoney(value, currency = settings["shop.currency"]) {
  const number = formatNumber(value);
  if (number === "—") return number;
  let symbol = currency;
  try { symbol = new Intl.NumberFormat("vi-VN", { style: "currency", currency }).formatToParts(0).find((part) => part.type === "currency")?.value ?? currency; } catch { /* Preserve unknown currency codes. */ }
  const position = settings["shop.currency_position"];
  const space = position.endsWith("_space") ? " " : "";
  return position.startsWith("left") ? `${symbol}${space}${number}` : `${number}${space}${symbol}`;
}
