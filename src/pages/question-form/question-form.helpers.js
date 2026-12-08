/**
 * @file Pure helpers for the question form: defaults, reading, checking, packing.
 * Location: src/pages/question-form/question-form.helpers.js
 *
 * No DOM work except readForm (which only reads). The SQL function checks
 * everything again, so validateQuestion exists to give instant, per-field messages.
 */

export const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E'];
export const MIN_OPTIONS = 2;

export const DIFFICULTIES = [
	{ value: 'easy', label: 'Easy' },
	{ value: 'medium', label: 'Medium' },
	{ value: 'hard', label: 'Hard' },
];

/**
 * @typedef {Object} FormValues      What the form holds (raw: nothing trimmed yet).
 * @property {string} subjectId
 * @property {string} topic
 * @property {'easy'|'medium'|'hard'} difficulty
 * @property {number} marks
 * @property {'text'|'latex'} bodyFormat
 * @property {string} body
 * @property {Record<string, string>} options   { A: '...', B: '...', ... E: '' }
 * @property {string} correctLabel
 * @property {string} explanation
 */

/** @returns {FormValues} A fresh form for "New question". */
export function blankQuestion() {
	return {
		subjectId: '',
		topic: '',
		difficulty: 'medium',
		marks: 1,
		bodyFormat: 'text',
		body: '',
		options: Object.fromEntries(OPTION_LABELS.map((label) => [label, ''])),
		correctLabel: '',
		explanation: '',
	};
}

/**
 * Database question → form values.
 * @param {import('@src/services/api/question-admin.service.js').QuestionDetail} question
 * @returns {FormValues}
 */
export function fromQuestion(question) {
	const values = blankQuestion();

	for (const option of question.options) {
		values.options[option.label] = option.content;
	}

	return {
		...values,
		subjectId: question.subjectId,
		topic: question.topic,
		difficulty: question.difficulty,
		marks: question.marks,
		bodyFormat: question.bodyFormat,
		body: question.body,
		correctLabel: question.correctLabel,
		explanation: question.explanation ?? '',
	};
}

/**
 * Reads the form's current values. Uses form.elements (not FormData) because
 * FormData skips disabled controls, and the subject and correct-answer
 * controls are disabled on a question that has already been used.
 * @param {HTMLFormElement} form
 * @returns {FormValues}
 */
export function readForm(form) {
	const els = form.elements;

	return {
		subjectId: els.subjectId.value,
		topic: els.topic.value,
		difficulty: els.difficulty.value,
		marks: Number(els.marks.value),
		bodyFormat: els.bodyFormat.checked ? 'latex' : 'text',
		body: els.body.value,
		options: Object.fromEntries(OPTION_LABELS.map((label) => [label, els[`option-${label}`].value])),
		correctLabel: form.querySelector('input[name="correct"]:checked')?.value ?? '',
		explanation: els.explanation.value,
	};
}

/** Labels that have some text, in A..E order. */
const filledLabels = (options) =>
	OPTION_LABELS.filter((label) => (options[label] ?? '').trim() !== '');

/**
 * @param {FormValues} values
 * @returns {Record<string, string>} field → message. Empty object = valid.
 *   Keys: subjectId, topic, marks, body, options, correct, explanation
 */
export function validateQuestion(values) {
	const errors = {};

	if (!values.subjectId) errors.subjectId = 'Pick a subject.';
	if (!values.topic.trim()) errors.topic = 'Add a topic, for example "Logarithms".';
	if (!Number.isInteger(values.marks) || values.marks < 1) errors.marks = 'Marks must be 1 or more.';
	if (!values.body.trim()) errors.body = 'Write the question first.';

	const filled = filledLabels(values.options);
	const inOrder = filled.every((label, i) => label === OPTION_LABELS[i]);

	if (filled.length < MIN_OPTIONS) errors.options = 'Add at least two options.';
	else if (!inOrder) errors.options = 'Fill the options in order (A, B, C...) with no gaps.';

	if (!values.correctLabel) errors.correct = 'Tick the correct option.';
	else if (!filled.includes(values.correctLabel))
		errors.correct = 'The ticked option is empty. Tick one that has text.';

	if (!values.explanation.trim()) errors.explanation = 'Add an explanation. Students see it in their review.';

	return errors;
}

/**
 * Form values → what the service sends. Trims text, drops empty option rows.
 * @param {FormValues} values
 * @returns {import('@src/services/api/question-admin.service.js').QuestionInput}
 */
export function toPayload(values) {
	return {
		subjectId: values.subjectId,
		topic: values.topic.trim(),
		difficulty: values.difficulty,
		marks: values.marks,
		bodyFormat: values.bodyFormat,
		body: values.body.trim(),
		options: filledLabels(values.options).map((label) => ({
			label,
			content: values.options[label].trim(),
		})),
		correctLabel: values.correctLabel,
		explanation: values.explanation.trim(),
	};
}

/**
 * Which form control to focus for each error key.
 * @param {string} key
 * @returns {string} control name (radio group name for 'correct')
 */
export function controlNameFor(key) {
	if (key === 'options') return 'option-A';
	if (key === 'correct') return 'correct';
	return key;
}
