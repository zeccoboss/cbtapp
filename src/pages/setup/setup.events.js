/**
 * @file Wires the exam setup page's DOM events to the page's handlers.
 * Location: src/pages/setup/setup.events.js
 *
 * Listeners sit on the page root, so they survive the view re-rendering
 * its subject list when the exam changes.
 */

/**
 * @param {HTMLElement} root - the page element (view.el)
 * @param {Object} handlers
 * @param {(value: string) => void} handlers.onExamChange - exam code or FREE_PRACTICE
 * @param {(subjectId: string, checked: boolean) => void} handlers.onToggle
 * @param {(name: 'questionsPerSubject'|'durationMinutes', value: number) => void} handlers.onOptionChange
 * @param {() => void} handlers.onRetry
 * @param {() => void} handlers.onStart
 * @returns {() => void} removes every listener
 */
export function setupEvents(root, handlers) {
	const handleChange = (event) => {
		const input = event.target;

		switch (input.name) {
			case 'exam':
				handlers.onExamChange(input.value);
				break;
			case 'subject':
				handlers.onToggle(input.value, input.checked);
				break;
			case 'questionsPerSubject':
			case 'durationMinutes':
				handlers.onOptionChange(input.name, Number(input.value));
				break;
		}
	};

	const handleClick = (event) => {
		if (event.target.closest('[data-retry]')) handlers.onRetry();
	};

	const handleSubmit = (event) => {
		event.preventDefault(); // stop the browser's own submit + reload
		handlers.onStart();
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
