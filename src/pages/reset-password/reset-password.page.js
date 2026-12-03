/**
 * @file Reset-password page: where the emailed link lands.
 * Location: src/pages/reset-password/reset-password.page.js
 *
 * The link signs the student in with a short "recovery" session. This page
 * only checks that such a session exists, then lets them choose a password.
 *
 * Route access must be 'public', NOT 'guest': a recovery session counts as
 * logged in, and the guest guard would bounce it straight to /subjects.
 */
import "./reset-password.styles.css";
import { router } from "@src/router/router.js";
import { toast } from "@src/components/toast/toast.js";
import { getUserId, updatePassword } from "@src/services/api/auth.service.js";
import {
	validateNewPassword,
	authErrorMessage,
} from "@src/utils/validation/auth-fields.js";
import { ResetPasswordView } from "./reset-password.view.js";
import { resetEvents } from "./reset-password.events.js";

/**
 * @param {Object} ctx - From mount.js.
 * @param {(fn: Function) => void} ctx.onDestroy
 * @returns {Promise<HTMLElement>}
 */
export default async function ResetPasswordPage({ onDestroy }) {
	const view = ResetPasswordView();

	let busy = false;
	let destroyed = false;

	// getSession waits for the Supabase client to finish reading the link in the
	// URL, so this is reliable even on a fresh page load from the email.
	const userId = await getUserId();
	if (!userId) {
		view.setState({ status: "invalid" });
		return view.el;
	}

	const handleSubmit = async ({ password, confirm }) => {
		if (busy) return; // ignore double taps

		const fieldErrors = validateNewPassword(password, confirm);
		if (Object.keys(fieldErrors).length) {
			view.setState({ fieldErrors });
			return;
		}

		busy = true;
		view.setState({ status: "submitting" });

		try {
			const { error } = await updatePassword(password);
			if (destroyed) return;

			if (error) {
				view.setState({ formError: authErrorMessage(error) });
				return;
			}

			toast({
				message: "Password updated.",
				type: "success",
				id: "password-updated",
			});
			router.navigate("/subjects");
		} catch (error) {
			console.error("Password update failed:", error);
			if (!destroyed) view.setState({ formError: authErrorMessage(null) });
		} finally {
			busy = false;
		}
	};

	onDestroy(resetEvents(view.form, { onSubmit: handleSubmit }));
	onDestroy(() => {
		destroyed = true;
	});

	return view.el;
}
