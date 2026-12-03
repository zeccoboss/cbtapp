import { MIN_PASSWORD_LENGTH } from "@src/utils/validation/auth-fields.js";
import { escapeHtml } from "@src/utils/dom/escape-html.js";
import { SECTIONS, THEME_OPTIONS } from "./settings.helpers.js";

const submitBtn = (label) =>
	`<button type="submit" class="btn btn--primary" data-submit data-label="${label}">${label}</button>`;

/** One panel's markup per section. Only the active one is rendered. */
const PANELS = {
	profile: () => `
    <div class="settings__row" data-row="name">
      <div class="settings__row-main">
        <div><p class="settings__label">Display name</p><p class="settings__value" data-name></p></div>
        <button type="button" class="btn btn--text" data-edit="name">Edit</button>
      </div>
      <form class="form settings__edit" data-form="profile" novalidate hidden>
        <div class="field">
          <label class="field__label" for="set-name">Display name</label>
          <input class="field__input" id="set-name" name="displayName" type="text" autocomplete="name" maxlength="60" />
          <p class="field__error" data-error-for="displayName" hidden></p>
        </div>
        <p class="form__error" role="alert" data-form-error hidden></p>
        <div class="settings__actions">
          ${submitBtn("Save")}
          <button type="button" class="btn btn--text" data-cancel="name">Cancel</button>
        </div>
      </form>
    </div>
    <div class="settings__row">
      <div class="settings__row-main">
        <div><p class="settings__label">Email</p><p class="settings__value" data-email></p></div>
      </div>
      <p class="settings__hint">Your email can't be changed here.</p>
    </div>`,

	stream: () => `
    <p class="settings__hint">Used to suggest subjects. You can still pick any subject you like.</p>
    <div class="settings__choices" data-stream-list role="radiogroup" aria-label="Stream"></div>`,

	appearance: () => `
    <div class="settings__choices" role="radiogroup" aria-label="Theme">
      ${THEME_OPTIONS.map(
				(o) => `
        <label class="settings__choice">
          <input type="radio" name="theme" value="${o.value}" />
          <span><strong>${o.label}</strong><small>${o.hint}</small></span>
        </label>`,
			).join("")}
    </div>`,

	account: () => `
    <div class="settings__row" data-row="password">
      <div class="settings__row-main">
        <div><p class="settings__label">Password</p><p class="settings__value">••••••••</p></div>
        <button type="button" class="btn btn--text" data-edit="password">Change</button>
      </div>
      <form class="form settings__edit" data-form="password" novalidate hidden>
        <div class="field">
          <label class="field__label" for="set-pass">New password</label>
          <input class="field__input" id="set-pass" name="password" type="password" autocomplete="new-password" />
          <p class="field__hint">At least ${MIN_PASSWORD_LENGTH} characters.</p>
          <p class="field__error" data-error-for="password" hidden></p>
        </div>
        <div class="field">
          <label class="field__label" for="set-confirm">Confirm new password</label>
          <input class="field__input" id="set-confirm" name="confirm" type="password" autocomplete="new-password" />
          <p class="field__error" data-error-for="confirm" hidden></p>
        </div>
        <p class="form__error" role="alert" data-form-error hidden></p>
        <div class="settings__actions">
          ${submitBtn("Update password")}
          <button type="button" class="btn btn--text" data-cancel="password">Cancel</button>
        </div>
      </form>
    </div>
    <button type="button" class="btn btn--text settings__logout" data-logout>
      <i class="bi bi-box-arrow-right" aria-hidden="true"></i> Log out
    </button>`,
};

/**
 * @param {{ section: string|null }} options - null = list screen on mobile, Profile on desktop.
 */
export function SettingsView({ section }) {
	const active = section ?? "profile";
	const label = SECTIONS.find((s) => s.key === active).label;

	const el = document.createElement("section");
	el.className = "settings";
	el.dataset.mode = section ? "detail" : "list";

	el.innerHTML = `
    <nav class="settings__list" aria-label="Settings sections">
      <h1>Settings</h1>
      <div class="settings__me">
        <span class="settings__avatar" data-avatar>?</span>
        <div><p class="settings__me-name" data-me-name></p><p class="settings__me-email" data-me-email></p></div>
      </div>
      <ul>
        ${SECTIONS.map(
					(s) => `
        <li>
          <a href="/settings/${s.key}" data-navigo class="settings__item"${s.key === active ? " data-active" : ""}>
            <i class="bi ${s.icon}" aria-hidden="true"></i>
            <span>${s.label}</span>
            <i class="bi bi-chevron-right settings__chevron" aria-hidden="true"></i>
          </a>
        </li>`,
				).join("")}
      </ul>
    </nav>

    <div class="settings__panel">
      <a href="/settings" data-navigo class="settings__back"><i class="bi bi-chevron-left" aria-hidden="true"></i> Settings</a>
      <h2>${label}</h2>
      ${PANELS[active]()}
    </div>
  `;

	const forms = {
		profile: el.querySelector('[data-form="profile"]'),
		password: el.querySelector('[data-form="password"]'),
	};

	/** Sets text on an element if this section has it. */
	const text = (selector, value) => {
		const node = el.querySelector(selector);
		if (node) node.textContent = value;
	};

	const me = { name: null, email: "" };

	/** @param {{ name?: string|null, email?: string }} patch */
	const setIdentity = (patch) => {
		Object.assign(me, patch);
		text("[data-me-name]", me.name || "Your account");
		text("[data-me-email]", me.email);
		text("[data-avatar]", (me.name || me.email || "?")[0].toUpperCase());
		text("[data-name]", me.name || "Not set");
		text("[data-email]", me.email);

		const input = forms.profile?.elements.displayName;
		if (input && "name" in patch)
			input.value = input.defaultValue = me.name ?? "";
	};

	/** @param {Array<{code:string,name:string}>} streams @param {string|null} selected */
	const setStreams = (streams, selected) => {
		const list = el.querySelector("[data-stream-list]");
		if (!list) return;
		list.innerHTML = streams
			.map(
				(s) => `
        <label class="settings__choice">
          <input type="radio" name="stream" value="${escapeHtml(s.code)}" />
          <span><strong>${escapeHtml(s.name)}</strong></span>
        </label>`,
			)
			.join("");
		selectStream(selected);
	};

	const selectStream = (code) => {
		const input = el.querySelector(
			`input[name="stream"][value="${CSS.escape(code ?? "")}"]`,
		);
		if (input) input.checked = true;
	};

	const setTheme = (pref) => {
		const input = el.querySelector(`input[name="theme"][value="${pref}"]`);
		if (input) input.checked = true;
	};

	/** Swaps a row between its value display and its edit form. */
	const setEditing = (name, open) => {
		const row = el.querySelector(`[data-row="${name}"]`);
		if (!row) return;
		const form = row.querySelector("form");

		row.querySelector(".settings__row-main").hidden = open;
		form.hidden = !open;

		if (open) form.querySelector("input")?.focus();
		else {
			form.reset(); // name input snaps back to its saved value (defaultValue)
			setFormState(form.dataset.form);
		}
	};

	/** @param {'profile'|'password'} which */
	const setFormState = (
		which,
		{ busy = false, formError = null, fieldErrors = {} } = {},
	) => {
		const form = forms[which];
		if (!form) return;

		const submit = form.querySelector("[data-submit]");
		submit.disabled = busy;
		submit.textContent = busy ? "Saving…" : submit.dataset.label;

		const errorEl = form.querySelector("[data-form-error]");
		errorEl.textContent = formError ?? "";
		errorEl.hidden = !formError;

		for (const node of form.querySelectorAll("[data-error-for]")) {
			const message = fieldErrors[node.dataset.errorFor];
			node.textContent = message ?? "";
			node.hidden = !message;
			form.elements[node.dataset.errorFor].setAttribute(
				"aria-invalid",
				String(Boolean(message)),
			);
		}
	};

	return {
		el,
		active,
		setIdentity,
		setStreams,
		selectStream,
		setTheme,
		setEditing,
		setFormState,
	};
}
