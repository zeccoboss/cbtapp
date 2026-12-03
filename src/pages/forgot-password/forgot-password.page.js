/**
 * @file Forgot-password page: asks Supabase to email a reset link.
 * Location: src/pages/forgot-password/forgot-password.page.js
 *
 * Supabase answers "success" even when the email has no account, so a
 * stranger can't use this form to find out who is registered. The page
 * says the same thing either way.
 */
import './forgot-password.styles.css';
import { requestPasswordReset } from '@src/services/api/auth.service.js';
import { bindFormDraft } from '@src/utils/dom/form-draft.js';
import { isEmail, authErrorMessage } from '@src/utils/validation/auth-fields.js';
import { ForgotPasswordView } from './forgot-password.view.js';
import { forgotEvents } from './forgot-password.events.js';

/**
 * @param {Object} ctx - From mount.js.
 * @param {(fn: Function) => void} ctx.onDestroy
 * @returns {HTMLElement}
 */
export default function ForgotPasswordPage({ onDestroy }) {
	const view = ForgotPasswordView();

	let busy = false;
	let destroyed = false;

	// Shares the email typed on the login page (passwords are never saved).
	bindFormDraft(view.form, 'draft:auth');

	const handleSubmit = async ({ email }) => {
		if (busy) return; // ignore double taps

		if (!isEmail(email)) {
			view.setState({ fieldErrors: { email: 'Enter a valid email address.' } });
			return;
		}

		busy = true;
		view.setState({ status: 'submitting' });

		try {
			const { error } = await requestPasswordReset(email);
			if (destroyed) return;

			if (error) {
				view.setState({ formError: authErrorMessage(error) });
				return;
			}
			view.setState({ status: 'sent', email });
		} catch (error) {
			console.error('Password reset request failed:', error);
			if (!destroyed) view.setState({ formError: authErrorMessage(null) });
		} finally {
			busy = false;
		}
	};

	onDestroy(
		forgotEvents(view.el, view.form, {
			onSubmit: handleSubmit,
			onAgain: () => view.setState({ status: 'idle' }),
		}),
	);
	onDestroy(() => {
		destroyed = true;
	});

	return view.el;
}
