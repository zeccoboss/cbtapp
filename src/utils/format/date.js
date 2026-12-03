/**
 * @file Date formatting shared by the history page (and the results page,
 * if you want to drop its private copy).
 * Location: src/utils/format/date.js
 */

/**
 * @param {string|null} iso
 * @returns {string} e.g. '5 Dec 2026, 20:41'; empty when there is no date
 */
export const formatDate = (iso) =>
	iso ? new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '';
