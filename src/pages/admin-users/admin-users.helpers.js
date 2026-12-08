/**
 * @file Pure helpers for the users page (no DOM, easy to test).
 * Location: src/pages/admin-users/admin-users.helpers.js
 */

export const PAGE_SIZE = 20;

/** @type {Array<{ value: 'member'|'moderator'|'admin', label: string, article: string, can: string }>} */
export const ROLES = [
	{ value: 'member', label: 'Member', article: 'a', can: 'practise exams' },
	{ value: 'moderator', label: 'Moderator', article: 'a', can: 'practise exams, and add, edit and retire questions' },
	{ value: 'admin', label: 'Admin', article: 'an', can: 'do everything, including managing users' },
];

export const ROLE_FILTERS = [{ value: 'all', label: 'All roles' }, ...ROLES.map(({ value, label }) => ({ value, label }))];

const roleInfo = (role) => ROLES.find((r) => r.value === role) ?? ROLES[0];

/** @param {{ displayName: string|null, email: string }} user */
export const nameOf = (user) => user.displayName?.trim() || user.email;

/** First letter for the avatar circle. */
export const initialOf = (user) => nameOf(user).trim().charAt(0).toUpperCase() || '?';

/** "3 exams", "1 exam", "0 exams". */
export const examsLabel = (count) => `${count} ${count === 1 ? 'exam' : 'exams'}`;

/**
 * "4 Dec 2026", or '' for a missing or bad date.
 * @param {string} iso
 */
export function joinedLabel(iso) {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return '';
	return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

/**
 * The small grey line under a name. Leaves the email out when it is already the title.
 * @param {{ displayName: string|null, email: string, examsStarted: number, joinedAt: string }} user
 */
export function subline(user) {
	const parts = [];
	if (user.displayName?.trim()) parts.push(user.email);
	parts.push(examsLabel(user.examsStarted));
	const joined = joinedLabel(user.joinedAt);
	if (joined) parts.push(`Joined ${joined}`);
	return parts.join(' · ');
}

/**
 * The question asked before a role changes, in plain words.
 * @param {{ displayName: string|null, email: string }} user
 * @param {'member'|'moderator'|'admin'} role
 */
export function confirmText(user, role) {
	const { article, label, can } = roleInfo(role);
	return `Make ${nameOf(user)} ${article} ${label.toLowerCase()}? They will be able to ${can}.`;
}

/** "Ada Obi is now a moderator." */
export function changedText(user, role) {
	const { article, label } = roleInfo(role);
	return `${nameOf(user)} is now ${article} ${label.toLowerCase()}.`;
}

/**
 * @param {number} total
 * @param {number} pageSize
 * @returns {number} at least 1
 */
export const pageCount = (total, pageSize = PAGE_SIZE) => Math.max(1, Math.ceil(total / pageSize));

/**
 * Wraps a function so it only runs after `ms` of quiet (search-as-you-type).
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
