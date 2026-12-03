import "./public.layout.css";
import { appConfig } from "@src/config/app.config.js";
import { themeManager, THEME_PREFERENCES } from "@src/core/theme-manager.js";
import { getUserId } from "@src/services/api/auth.service.js";
import { escapeHtml } from "@src/utils/dom/escape-html.js";

const THEME_LABELS = { system: "System", light: "Light", dark: "Dark" };

/** Contact links that have a value in app.config.js; empty ones are skipped. */
function contactLinks() {
	const { email, whatsapp, telegram } = appConfig.CONTACT ?? {};
	return [
		email && { href: `mailto:${email}`, icon: "bi-envelope", label: "Email" },
		whatsapp && {
			href: `https://wa.me/${whatsapp}`,
			icon: "bi-whatsapp",
			label: "WhatsApp",
		},
		telegram && {
			href: `https://t.me/${telegram}`,
			icon: "bi-telegram",
			label: "Telegram",
		},
	]
		.filter(Boolean)
		.map(
			(c) => `
      <li>
        <a href="${escapeHtml(c.href)}" target="_blank" rel="noopener noreferrer" class="public-layout__contact">
          <i class="bi ${c.icon}" aria-hidden="true"></i><span>${c.label}</span>
        </a>
      </li>`,
		)
		.join("");
}

export default function PublicLayout({ onDestroy, onRouteChange }) {
	const el = document.createElement("div");
	el.className = "public-layout";

	el.innerHTML = `
    <header class="public-layout__header">
      <a href="/" data-navigo class="public-layout__brand">${appConfig.APP_NAME}</a>
      <nav class="public-layout__nav" aria-label="Account" data-nav></nav>
    </header>

    <main class="public-layout__content" data-outlet></main>

    <footer class="public-layout__footer">
      <div class="public-layout__footer-grid">
        <div class="public-layout__footer-about">
          <p class="public-layout__footer-brand">${appConfig.APP_NAME}</p>
          <p>${appConfig.APP_TAGLINE}</p>
        </div>

        <nav aria-label="Practice">
          <h2>Practice</h2>
          <ul>
            <li><a href="/subjects" data-navigo>Start practising</a></li>
            <li><a href="/setup" data-navigo>Set up an exam</a></li>
          </ul>
        </nav>

        <div>
          <h2>Exams</h2>
          <ul>
            <li>JAMB UTME</li>
            <li>WAEC</li>
            <li>NECO <span class="public-layout__soon">Coming soon</span></li>
          </ul>
        </div>

        <nav aria-label="Account" data-footer-account>
          <h2>Account</h2>
          <ul data-footer-account-list></ul>
        </nav>

        ${
					contactLinks()
						? `<div><h2>Contact</h2><ul>${contactLinks()}</ul></div>`
						: ""
				}
      </div>

      <div class="public-layout__footer-bar">
        <small>&copy; ${new Date().getFullYear()} ${appConfig.APP_NAME}</small>
        <div class="public-layout__theme" role="group" aria-label="Theme">
          ${THEME_PREFERENCES.map(
						(p) =>
							`<button type="button" data-theme="${p}" aria-pressed="false">${THEME_LABELS[p]}</button>`,
					).join("")}
        </div>
      </div>
    </footer>
  `;

	const nav = el.querySelector("[data-nav]");
	const accountList = el.querySelector("[data-footer-account-list]");
	const themeButtons = el.querySelectorAll("[data-theme]");

	let destroyed = false;

	/** Header + footer account links, from the locally stored session (no network). */
	const renderAccount = async () => {
		const loggedIn = Boolean(await getUserId());
		if (destroyed) return;

		nav.innerHTML = loggedIn
			? `<a href="/subjects" data-navigo class="public-layout__cta">Practice</a>
         <a href="/settings" data-navigo class="public-layout__icon" aria-label="Settings">
           <i class="bi bi-person-circle" aria-hidden="true"></i>
         </a>`
			: `<a href="/login" data-navigo class="public-layout__link">Log in</a>
         <a href="/signup" data-navigo class="public-layout__cta">Sign up</a>`;

		accountList.innerHTML = loggedIn
			? `<li><a href="/settings" data-navigo>Settings</a></li>
         <li><a href="/history" data-navigo>History</a></li>`
			: `<li><a href="/login" data-navigo>Log in</a></li>
         <li><a href="/signup" data-navigo>Sign up</a></li>`;
	};

	const markTheme = () => {
		for (const button of themeButtons) {
			button.setAttribute(
				"aria-pressed",
				String(button.dataset.theme === themeManager.preference),
			);
		}
	};

	const handleClick = (event) => {
		const button = event.target.closest("[data-theme]");
		if (!button) return;
		themeManager.set(button.dataset.theme);
		markTheme();
	};

	el.addEventListener("click", handleClick);
	markTheme();
	renderAccount();
	onRouteChange(renderAccount); // re-check after each page mounts (cheap, local)

	onDestroy(() => {
		destroyed = true;
		el.removeEventListener("click", handleClick);
	});

	return el;
}
