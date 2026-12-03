/**
 * @file Pure helpers for the exam setup page. No DOM, no Supabase.
 * Location: src/pages/setup/setup.helpers.js
 *
 * "examType" is an ExamType from getExamTypes(), or null for free practice.
 */

/** @typedef {import('@src/services/api/catalog.service.js').ExamType} ExamType */

/** Radio value for free practice (the database stores it as a null exam type). */
export const FREE_PRACTICE = 'free';

/** Choices offered in free practice. */
export const QUESTION_CHOICES = [10, 20, 30, 40];
export const DURATION_CHOICES = [15, 30, 45, 60, 90, 120];

/**
 * How many subjects an exam allows. Free practice: at least one, no upper limit.
 * @param {ExamType|null} examType
 * @returns {{ min: number, max: number }}
 */
export function subjectRules(examType) {
	return examType
		? { min: examType.minSubjects, max: examType.maxSubjects }
		: { min: 1, max: Infinity };
}

/**
 * The subjects to offer for this exam, in display order.
 * Compulsory subjects come first and are always included, even if the
 * student never saved them, so a JAMB exam can't be blocked by a missing English.
 * Saved subjects the exam doesn't offer are left out.
 * @param {ExamType|null} examType
 * @param {string[]} savedIds
 * @returns {Array<{ id: string, compulsory: boolean }>}
 */
export function subjectsForExam(examType, savedIds) {
	if (!examType) return savedIds.map((id) => ({ id, compulsory: false }));

	const rules = new Map(examType.subjects.map((rule) => [rule.subjectId, rule]));

	const compulsory = examType.subjects
		.filter((rule) => rule.isCompulsory)
		.map((rule) => ({ id: rule.subjectId, compulsory: true }));

	const optional = savedIds
		.filter((id) => rules.has(id) && !rules.get(id).isCompulsory)
		.map((id) => ({ id, compulsory: false }));

	return [...compulsory, ...optional];
}

/**
 * What starts ticked when an exam is picked: compulsory subjects, then
 * the rest in order until the exam's maximum is reached.
 * @param {Array<{ id: string, compulsory: boolean }>} list
 * @param {ExamType|null} examType
 * @returns {Set<string>}
 */
export function defaultSelection(list, examType) {
	const { max } = subjectRules(examType);
	const selected = new Set(list.filter((item) => item.compulsory).map((item) => item.id));

	for (const item of list) {
		if (selected.size >= max) break;
		selected.add(item.id);
	}
	return selected;
}

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * Checks the current pick against the exam's rules.
 * @param {{ count: number, available: number, examType: ExamType|null }} input
 *   available = how many subjects the student could pick for this exam
 * @returns {{ ok: boolean, message: string }} message is empty when ok
 */
export function checkSelection({ count, available, examType }) {
	const { min, max } = subjectRules(examType);

	if (available < min) {
		return {
			ok: false,
			message: `You need ${plural(min - available, 'more subject')} for ${examType.name}. Add them under Edit subjects.`,
		};
	}
	if (count < min) {
		return {
			ok: false,
			message: examType ? `Pick ${plural(min - count, 'more subject')}.` : 'Pick at least one subject.',
		};
	}
	if (count > max) {
		return { ok: false, message: `Remove ${plural(count - max, 'subject')}.` };
	}
	return { ok: true, message: '' };
}

/**
 * The rule line shown above the subject cards.
 * @param {ExamType|null} examType
 * @returns {string}
 */
export function ruleText(examType) {
	if (!examType) return 'Pick any of your subjects.';

	const { min, max } = subjectRules(examType);
	const range = min === max ? `exactly ${min}` : `${min} to ${max}`;
	const hasCompulsory = examType.subjects.some((rule) => rule.isCompulsory);

	return `${examType.name} needs ${range} subjects.${hasCompulsory ? ' Compulsory ones are locked in.' : ''}`;
}

/**
 * @param {number} minutes
 * @returns {string} '45 min', '2 hr', '1 hr 30 min'
 */
export function formatDuration(minutes) {
	const hours = Math.floor(minutes / 60);
	const rest = minutes % 60;

	if (!hours) return `${rest} min`;
	return rest ? `${hours} hr ${rest} min` : `${hours} hr`;
}

/**
 * Small line under each exam card, e.g. '4 subjects · 2 hr'.
 * @param {ExamType} examType
 * @returns {string}
 */
export function examMeta(examType) {
	const { min, max } = subjectRules(examType);
	const range = min === max ? `${min}` : `${min}–${max}`;
	return `${range} subjects · ${formatDuration(examType.durationMinutes)}`;
}

/**
 * The summary in the bottom bar, e.g. '4 subjects · 180 questions · 2 hr'.
 * Exams use their own question counts and time; free practice uses the options.
 * @param {{ examType: ExamType|null, subjectIds: string[], questionsPerSubject: number, durationMinutes: number }} input
 * @returns {string}
 */
export function examSummary({ examType, subjectIds, questionsPerSubject, durationMinutes }) {
	const questions = examType
		? subjectIds.reduce(
				(sum, id) =>
					sum + (examType.subjects.find((rule) => rule.subjectId === id)?.questionCount ?? 0),
				0,
			)
		: subjectIds.length * questionsPerSubject;

	const minutes = examType ? examType.durationMinutes : durationMinutes;

	return `${plural(subjectIds.length, 'subject')} · ${plural(questions, 'question')} · ${formatDuration(minutes)}`;
}
