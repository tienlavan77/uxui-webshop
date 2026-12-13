import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

const frontendRoot = fileURLToPath(new URL(".", import.meta.url));
const uiRoot = fileURLToPath(new URL("./ui", import.meta.url));

export default defineConfig({
  root: fileURLToPath(new URL("./app", import.meta.url)),
  publicDir: "public",
  cacheDir: fileURLToPath(new URL("./node_modules/.vite/application/", import.meta.url)),
  resolve: {
    alias: {
      "@lib": fileURLToPath(new URL("./ui/lib", import.meta.url)),
      "/src": fileURLToPath(new URL("./ui/src", import.meta.url)),
    },
  },
  server: { proxy: { "/api": { target: "http://127.0.0.1:3030", changeOrigin: false } }, fs: { allow: [frontendRoot, uiRoot] } },
  build: {
    outDir: fileURLToPath(new URL("./ui/dist", import.meta.url)),
    emptyOutDir: true,
  },
  test: {
    root: uiRoot,
    include: ["src/**/*.test.js", "lib/**/*.test.js"],
  },
  plugins: [tailwindcss()],
});
