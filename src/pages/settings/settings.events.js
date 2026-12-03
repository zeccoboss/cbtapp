/**
 * @param {HTMLElement} root
 * @param {Object} handlers
 * @returns {() => void} removes every listener
 */
export function settingsEvents(root, handlers) {
	const handleClick = (event) => {
		const edit = event.target.closest("[data-edit]");
		if (edit) return handlers.onEdit(edit.dataset.edit, true);

		const cancel = event.target.closest("[data-cancel]");
		if (cancel) return handlers.onEdit(cancel.dataset.cancel, false);

		const logout = event.target.closest("[data-logout]");
		if (logout) handlers.onLogout(logout);
	};

	const handleSubmit = (event) => {
		const form = event.target.closest("[data-form]");
		if (!form) return;
		event.preventDefault();

		const data = new FormData(form);
		if (form.dataset.form === "profile") {
			handlers.onProfile({
				displayName: String(data.get("displayName") ?? "").trim(),
			});
		} else {
			handlers.onPassword({
				password: String(data.get("password") ?? ""), // never trim passwords
				confirm: String(data.get("confirm") ?? ""),
			});
		}
	};

	const handleChange = (event) => {
		const { name, value } = event.target;
		if (name === "stream") handlers.onStream(value);
		if (name === "theme") handlers.onTheme(value);
	};

	root.addEventListener("click", handleClick);
	root.addEventListener("submit", handleSubmit);
	root.addEventListener("change", handleChange);

	return () => {
		root.removeEventListener("click", handleClick);
		root.removeEventListener("submit", handleSubmit);
		root.removeEventListener("change", handleChange);
	};
}
