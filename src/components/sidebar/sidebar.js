import "./sidebar.css";
import { appConfig } from "@src/config/app.config.js";
import { ROLE_RANK } from "@src/core/constants.js";
import { getCurrentUser, signOut } from "@src/services/api/auth.service.js";

/**
 * @typedef {Object} NavItem
 * @property {string} href
 * @property {string} label
 * @property {string} icon - Bootstrap Icons class.
 * @property {'member'|'moderator'|'admin'} minRole - Lowest role that sees the link.
 */

/** @type {NavItem[]} */

// Order = order on screen. Five items still fit the mobile bottom bar.
const NAV_ITEMS = [
	{
		href: "/dashboard",
		label: "Dashboard",
		icon: "bi-grid-1x2",
		minRole: "member",
	},
	{
		href: "/subjects",
		label: "Practice",
		icon: "bi-journal-check",
		minRole: "member",
	},
	{
		href: "/history",
		label: "History",
		icon: "bi-clock-history",
		minRole: "member",
	},
	{ href: "/settings", label: "Settings", icon: "bi-gear", minRole: "member" },
	{
		href: "/admin",
		label: "Admin",
		icon: "bi-speedometer2",
		minRole: "admin",
	},
	{ href: "/admin/users", label: "Users", icon: "bi-people", minRole: "admin" },
];

/**
 * App navigation: sidebar on desktop, bottom bar on mobile (CSS switches).
 *
 * @param {Object} hooks - Passed down from the app layout.
 * @param {(fn: Function) => void} hooks.onDestroy - Runs fn when the layout is removed.
 * @param {(fn: Function) => void} hooks.onRouteChange - Runs fn after every page mount.
 * @returns {HTMLElement}
 */
export function createSidebar({ onDestroy, onRouteChange }) {
	const el = document.createElement("nav");
	el.className = "sidebar";
	el.setAttribute("aria-label", "Main");

	let role = "member"; // app routes already require at least member
	let destroyed = false;

	/** Marks the link matching the current URL (CSS styles [aria-current]). */
	const markActive = () => {
		const path = location.pathname;

		for (const link of el.querySelectorAll(".sidebar__link")) {
			const href = link.getAttribute("href");
			const active = path === href || path.startsWith(`${href}/`);

			if (active) link.setAttribute("aria-current", "page");
			else link.removeAttribute("aria-current");
		}
	};

	const render = () => {
		const items = NAV_ITEMS.filter(
			(i) => ROLE_RANK[role] >= ROLE_RANK[i.minRole],
		);

		el.innerHTML = `
      <a href="/" data-navigo class="sidebar__brand">${appConfig.APP_NAME}</a>
      <ul class="sidebar__list">
        ${items
					.map(
						(i) => `
          <li>
            <a href="${i.href}" data-navigo class="sidebar__link">
              <i class="bi ${i.icon}" aria-hidden="true"></i>
              <span>${i.label}</span>
            </a>
          </li>`,
					)
					.join("")}
      </ul>
      <button type="button" class="sidebar__logout" data-logout>
        <i class="bi bi-box-arrow-right" aria-hidden="true"></i>
        <span>Log out</span>
      </button>
    `;

		markActive();
	};

	/**
	 * Logs out, then does a full page load to /login.
	 * The reload is deliberate: it wipes every bit of in-memory state
	 * (AppStore, caches, listeners) so nothing from this user survives.
	 */
	const logout = async (button) => {
		button.disabled = true;

		const { error } = await signOut();

		if (error) {
			console.error("Logout failed:", error);
			button.disabled = false;
			return;
		}

		location.assign("/login");
	};

	// One listener on the nav survives every render() (innerHTML replaces the buttons).
	el.addEventListener("click", (event) => {
		const button = event.target.closest("[data-logout]");
		if (button) logout(button);
	});

	render(); // sync: member links show immediately

	// Admins get their extra link once the real role is known.
	getCurrentUser()
		.then((user) => {
			if (destroyed || !user || user.role === role) return;
			role = user.role;
			render();
		})
		.catch((error) => console.error("Sidebar role lookup failed:", error));

	onRouteChange(markActive);
	onDestroy(() => {
		destroyed = true;
	});

	return el;
}
