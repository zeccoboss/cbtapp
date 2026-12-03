/**
 * @file Reset-password view: the new-password form, or a "link expired" panel.
 * Location: src/pages/reset-password/reset-password.view.js
 *
 * Form styles come from the shared src/styles/forms.css and buttons.css.
 */
import { MIN_PASSWORD_LENGTH } from '@src/utils/validation/auth-fields.js';

export function ResetPasswordView() {
	const el = document.createElement('section');
	el.className = 'reset';

	el.innerHTML = `
    <div data-form-panel>
      <header class="form-header">
        <h1>Set a new password</h1>
        <p>Choose a password you haven't used here before.</p>
      </header>

      <form class="form" novalidate>
        <div class="field">
          <label class="field__label" for="reset-password">New password</label>
          <input class="field__input" id="reset-password" name="password" type="password" autocomplete="new-password" required />
          <p class="reset__hint">At least ${MIN_PASSWORD_LENGTH} characters.</p>
          <p class="field__error" data-error-for="password" hidden></p>
        </div>

        <div class="field">
          <label class="field__label" for="reset-confirm">Confirm new password</label>
          <input class="field__input" id="reset-confirm" name="confirm" type="password" autocomplete="new-password" required />
          <p class="field__error" data-error-for="confirm" hidden></p>
        </div>

        <p class="form__error" role="alert" data-form-error hidden></p>

        <button type="submit" class="btn btn--primary btn--block" data-submit>Update password</button>
      </form>
    </div>

    <div class="reset__invalid" role="alert" data-invalid hidden>
      <i class="bi bi-link-45deg" aria-hidden="true"></i>
      <h1>This link has expired</h1>
      <p>The reset link was already used or is too old. Request a new one and try again.</p>
      <a href="/forgot-password" data-navigo class="btn btn--primary btn--block">Request a new link</a>
    </div>
  `;

	const formPanel = el.querySelector('[data-form-panel]');
	const invalidPanel = el.querySelector('[data-invalid]');
	const form = el.querySelector('form');
	const submitBtn = el.querySelector('[data-submit]');
	const formErrorEl = el.querySelector('[data-form-error]');
	const fieldErrorEls = el.querySelectorAll('[data-error-for]');

	/**
	 * @param {{ status?: 'ready'|'submitting'|'invalid', formError?: string|null,
	 *   fieldErrors?: Record<string, string> }} state
	 */
	const setState = ({ status = 'ready', formError = null, fieldErrors = {} } = {}) => {
		const invalid = status === 'invalid';
		const submitting = status === 'submitting';

		formPanel.hidden = invalid;
		invalidPanel.hidden = !invalid;

		submitBtn.disabled = submitting;
		submitBtn.textContent = submitting ? 'Updating…' : 'Update password';

		formErrorEl.textContent = formError ?? '';
		formErrorEl.hidden = !formError;

		for (const node of fieldErrorEls) {
			const message = fieldErrors[node.dataset.errorFor];
			node.textContent = message ?? '';
			node.hidden = !message;
			form.elements[node.dataset.errorFor].setAttribute('aria-invalid', String(Boolean(message)));
		}
	};

	return { el, form, setState };
}
