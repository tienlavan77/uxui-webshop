import { loadNumberFormat } from "./services/number-format.js";
/** Browser bootstrap: shared styles/theme and the application History router. */
import "@fontsource/montserrat/300.css";
import "@fontsource/montserrat/400.css";
import "@fontsource/montserrat/500.css";
import "@lib/styles/index.css";
import { initTheme } from "@lib";
import { createRouter } from "./app/router.js";

const destroyTheme = initTheme();
let router;
let disposed = false;
void loadNumberFormat().then(() => { if (!disposed) router = createRouter(document.querySelector("#app")); });
if (import.meta.hot) import.meta.hot.dispose(() => { disposed = true; router?.destroy(); destroyTheme(); });
