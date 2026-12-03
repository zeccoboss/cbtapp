/**
 * @file Wires the subjects page's DOM events to the page's handlers.
 * Location: src/pages/subjects/subjects.events.js
 *
 * Listeners sit on the page root, not on the inputs, so they keep working
 * after the view re-renders its body (e.g. when the stream changes).
 */

/**
 * @param {HTMLElement} root - the page element (view.el)
 * @param {Object} handlers
 * @param {(streamCode: string) => void} handlers.onStreamChange
 * @param {(subjectId: string, checked: boolean) => void} handlers.onToggle
 * @param {() => void} handlers.onUseRecommended
 * @param {() => void} handlers.onRetry
 * @param {() => void} handlers.onContinue
 * @returns {() => void} removes every listener
 */
export function subjectsEvents(root, handlers) {
	const handleChange = (event) => {
		const input = event.target;

		if (input.name === 'stream') handlers.onStreamChange(input.value);
		else if (input.name === 'subject') handlers.onToggle(input.value, input.checked);
	};

	const handleClick = (event) => {
		if (event.target.closest('[data-use-recommended]')) handlers.onUseRecommended();
		else if (event.target.closest('[data-retry]')) handlers.onRetry();
	};

	const handleSubmit = (event) => {
		event.preventDefault(); // stop the browser's own submit + reload
		handlers.onContinue();
	};

	root.addEventListener('change', handleChange);
	root.addEventListener('click', handleClick);
	root.addEventListener('submit', handleSubmit);

	return () => {
		root.removeEventListener('change', handleChange);
		root.removeEventListener('click', handleClick);
		root.removeEventListener('submit', handleSubmit);
	};
}
