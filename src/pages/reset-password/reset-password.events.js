/**
 * @file Wires the reset-password form's DOM events to the page's handler.
 * Location: src/pages/reset-password/reset-password.events.js
 */

/**
 * @param {HTMLFormElement} form
 * @param {{ onSubmit: (values: { password: string, confirm: string }) => void }} handlers
 * @returns {() => void} removes the listener
 */
export function resetEvents(form, { onSubmit }) {
	const handleSubmit = (event) => {
		event.preventDefault(); // stop the browser's own submit + reload

		const data = new FormData(form);
		onSubmit({
			password: String(data.get('password') ?? ''), // never trim passwords
			confirm: String(data.get('confirm') ?? ''),
		});
	};

	form.addEventListener('submit', handleSubmit);
	return () => form.removeEventListener('submit', handleSubmit);
}
