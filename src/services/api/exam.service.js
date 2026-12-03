/**
 * @file Exams: start, load, answer, flag, submit, review, history.
 * Location: src/services/api/exam.service.js
 *
 * Starting and submitting run on the server (SQL functions), because the
 * browser can't be trusted to pick questions or mark answers.
 */
import { supabase } from "@src/services/supabase/client.js";
import { getUserId } from "./auth.service.js";
import { ok, fail } from "./result.js";

// ── Shapes the app works with ───────────────────────────────────────────────

/**
 * @typedef {Object} ExamOption
 * @property {string} id
 * @property {string} label            'A'..'E'
 * @property {string} content
 * @property {'text'|'latex'} contentFormat
 * @property {string|null} imageUrl
 */

/**
 * @typedef {Object} ExamQuestion
 * @property {string} id
 * @property {number} number           position within its subject, from 1
 * @property {string} body
 * @property {'text'|'latex'} bodyFormat
 * @property {string|null} imageUrl
 * @property {number} marks
 * @property {ExamOption[]} options
 * @property {string|null} selectedOptionId
 * @property {boolean} isFlagged
 * @property {boolean|null} isCorrect  null until submitted
 * @property {string|null} [correctOptionId]   review only
 * @property {string|null} [explanation]       review only
 */

/**
 * @typedef {Object} SubjectAttempt
 * @property {string} id
 * @property {number} position         tab order
 * @property {{ id: string, name: string }} subject
 * @property {number|null} score
 * @property {number|null} maxScore
 * @property {ExamQuestion[]} questions
 */

/**
 * @typedef {Object} ExamSession
 * @property {string} id
 * @property {string|null} examType    null = free practice
 * @property {'in_progress'|'submitted'} status
 * @property {number} durationMinutes
 * @property {string} startedAt        ISO date
 * @property {string} endsAt           ISO date, startedAt + duration (for the timer)
 * @property {string|null} submittedAt
 * @property {SubjectAttempt[]} subjectAttempts
 */

// ── Translation from database rows ──────────────────────────────────────────

const byPosition = (a, b) => a.position - b.position;

/** @returns {ExamOption} */
const toOption = (row) => ({
	id: row.id,
	label: row.label,
	content: row.content,
	contentFormat: row.content_format,
	imageUrl: row.image_url,
});

/** @returns {ExamQuestion} */
const toQuestion = (row) => ({
	id: row.questions.id,
	number: row.position,
	body: row.questions.body,
	bodyFormat: row.questions.body_format,
	imageUrl: row.questions.image_url,
	marks: row.questions.marks,
	options: row.questions.question_options
		.map(toOption)
		.sort((a, b) => a.label.localeCompare(b.label)),
	selectedOptionId: row.selected_option_id,
	isFlagged: row.is_flagged,
	isCorrect: row.is_correct,
});

/** @returns {SubjectAttempt} */
const toSubjectAttempt = (row) => ({
	id: row.id,
	position: row.position,
	subject: { id: row.subjects.id, name: row.subjects.name },
	score: row.score,
	maxScore: row.max_score,
	questions: [...row.attempt_questions].sort(byPosition).map(toQuestion),
});

/** @returns {ExamSession} */
const toSession = (row) => ({
	id: row.id,
	examType: row.exam_type_code,
	status: row.status,
	durationMinutes: row.duration_minutes,
	startedAt: row.started_at,
	endsAt: new Date(
		new Date(row.started_at).getTime() + row.duration_minutes * 60_000,
	).toISOString(),
	submittedAt: row.submitted_at,
	subjectAttempts: [...row.subject_attempts]
		.sort(byPosition)
		.map(toSubjectAttempt),
});

// The !hints name the foreign key to follow. Needed because question_options is
// linked to questions more than one way (directly, and through answer_keys /
// attempt_questions), which can make Supabase ask "which relationship?".
const SESSION_SELECT = `
	id, exam_type_code, status, duration_minutes, started_at, submitted_at,
	subject_attempts!subject_attempts_session_id_fkey (
		id, position, score, max_score,
		subjects!subject_attempts_subject_id_fkey ( id, name ),
		attempt_questions (
			position, selected_option_id, is_flagged, is_correct,
			questions!attempt_questions_question_id_fkey (
				id, body, body_format, image_url, marks,
				question_options!question_options_question_id_fkey (
					id, label, content, content_format, image_url
				)
			)
		)
	)`;

// ── Public API ──────────────────────────────────────────────────────────────

/**
 * Creates a session on the server and returns its id.
 * Validation (compulsory subjects, max subjects...) happens in SQL; its
 * messages come back as `error`, ready for a toast.
 * @param {Object} options
 * @param {string[]} options.subjectIds        in tab order
 * @param {string|null} [options.examType]     'jamb' | 'waec' | null (free practice)
 * @param {number|null} [options.durationMinutes]  defaults to the exam's own
 * @param {number} [options.questionsPerSubject]   free practice only
 * @returns {Promise<import('./result.js').Result<string>>}
 */
export async function startExam({
	subjectIds,
	examType = null,
	durationMinutes = null,
	questionsPerSubject = 20,
}) {
	const { data, error } = await supabase.rpc("start_exam_session", {
		p_subject_ids: subjectIds,
		p_exam_type_code: examType,
		p_duration_minutes: durationMinutes,
		p_questions_per_subject: questionsPerSubject,
	});

	return error ? fail(error) : ok(data);
}

/**
 * Everything the exam screen needs: subjects, questions, options, current answers.
 * @param {string} sessionId
 * @returns {Promise<import('./result.js').Result<ExamSession>>}
 */
export async function loadExam(sessionId) {
	const { data, error } = await supabase
		.from("exam_sessions")
		.select(SESSION_SELECT)
		.eq("id", sessionId)
		.single();

	return error ? fail(error) : ok(toSession(data));
}

/**
 * Saves (or changes) one answer. Pass optionId = null to clear it.
 * @param {{ attemptId: string, questionId: string, optionId: string|null }} answer
 * @returns {Promise<import('./result.js').Result<true>>}
 */
export async function saveAnswer({ attemptId, questionId, optionId }) {
	return updateAttemptQuestion(attemptId, questionId, {
		selected_option_id: optionId,
		answered_at: optionId ? new Date().toISOString() : null,
	});
}

/**
 * @param {{ attemptId: string, questionId: string, flagged: boolean }} flag
 * @returns {Promise<import('./result.js').Result<true>>}
 */
export async function setFlag({ attemptId, questionId, flagged }) {
	return updateAttemptQuestion(attemptId, questionId, { is_flagged: flagged });
}

/**
 * Marks the exam on the server and closes it. Safe to call twice.
 * @param {string} sessionId
 * @returns {Promise<import('./result.js').Result<true>>}
 */
export async function submitExam(sessionId) {
	const { error } = await supabase.rpc("submit_exam_session", {
		p_session_id: sessionId,
	});
	return error ? fail(error) : ok(true);
}

/**
 * A submitted exam plus the correct option and explanation for every question.
 * Answer keys only become readable after submit (RLS), so call this after submitExam.
 * @param {string} sessionId
 * @returns {Promise<import('./result.js').Result<ExamSession>>}
 */
export async function getReview(sessionId) {
	const exam = await loadExam(sessionId);
	if (exam.error) return exam;

	const session = exam.data;
	if (session.status !== "submitted") {
		return fail("Submit the exam to see the answers.");
	}

	const questionIds = session.subjectAttempts.flatMap((a) =>
		a.questions.map((q) => q.id),
	);

	const { data: keys, error } = await supabase
		.from("answer_keys")
		.select("question_id, correct_option_id, explanation")
		.in("question_id", questionIds);

	if (error) return fail(error);

	const keyByQuestion = new Map(keys.map((k) => [k.question_id, k]));

	for (const attempt of session.subjectAttempts) {
		for (const question of attempt.questions) {
			const key = keyByQuestion.get(question.id);
			question.correctOptionId = key?.correct_option_id ?? null;
			question.explanation = key?.explanation ?? null;
		}
	}

	return ok(session);
}

/**
 * The student's past sessions, newest first, with per-subject scores.
 * @returns {Promise<import('./result.js').Result<Array<{
 *   id: string, examType: string|null, status: string, startedAt: string,
 *   subjects: Array<{ name: string, score: number|null, maxScore: number|null }>
 * }>>>}
 */
export async function getHistory() {
	const userId = await getUserId();
	if (!userId) return fail("You need to be logged in.");

	const { data, error } = await supabase
		.from("exam_sessions")
		.select(
			`id, exam_type_code, status, started_at,
			 subject_attempts!subject_attempts_session_id_fkey (
				position, score, max_score,
				subjects!subject_attempts_subject_id_fkey ( name )
			 )`,
		)
		.eq("user_id", userId)
		.order("started_at", { ascending: false });

	if (error) return fail(error);

	return ok(
		data.map((row) => ({
			id: row.id,
			examType: row.exam_type_code,
			status: row.status,
			startedAt: row.started_at,
			subjects: [...row.subject_attempts].sort(byPosition).map((a) => ({
				name: a.subjects.name,
				score: a.score,
				maxScore: a.max_score,
			})),
		})),
	);
}

// ── Internal ────────────────────────────────────────────────────────────────

/**
 * RLS doesn't error when it blocks an update: it just changes 0 rows.
 * .select() returns the changed rows, so an empty array means "blocked",
 * almost always because the exam was already submitted.
 */
async function updateAttemptQuestion(attemptId, questionId, patch) {
	const { data, error } = await supabase
		.from("attempt_questions")
		.update(patch)
		.eq("attempt_id", attemptId)
		.eq("question_id", questionId)
		.select("question_id");

	if (error) return fail(error);
	if (data.length === 0) return fail("This exam has already been submitted.");
	return ok(true);
}
