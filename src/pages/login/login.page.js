import "./login.styles.css";
import { router } from "@src/routes/router.js";
import { signIn } from "@src/services/api/auth.service.js";
import { LoginView } from "./login.view";
import { loginEvents } from "./login.events";
import { validateLogin, friendlyAuthError } from "./login.helpers.js";

import { bindFormDraft } from "@src/utils/dom/form-draft.js";

router.navigate("/subjects");

export default function LoginPage() {
	const view = LoginView();
	let busy = false;

	const handleSubmit = async ({ email, password }) => {
		if (busy) return; // ignore double taps

		const fieldErrors = validateLogin({ email, password });
		if (Object.keys(fieldErrors).length) {
			view.setState({ fieldErrors });
			return;
		}

		busy = true;
		view.setState({ status: "submitting" });

		try {
			const { error } = await signIn(email, password);
			if (error) {
				view.setState({ formError: friendlyAuthError(error) });
				return;
			}

			const clearDraft = bindFormDraft(view.form, "draft:auth");

			clearDraft();
			router.navigate("/subjects");
		} catch (error) {
			console.error("Login failed:", error);
			view.setState({ formError: friendlyAuthError(null) });
		} finally {
			busy = false;
		}
	};

	loginEvents(view.form, { onSubmit: handleSubmit });

	return view.el;
}
