/** UI-server session API; the browser never receives or stores webshop tokens. */
export async function request(path, { signal, ...options } = {}) {
  let response;
  try {
    response = await fetch(path, { credentials: "same-origin", signal, headers: { Accept: "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}) }, ...options });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("Không thể kết nối máy chủ. Vui lòng thử lại.");
  }
  if (!response.ok) {
    const error = new Error(response.status === 401 ? "Tài khoản hoặc phiên đăng nhập không hợp lệ." : response.status === 403 ? "Bạn không có quyền truy cập." : response.status === 409 ? "Tài khoản đã tồn tại. Vui lòng chọn tài khoản khác." : response.status === 400 ? "Thông tin chưa hợp lệ. Vui lòng kiểm tra lại." : "Dịch vụ tạm thời không khả dụng. Vui lòng thử lại.");
    error.status = response.status;
    if (response.headers?.get("content-type")?.includes("application/json")) {
      try { const body = await response.json(); error.details = body?.error?.errors ?? []; } catch { /* Preserve the HTTP error for malformed responses. */ }
    }
    throw error;
  }
  if (response.status === 204) return null;
  if (!response.headers.get("content-type")?.includes("application/json")) throw new Error("Máy chủ chưa cung cấp API phù hợp.");
  return response.json();
}
export const auth = {
  register: (values, options) => request("/api/auth/register", { ...options, method: "POST", body: JSON.stringify(values) }),
  login: (credentials, options) => request("/api/auth/login", { ...options, method: "POST", body: JSON.stringify(credentials) }),
  session: (options) => request("/api/me", options),
  logout: (options) => request("/api/auth/logout", { ...options, method: "POST" }),
};

/** Restrict post-login navigation to local paths, excluding login loops and parser ambiguities. */
export function safeNext(value) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\s%]/.test(value)) return "/";
  const url = new URL(value, "https://local.invalid");
  if (url.origin !== "https://local.invalid" || url.pathname === "/login" || url.pathname.startsWith("/login/")) return "/";
  return url.pathname + url.search + url.hash;
}
