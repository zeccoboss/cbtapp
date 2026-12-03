/**
 * @file Wires the login form's DOM events to the page's handlers.
 * Knows about the DOM, nothing about Supabase.
 */

/**
 * @param {HTMLFormElement} form
 * @param {{ onSubmit: (values: { email: string, password: string }) => void }} handlers
 * @returns {() => void} removes the listener
 */
export function loginEvents(form, { onSubmit }) {
	const handleSubmit = (event) => {
		event.preventDefault(); // stop the browser's own submit + reload

		const data = new FormData(form);
		onSubmit({
			email: String(data.get("email") ?? "").trim(),
			password: String(data.get("password") ?? ""), // never trim passwords
		});
	};

	form.addEventListener("submit", handleSubmit);
	return () => form.removeEventListener("submit", handleSubmit);
}
