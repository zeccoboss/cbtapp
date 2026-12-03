/**
 * @file Wires the results page's DOM events to its handlers.
 * Location: src/pages/results/results.events.js
 */

/**
 * @param {HTMLElement} root - the page element (view.el)
 * @param {Object} handlers
 * @param {(index: number) => void} handlers.onSubject
 * @param {(filter: import('./results.helpers.js').ReviewFilter) => void} handlers.onFilter
 * @param {() => void} handlers.onRetry
 * @returns {() => void} removes the listener
 */
export function resultsEvents(root, handlers) {
	const handleClick = (event) => {
		const button = event.target.closest('button');
		if (!button) return;

		const { dataset } = button;

		if (dataset.subjectIndex !== undefined) handlers.onSubject(Number(dataset.subjectIndex));
		else if (dataset.filter) handlers.onFilter(dataset.filter);
		else if ('retry' in dataset) handlers.onRetry();
	};

	root.addEventListener('click', handleClick);
	return () => root.removeEventListener('click', handleClick);
}
