/**
 * @file Forgot-password view: the email form, then a "check your inbox" panel.
 * Location: src/pages/forgot-password/forgot-password.view.js
 *
 * Form styles come from the shared src/styles/forms.css and buttons.css.
 */
import { escapeHtml } from '@src/utils/dom/escape-html.js';

export function ForgotPasswordView() {
	const el = document.createElement('section');
	el.className = 'forgot';

	el.innerHTML = `
    <div data-form-panel>
      <header class="form-header">
        <h1>Forgot your password?</h1>
        <p>Enter your email and we'll send you a link to set a new one.</p>
      </header>

      <form class="form" novalidate>
        <div class="field">
          <label class="field__label" for="forgot-email">Email</label>
          <input class="field__input" id="forgot-email" name="email" type="email" autocomplete="email" inputmode="email" required />
          <p class="field__error" data-error-for="email" hidden></p>
        </div>

        <p class="form__error" role="alert" data-form-error hidden></p>

        <button type="submit" class="btn btn--primary btn--block" data-submit>Send reset link</button>
      </form>
    </div>

    <div class="forgot__sent" role="status" data-sent hidden>
      <i class="bi bi-envelope-check" aria-hidden="true"></i>
      <h1>Check your inbox</h1>
      <p data-sent-text></p>
      <button type="button" class="forgot__again" data-again>Use a different email</button>
    </div>

    <p class="form-footer"><a href="/login" data-navigo>Back to log in</a></p>
  `;

	const formPanel = el.querySelector('[data-form-panel]');
	const sentPanel = el.querySelector('[data-sent]');
	const sentText = el.querySelector('[data-sent-text]');
	const form = el.querySelector('form');
	const submitBtn = el.querySelector('[data-submit]');
	const formErrorEl = el.querySelector('[data-form-error]');
	const fieldErrorEls = el.querySelectorAll('[data-error-for]');

	let wasSent = false;

	/**
	 * @param {{ status?: 'idle'|'submitting'|'sent', email?: string,
	 *   formError?: string|null, fieldErrors?: Record<string, string> }} state
	 */
	const setState = ({ status = 'idle', email = '', formError = null, fieldErrors = {} } = {}) => {
		const sent = status === 'sent';
		const submitting = status === 'submitting';

		formPanel.hidden = sent;
		sentPanel.hidden = !sent;

		if (sent) {
			sentText.innerHTML = `If an account exists for <strong>${escapeHtml(email)}</strong>, a reset link is on its way. It can take a minute, so check your spam folder too.`;
		}

		submitBtn.disabled = submitting;
		submitBtn.textContent = submitting ? 'Sending…' : 'Send reset link';

		formErrorEl.textContent = formError ?? '';
		formErrorEl.hidden = !formError;

		for (const node of fieldErrorEls) {
			const message = fieldErrors[node.dataset.errorFor];
			node.textContent = message ?? '';
			node.hidden = !message;
			form.elements[node.dataset.errorFor].setAttribute('aria-invalid', String(Boolean(message)));
		}

		// Coming back from "sent": put the cursor in the email box.
		if (wasSent && !sent) form.elements.email.focus();
		wasSent = sent;
	};

	return { el, form, setState };
}
