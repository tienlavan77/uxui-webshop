const STORAGE_KEY = "native-shadcn-theme";
const VALID_THEMES = new Set(["light", "dark", "system"]);
let controller;

function valid(value) { return VALID_THEMES.has(value); }
export function getThemePreference() { try { const value = localStorage.getItem(STORAGE_KEY); return valid(value) ? value : "system"; } catch { return "system"; } }
function systemTheme() { return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light"; }
export function getResolvedTheme(preference = getThemePreference()) { return preference === "system" ? systemTheme() : preference; }
function apply(preference) { if (typeof document === "undefined") return; const resolvedTheme = getResolvedTheme(preference); const root = document.documentElement; root.classList.toggle("dark", resolvedTheme === "dark"); root.dataset.theme = resolvedTheme; root.style.colorScheme = resolvedTheme; document.dispatchEvent(new CustomEvent("native-shadcn:theme-change", { detail: { preference, resolvedTheme } })); }
export function setTheme(preference) { if (!valid(preference)) throw new TypeError(`Invalid theme "${preference}"`); try { localStorage.setItem(STORAGE_KEY, preference); } catch {} apply(preference); }
export function initTheme() { if (typeof window === "undefined") return () => {}; destroyThemeEngine(); controller = new AbortController(); apply(getThemePreference()); const { signal } = controller; const media = window.matchMedia("(prefers-color-scheme: dark)"); media.addEventListener("change", () => { if (getThemePreference() === "system") apply("system"); }, { signal }); window.addEventListener("storage", event => { if (event.key === STORAGE_KEY) apply(valid(event.newValue) ? event.newValue : "system"); }, { signal }); return destroyThemeEngine; }
export function destroyThemeEngine() { controller?.abort(); controller = undefined; }
