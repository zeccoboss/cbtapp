/**
 * @file Question management for moderators and admins.
 * Location: src/services/api/question-admin.service.js
 *
 * Every call goes through a SQL function (0010_admin_questions.sql), because
 * saving a question writes three tables at once and the database must
 * enforce the "used questions are locked" rule. Same contract as the other
 * services: resolves to { data, error }, never throws.
 */
import { supabase } from '@src/services/supabase/client.js';
import { ok, fail } from './result.js';

/**
 * @typedef {'easy'|'medium'|'hard'} Difficulty
 * @typedef {'text'|'latex'} ContentFormat
 *
 * @typedef {Object} QuestionRow       One line in the question list.
 * @property {string} id
 * @property {string} subjectId
 * @property {string} subjectName
 * @property {string} topic
 * @property {Difficulty} difficulty
 * @property {string} body
 * @property {ContentFormat} bodyFormat
 * @property {boolean} isActive        false = retired
 * @property {number} timesUsed        exam slots this question has appeared in
 * @property {string} createdAt        ISO date
 *
 * @typedef {Object} QuestionDetail    Everything the edit form needs.
 * @property {string} id
 * @property {string} subjectId
 * @property {string} topic
 * @property {Difficulty} difficulty
 * @property {number} marks
 * @property {string} body
 * @property {ContentFormat} bodyFormat
 * @property {boolean} isActive
 * @property {number} timesUsed
 * @property {string} correctLabel     'A'..'E'
 * @property {string} explanation
 * @property {Array<{ label: string, content: string }>} options
 *
 * @typedef {Object} QuestionInput     What the form submits.
 * @property {string} subjectId
 * @property {string} topic
 * @property {Difficulty} difficulty
 * @property {number} marks
 * @property {ContentFormat} bodyFormat   applies to the question and all options
 * @property {string} body
 * @property {Array<{ label: string, content: string }>} options  2 to 5, in order
 * @property {string} correctLabel
 * @property {string} explanation
 */

/**
 * One page of questions, newest first.
 * @param {Object} [filters]
 * @param {string} [filters.subjectId]   '' = all subjects
 * @param {'all'|'active'|'retired'} [filters.status]
 * @param {string} [filters.search]      matches question text and topic
 * @param {number} [filters.page]        1-based
 * @param {number} [filters.pageSize]
 * @returns {Promise<import('./result.js').Result<{ items: QuestionRow[], total: number }>>}
 */
export async function getQuestions({
	subjectId = '',
	status = 'all',
	search = '',
	page = 1,
	pageSize = 20,
} = {}) {
	const { data, error } = await supabase.rpc('admin_list_questions', {
		p_subject_id: subjectId || null,
		p_status: status,
		p_search: search,
		p_limit: pageSize,
		p_offset: (page - 1) * pageSize,
	});

	if (error) return fail(error);

	return ok({
		// total_count is the same on every row; an empty page has no rows to read it from.
		total: Number(data[0]?.total_count ?? 0),
		items: data.map((row) => ({
			id: row.id,
			subjectId: row.subject_id,
			subjectName: row.subject_name,
			topic: row.topic,
			difficulty: row.difficulty,
			body: row.body,
			bodyFormat: row.body_format,
			isActive: row.is_active,
			timesUsed: Number(row.times_used),
			createdAt: row.created_at,
		})),
	});
}

/**
 * @param {string} id
 * @returns {Promise<import('./result.js').Result<QuestionDetail>>}
 */
export async function getQuestion(id) {
	const { data, error } = await supabase.rpc('admin_get_question', { p_id: id });
	// The function already returns camelCase JSON.
	return error ? fail(error) : ok({ ...data, timesUsed: Number(data.timesUsed) });
}

/**
 * Creates a question (id = null) or edits one. All-or-nothing: the question,
 * its options and its answer key are saved in one transaction.
 * @param {string|null} id
 * @param {QuestionInput} input
 * @returns {Promise<import('./result.js').Result<string>>} the question id
 */
export async function saveQuestion(id, input) {
	const { data, error } = await supabase.rpc('admin_save_question', { p_id: id, p_data: input });
	return error ? fail(error) : ok(data);
}

/**
 * Retire (false) or restore (true) a question. Retired questions never appear
 * in new exams but stay in old results.
 * @param {string} id
 * @param {boolean} isActive
 * @returns {Promise<import('./result.js').Result<true>>}
 */
export async function setQuestionActive(id, isActive) {
	const { error } = await supabase.rpc('admin_set_question_active', {
		p_id: id,
		p_active: isActive,
	});
	return error ? fail(error) : ok(true);
}
