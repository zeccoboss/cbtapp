import "./app.layout.css";
import { createSidebar } from "@src/components/sidebar/sidebar.js";

/**
 * Logged-in pages: navigation + content outlet.
 *
 * @param {Object} hooks - From mount.js.
 * @param {(fn: Function) => void} hooks.onDestroy
 * @param {(fn: Function) => void} hooks.onRouteChange
 * @returns {HTMLElement}
 */
export default function AppLayout({ onDestroy, onRouteChange }) {
	const el = document.createElement("div");
	el.className = "app-layout";

	el.innerHTML = `
    <aside class="app-layout__sidebar" data-sidebar></aside>
    <main class="app-layout__content" data-outlet></main>
  `;

	// The sidebar uses the layout's hooks: onRouteChange to mark the active link,
	// onDestroy to stop work once the layout is gone.
	el.querySelector("[data-sidebar]").append(
		createSidebar({ onDestroy, onRouteChange }),
	);

	return el;
}
