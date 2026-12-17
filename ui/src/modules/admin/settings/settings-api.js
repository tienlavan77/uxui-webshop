import { request } from "../../../services/auth.js";

export const loadSettings = (signal) => Promise.all([
  request("/api/admin/settings", { signal }),
  request("/api/admin/settings/schema", { signal }),
]);
export const saveSettings = (settings, signal) => request("/api/admin/settings", {
  method: "PATCH", body: JSON.stringify({ settings }), signal,
});
