/**
 * @file Wires the question form's DOM events to the page's handlers.
 * Location: src/pages/question-form/question-form.events.js
 */

/**
 * @param {HTMLFormElement} form
 * @param {Object} handlers
 * @param {() => void} handlers.onSubmit
 * @param {() => void} handlers.onInput   any field changed (redraw previews)
 * @returns {() => void} cleanup
 */
export function questionFormEvents(form, { onSubmit, onInput }) {
	let frame = 0;

	const handleSubmit = (event) => {
		event.preventDefault();
		onSubmit();
	};

	// KaTeX is not free: at most one redraw per frame, however fast they type.
	const handleInput = () => {
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(onInput);
	};

	form.addEventListener('submit', handleSubmit);
	form.addEventListener('input', handleInput);
	form.addEventListener('change', handleInput); // the formulas checkbox

	return () => {
		cancelAnimationFrame(frame);
		form.removeEventListener('submit', handleSubmit);
		form.removeEventListener('input', handleInput);
		form.removeEventListener('change', handleInput);
	};
}
