/**
 * @file Wires the users list's DOM events to the page's handlers.
 * Location: src/pages/admin-users/admin-users.events.js
 *
 * Only listens; decides nothing. The page (orchestrator) owns what happens next.
 */
import { debounce } from './admin-users.helpers.js';

const SEARCH_DELAY_MS = 300;

/**
 * @param {HTMLElement} el   the view's root element
 * @param {Object} handlers
 * @param {() => void} handlers.onFilterChange
 * @param {(direction: 'prev'|'next') => void} handlers.onPage
 * @param {(userId: string, role: string) => void} handlers.onRoleSelect   a row's dropdown changed
 * @param {() => void} handlers.onConfirm
 * @param {() => void} handlers.onCancel
 * @param {() => void} handlers.onRetry
 * @returns {() => void} cleanup (removes listeners, cancels the search timer)
 */
export function adminUsersEvents(el, { onFilterChange, onPage, onRoleSelect, onConfirm, onCancel, onRetry }) {
	const filters = el.querySelector('[data-filters]');
	const search = debounce(onFilterChange, SEARCH_DELAY_MS);

	// Filter dropdown applies at once; typing waits for a pause.
	const handleFilterChange = (event) => {
		if (event.target.tagName === 'SELECT') onFilterChange();
	};
	const handleFilterInput = (event) => {
		if (event.target.name === 'search') search();
	};
	// Enter in the search box must not submit/reload the page.
	const handleFilterSubmit = (event) => {
		event.preventDefault();
		search.cancel();
		onFilterChange();
	};

	// The list is redrawn often, so these are delegated on the root instead of per row.
	const handleChange = (event) => {
		const select = event.target.closest('[data-role-for]');
		if (select) onRoleSelect(select.dataset.roleFor, select.value);
	};

	const handleClick = (event) => {
		const page = event.target.closest('[data-page]');
		if (page) return onPage(page.dataset.page);

		if (event.target.closest('[data-confirm]')) return onConfirm();
		if (event.target.closest('[data-cancel]')) return onCancel();
		if (event.target.closest('[data-retry]')) onRetry();
	};

	filters.addEventListener('change', handleFilterChange);
	filters.addEventListener('input', handleFilterInput);
	filters.addEventListener('submit', handleFilterSubmit);
	el.addEventListener('change', handleChange);
	el.addEventListener('click', handleClick);

	return () => {
		search.cancel();
		filters.removeEventListener('change', handleFilterChange);
		filters.removeEventListener('input', handleFilterInput);
		filters.removeEventListener('submit', handleFilterSubmit);
		el.removeEventListener('change', handleChange);
		el.removeEventListener('click', handleClick);
	};
}
