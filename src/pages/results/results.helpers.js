/**
 * @file Pure helpers for the results page. No DOM, no Supabase.
 * Location: src/pages/results/results.helpers.js
 */
import { examTitle } from '@src/utils/format/exam-title.js';

/** @typedef {import('@src/services/api/exam.service.js').ExamSession} ExamSession */
/** @typedef {import('@src/services/api/exam.service.js').ExamQuestion} ExamQuestion */

/** @typedef {'all' | 'wrong' | 'skipped'} ReviewFilter */

/**
 * @param {number} score
 * @param {number} max
 * @returns {number} 0–100, rounded
 */
export const percent = (score, max) => (max > 0 ? Math.round((score / max) * 100) : 0);

/**
 * @param {ExamQuestion} question
 * @returns {'correct' | 'wrong' | 'skipped'}
 */
export function verdict(question) {
	if (!question.selectedOptionId) return 'skipped';
	return question.isCorrect ? 'correct' : 'wrong';
}

/**
 * @param {ExamQuestion[]} questions
 * @param {ReviewFilter} filter
 * @returns {ExamQuestion[]}
 */
export function filterQuestions(questions, filter) {
	if (filter === 'all') return questions;
	return questions.filter((q) => verdict(q) === filter);
}

/**
 * Counts for the filter buttons.
 * @param {ExamQuestion[]} questions
 * @returns {Record<ReviewFilter, number>}
 */
export function reviewCounts(questions) {
	return {
		all: questions.length,
		wrong: questions.filter((q) => verdict(q) === 'wrong').length,
		skipped: questions.filter((q) => verdict(q) === 'skipped').length,
	};
}

/**
 * @param {string|null} iso
 * @returns {string} e.g. '5 Dec 2026, 20:41'
 */
export const formatDate = (iso) =>
	iso ? new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '';

/**
 * Everything the score section shows, worked out once.
 *
 * JAMB reports each subject out of 100 (total out of 400), so for JAMB the
 * headline is each subject's percentage added up. This is an estimate of
 * how JAMB scales, not JAMB's official formula.
 *
 * @param {ExamSession} session
 */
export function buildSummary(session) {
	const subjects = session.subjectAttempts.map((attempt) => {
		const score = attempt.score ?? 0;
		const maxScore = attempt.maxScore ?? 0;

		return {
			name: attempt.subject.name,
			score,
			maxScore,
			percent: percent(score, maxScore),
			correct: attempt.questions.filter((q) => q.isCorrect).length,
			total: attempt.questions.length,
		};
	});

	const sum = (key) => subjects.reduce((total, subject) => total + subject[key], 0);
	const score = sum('score');
	const maxScore = sum('maxScore');
	const isJamb = session.examType === 'jamb';

	return {
		title: examTitle(session.examType),
		date: formatDate(session.submittedAt),
		score,
		maxScore,
		percent: percent(score, maxScore),
		correct: sum('correct'),
		total: sum('total'),
		jamb: isJamb ? { score: sum('percent'), max: subjects.length * 100 } : null,
		subjects,
	};
}
