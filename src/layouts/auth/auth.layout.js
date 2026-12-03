import { appConfig } from "@src/config/app.config.js";
import "./auth.layout.css";

export default function AuthLayout({ onRouteChange }) {
	const el = document.createElement("div");
	el.className = "auth-layout";

	el.innerHTML = `
    <aside class="auth-layout__intro">
      <a href="/" data-navigo class="auth-layout__brand">${appConfig.APP_NAME}</a>
      <div class="auth-layout__message">
        <p class="auth-layout__title" data-intro-title></p>
        <p class="auth-layout__text" data-intro-text></p>
      </div>
    </aside>
    <main class="auth-layout__content" data-outlet></main>
  `;

	const title = el.querySelector("[data-intro-title]");
	const text = el.querySelector("[data-intro-text]");

	onRouteChange((route) => {
		title.textContent = route.intro?.title ?? appConfig.APP_TAGLINE;
		text.textContent = route.intro?.text ?? "";
	});

	return el;
}
