import "./styles/style.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import { themeManager } from "./core/theme-manager";
import { initRouter } from "./routes/router";

// import { themeManager } from "./core/theme-manager.js";
// import { initRouter } from "./router/router.js";

themeManager.init(); // 1. theme first, so nothing flashes the wrong colours
initRouter(); // 2. then start matching URLs and mounting pages
