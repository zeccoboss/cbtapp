/**
 * @file Pure helpers for the exam page. No DOM, no Supabase.
 * Location: src/pages/exam/exam.helpers.js
 */

/** Below this, the timer turns red and a one-time warning toast shows. */
export const LOW_TIME_MS = 5 * 60_000;

const pad = (n) => String(n).padStart(2, '0');

/**
 * @param {number} ms
 * @returns {string} '45:09' under an hour, '1:45:09' from an hour up
 */
export function formatClock(ms) {
	const totalSeconds = Math.ceil(ms / 1000);
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;

	return hours ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Totals for the submit confirmation.
 * @param {Array<{ answered: number, flagged: number, total: number }>} progress - store.progress
 * @returns {{ answered: number, unanswered: number, flagged: number, total: number }}
 */
export function examTotals(progress) {
	const sum = (key) => progress.reduce((total, subject) => total + subject[key], 0);
	const total = sum('total');
	const answered = sum('answered');

	return { answered, unanswered: total - answered, flagged: sum('flagged'), total };
}

/**
 * Screen-reader label for a palette button, e.g. 'Question 3, answered, flagged'.
 * @param {number} number
 * @param {{ selectedOptionId: string|null, isFlagged: boolean }} question
 * @returns {string}
 */
export function paletteLabel(number, question) {
	const parts = [`Question ${number}`];
	parts.push(question.selectedOptionId ? 'answered' : 'not answered');
	if (question.isFlagged) parts.push('flagged');
	return parts.join(', ');
}

/**
 * Keyboard shortcuts, like the real CBT centres use.
 * @param {KeyboardEvent} event
 * @returns {{ type: 'answer', letter: string } | { type: 'next' | 'prev' | 'flag' } | null}
 */
export function shortcutFor(event) {
	if (event.ctrlKey || event.metaKey || event.altKey) return null;

	const key = event.key.toLowerCase();
	if (['a', 'b', 'c', 'd', 'e'].includes(key)) return { type: 'answer', letter: key.toUpperCase() };
	if (key === 'n') return { type: 'next' };
	if (key === 'p') return { type: 'prev' };
	if (key === 'f') return { type: 'flag' };
	return null;
}
