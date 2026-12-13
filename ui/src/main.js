/** Browser bootstrap: shared styles/theme and the application History router. */
import "@fontsource/montserrat/300.css";
import "@lib/styles/index.css";
import { initTheme } from "@lib";
import { createRouter } from "./app/router.js";

const destroyTheme = initTheme();
const router = createRouter(document.querySelector("#app"));
if (import.meta.hot) import.meta.hot.dispose(() => { router.destroy(); destroyTheme(); });
