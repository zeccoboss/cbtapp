/**
 * @file Wires the question list's DOM events to the page's handlers.
 * Location: src/pages/admin-questions/admin-questions.events.js
 *
 * Only listens; decides nothing. The page (orchestrator) owns what happens next.
 */
import { debounce } from './admin-questions.helpers.js';

const SEARCH_DELAY_MS = 300;

/**
 * @param {HTMLElement} el   the view's root element
 * @param {Object} handlers
 * @param {() => void} handlers.onFilterChange                 any filter changed
 * @param {(direction: 'prev'|'next') => void} handlers.onPage
 * @param {(id: string, makeActive: boolean) => void} handlers.onToggle
 * @param {() => void} handlers.onRetry
 * @returns {() => void} cleanup (removes listeners, cancels the search timer)
 */
export function adminQuestionsEvents(el, { onFilterChange, onPage, onToggle, onRetry }) {
	const filters = el.querySelector('[data-filters]');
	const search = debounce(onFilterChange, SEARCH_DELAY_MS);

	// Dropdowns apply at once; typing waits for a pause.
	const handleChange = (event) => {
		if (event.target.tagName === 'SELECT') onFilterChange();
	};
	const handleInput = (event) => {
		if (event.target.name === 'search') search();
	};
	// Enter in the search box must not submit/reload the page.
	const handleSubmit = (event) => {
		event.preventDefault();
		search.cancel();
		onFilterChange();
	};

	// One delegated listener: the list is redrawn often, so per-button listeners would be lost.
	const handleClick = (event) => {
		const toggle = event.target.closest('[data-toggle]');
		if (toggle) {
			// data-active="true" means the question is active now, so the click retires it.
			onToggle(toggle.dataset.toggle, toggle.dataset.active !== 'true');
			return;
		}

		const page = event.target.closest('[data-page]');
		if (page) {
			onPage(page.dataset.page);
			return;
		}

		if (event.target.closest('[data-retry]')) onRetry();
	};

	filters.addEventListener('change', handleChange);
	filters.addEventListener('input', handleInput);
	filters.addEventListener('submit', handleSubmit);
	el.addEventListener('click', handleClick);

	return () => {
		search.cancel();
		filters.removeEventListener('change', handleChange);
		filters.removeEventListener('input', handleInput);
		filters.removeEventListener('submit', handleSubmit);
		el.removeEventListener('click', handleClick);
	};
}
