/**
 * @file Escapes text before it goes into an innerHTML template.
 * Location: src/utils/dom/escape-html.js
 *
 * Anything that comes from the database (subject names, question text...)
 * can be edited by moderators, so it is never trusted as HTML.
 */

const ENTITIES = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;",
};

/**
 * @param {unknown} value
 * @returns {string} safe to place inside HTML text or a quoted attribute
 */
export const escapeHtml = (value) =>
	String(value ?? "").replace(/[&<>"']/g, (char) => ENTITIES[char]);
