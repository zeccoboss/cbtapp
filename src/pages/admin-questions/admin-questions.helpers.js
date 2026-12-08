/**
 * @file Pure helpers for the question list (no DOM, easy to test).
 * Location: src/pages/admin-questions/admin-questions.helpers.js
 */

export const PAGE_SIZE = 20;

export const STATUS_OPTIONS = [
	{ value: 'all', label: 'All questions' },
	{ value: 'active', label: 'Active' },
	{ value: 'retired', label: 'Retired' },
];

/**
 * One-line preview of a question. Shows the raw text (formulas as typed, like
 * $x^2$) so the list never needs KaTeX; the edit form has the live preview.
 * @param {string} body
 * @param {number} [max]
 * @returns {string}
 */
export function previewText(body, max = 140) {
	const flat = String(body ?? '')
		.replace(/\s+/g, ' ')
		.trim();
	return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
}

/**
 * @param {number} total
 * @param {number} pageSize
 * @returns {number} at least 1
 */
export function pageCount(total, pageSize = PAGE_SIZE) {
	return Math.max(1, Math.ceil(total / pageSize));
}

/**
 * "Used in 3 exams" / "Not used yet".
 * @param {number} timesUsed
 * @returns {string}
 */
export function usageLabel(timesUsed) {
	if (!timesUsed) return 'Not used yet';
	return `Used in ${timesUsed} ${timesUsed === 1 ? 'exam' : 'exams'}`;
}

/**
 * Wraps a function so it only runs after `ms` of quiet (search-as-you-type).
 * The returned function has .cancel() for cleanup.
 * @template {(...args: any[]) => void} F
 * @param {F} fn
 * @param {number} ms
 * @returns {F & { cancel: () => void }}
 */
export function debounce(fn, ms) {
	let timer = null;
	const wrapped = (...args) => {
		clearTimeout(timer);
		timer = setTimeout(() => fn(...args), ms);
	};
	wrapped.cancel = () => clearTimeout(timer);
	return /** @type {any} */ (wrapped);
}
