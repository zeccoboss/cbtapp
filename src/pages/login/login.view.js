/**
 * Login view: header, form, link to signup.
 * Styles come from the shared src/styles/forms.css and buttons.css.
 */
export function LoginView() {
	const el = document.createElement("section");
	el.className = "login";

	el.innerHTML = `
    <header class="form-header">
      <h1>Log in</h1>
      <p>Enter your email and password to continue.</p>
    </header>

    <form class="form" novalidate>
      <div class="field">
        <label class="field__label" for="login-email">Email</label>
        <input class="field__input" id="login-email" name="email" type="email" autocomplete="email" inputmode="email" required />
        <p class="field__error" data-error-for="email" hidden></p>
      </div>

      <div class="field">
			<label class="field__label" for="login-password">Password</label>
			<input class="field__input" id="login-password" name="password" type="password" autocomplete="current-password" required />
			<p class="form-footer"><a href="/forgot-password" data-navigo>Forgot password?</a></p>
        	<p class="field__error" data-error-for="password" hidden></p>
      </div>

      <p class="form__error" role="alert" data-form-error hidden></p>
      <button type="submit" class="btn btn--primary btn--block" data-submit>Log in</button>
    </form>

    <p class="form-footer">New here? <a href="/signup" data-navigo>Create an account</a></p>
  `;

	const form = el.querySelector("form");
	const submitBtn = el.querySelector("[data-submit]");
	const formErrorEl = el.querySelector("[data-form-error]");
	const fieldErrorEls = el.querySelectorAll("[data-error-for]");

	/**
	 * @param {{ status?: 'idle'|'submitting', formError?: string|null, fieldErrors?: Record<string,string> }} state
	 */
	const setState = ({
		status = "idle",
		formError = null,
		fieldErrors = {},
	} = {}) => {
		const submitting = status === "submitting";
		submitBtn.disabled = submitting;
		submitBtn.textContent = submitting ? "Logging in…" : "Log in";

		formErrorEl.textContent = formError ?? "";
		formErrorEl.hidden = !formError;

		for (const node of fieldErrorEls) {
			const name = node.dataset.errorFor;
			const message = fieldErrors[name];
			node.textContent = message ?? "";
			node.hidden = !message;
			form.elements[name].setAttribute(
				"aria-invalid",
				String(Boolean(message)),
			);
		}
	};

	return { el, form, setState };
}
