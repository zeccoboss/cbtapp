/**
 * @file Validation and error wording shared by the password pages
 * (forgot, reset, settings).
 * Location: src/utils/validation/auth-fields.js
 */

/** Keep this in step with the rule on the signup page. */
export const MIN_PASSWORD_LENGTH = 8;

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export const isEmail = (value) => EMAIL_PATTERN.test(String(value ?? '').trim());

/**
 * Checks a new password and its confirmation.
 * @param {string} password
 * @param {string} confirm
 * @returns {{ password?: string, confirm?: string }} field -> message; empty object means valid
 */
export function validateNewPassword(password, confirm) {
	const errors = {};

	if (!password) errors.password = 'Enter a new password.';
	else if (password.length < MIN_PASSWORD_LENGTH) {
		errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
	}

	if (!confirm) errors.confirm = 'Type the password again.';
	else if (password !== confirm) errors.confirm = "The passwords don't match.";

	return errors;
}

/**
 * Turns a Supabase auth error into a sentence a student can act on.
 * @param {{ code?: string, name?: string, status?: number, message?: string }|null} error
 * @returns {string}
 */
export function authErrorMessage(error) {
	const code = error?.code ?? '';
	const message = String(error?.message ?? '').toLowerCase();

	if (
		code === 'over_email_send_rate_limit' ||
		code === 'over_request_rate_limit' ||
		error?.status === 429 ||
		message.includes('rate limit')
	) {
		return 'Too many attempts. Wait a few minutes, then try again.';
	}
	if (code === 'same_password') return 'Your new password must be different from the old one.';
	if (code === 'weak_password') return 'That password is too easy to guess. Try a longer or less common one.';
	if (code === 'reauthentication_needed' || code === 'reauthentication_not_valid') {
		return 'For security, log out, log in again, then try once more.';
	}
	if (error?.name === 'AuthSessionMissingError' || code === 'session_not_found') {
		return 'Your session has expired. Log in again, then try once more.';
	}
	if (error?.status === 0 || message.includes('failed to fetch') || message.includes('network')) {
		return "Can't reach the server. Check your connection and try again.";
	}
	return 'Something went wrong. Please try again.';
}
