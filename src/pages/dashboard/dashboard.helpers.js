/**
 * @file Pure helpers for the student dashboard. No DOM, no Supabase.
 * Location: src/pages/dashboard/dashboard.helpers.js
 *
 * Input is whatever getHistory() returns. Only SUBMITTED exams are counted:
 * an exam still in progress has no score yet.
 */
import { examTitle } from '@src/utils/format/exam-title.js';
import { percent, formatDate } from '@src/pages/results/results.helpers.js';

/** How many past exams the "Recent exams" list shows. */
export const RECENT_LIMIT = 5;

/**
 * @typedef {Awaited<ReturnType<typeof import('@src/services/api/exam.service.js').getHistory>>['data']} History
 */

/**
 * One past exam, worked out the same way the results page does it.
 * JAMB headline = each subject's percentage added up (out of 100 per subject).
 * This repeats the rule in results.helpers.js' buildSummary; if the rule ever
 * changes, change both (or lift it into one shared helper).
 * @param {History[number]} exam
 */
function summariseExam(exam) {
	const subjects = exam.subjects.map((subject) => {
		const score = subject.score ?? 0;
		const maxScore = subject.maxScore ?? 0;
		return { name: subject.name, score, maxScore, percent: percent(score, maxScore) };
	});

	const sum = (key) => subjects.reduce((total, subject) => total + subject[key], 0);
	const score = sum('score');
	const maxScore = sum('maxScore');

	return {
		id: exam.id,
		title: examTitle(exam.examType),
		date: formatDate(exam.startedAt),
		score,
		maxScore,
		percent: percent(score, maxScore),
		jamb: exam.examType === 'jamb' ? { score: sum('percent'), max: subjects.length * 100 } : null,
		subjects,
	};
}

/**
 * Everything the dashboard shows, worked out once.
 * @param {History} history  newest first, as getHistory() returns it
 */
export function buildDashboard(history) {
	const exams = history.filter((exam) => exam.status === 'submitted').map(summariseExam);

	// Per subject, across every submitted exam: total marks won / total marks possible.
	// (Pooling marks, not averaging percentages, so a 5-question quiz doesn't
	// weigh the same as a 40-question exam.)
	const bySubject = new Map();
	for (const exam of exams) {
		for (const subject of exam.subjects) {
			const row = bySubject.get(subject.name) ?? { name: subject.name, score: 0, maxScore: 0, exams: 0 };
			row.score += subject.score;
			row.maxScore += subject.maxScore;
			row.exams += 1;
			bySubject.set(subject.name, row);
		}
	}

	const subjects = [...bySubject.values()]
		.map((row) => ({ ...row, percent: percent(row.score, row.maxScore) }))
		.sort((a, b) => a.percent - b.percent); // weakest first: that's what to practise

	const percents = exams.map((exam) => exam.percent);

	return {
		examsTaken: exams.length,
		averagePercent: percents.length
			? Math.round(percents.reduce((total, p) => total + p, 0) / percents.length)
			: 0,
		bestPercent: percents.length ? Math.max(...percents) : 0,
		recent: exams.slice(0, RECENT_LIMIT),
		subjects,
	};
}
