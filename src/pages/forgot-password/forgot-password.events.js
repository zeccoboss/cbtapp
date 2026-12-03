/**
 * @file Wires the forgot-password page's DOM events to its handlers.
 * Location: src/pages/forgot-password/forgot-password.events.js
 */

/**
 * @param {HTMLElement} root - the page element (view.el)
 * @param {HTMLFormElement} form
 * @param {Object} handlers
 * @param {(values: { email: string }) => void} handlers.onSubmit
 * @param {() => void} handlers.onAgain - "use a different email"
 * @returns {() => void} removes every listener
 */
export function forgotEvents(root, form, { onSubmit, onAgain }) {
	const handleSubmit = (event) => {
		event.preventDefault(); // stop the browser's own submit + reload
		onSubmit({ email: String(new FormData(form).get('email') ?? '').trim() });
	};

	const handleClick = (event) => {
		if (event.target.closest('[data-again]')) onAgain();
	};

	form.addEventListener('submit', handleSubmit);
	root.addEventListener('click', handleClick);

	return () => {
		form.removeEventListener('submit', handleSubmit);
		root.removeEventListener('click', handleClick);
	};
}
