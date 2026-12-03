/**
 * @file Catalog: streams, subjects, exam types, recommendations.
 * Location: src/services/api/catalog.service.js
 *
 * Read-only. Anyone can read these tables, even logged-out visitors.
 */
import { supabase } from "@src/services/supabase/client.js";
import { ok, fail } from "./result.js";

/**
 * @typedef {{ code: string, name: string }} Stream
 * @typedef {{ id: string, slug: string, name: string }} Subject
 * @typedef {{ subjectId: string, questionCount: number, isCompulsory: boolean }} ExamSubjectRule
 * @typedef {Object} ExamType
 * @property {string} code               'jamb'
 * @property {string} name               'JAMB UTME'
 * @property {number} minSubjects        fewest subjects allowed (JAMB 4, WAEC 8)
 * @property {number} maxSubjects        most subjects allowed (JAMB 4, WAEC 9)
 * @property {number} durationMinutes
 * @property {boolean} isActive          false = "Coming soon"
 * @property {ExamSubjectRule[]} subjects
 */

/** @returns {Promise<import('./result.js').Result<Stream[]>>} */
export async function getStreams() {
	const { data, error } = await supabase
		.from("streams")
		.select("code, name")
		.order("name");
	return error ? fail(error) : ok(data);
}

/** @returns {Promise<import('./result.js').Result<Subject[]>>} */
export async function getSubjects() {
	const { data, error } = await supabase
		.from("subjects")
		.select("id, slug, name")
		.order("name");
	return error ? fail(error) : ok(data);
}

/**
 * All exam types with their subject rules (counts, compulsory subjects).
 * @returns {Promise<import('./result.js').Result<ExamType[]>>}
 */
export async function getExamTypes() {
	const { data, error } = await supabase
		.from("exam_types")
		.select(
			`code, name, min_subjects, max_subjects, default_duration_minutes, is_active,
			 exam_type_subjects ( subject_id, question_count, is_compulsory )`,
		)
		.order("name");

	if (error) return fail(error);

	return ok(
		data.map((row) => ({
			code: row.code,
			name: row.name,
			minSubjects: row.min_subjects,
			maxSubjects: row.max_subjects,
			durationMinutes: row.default_duration_minutes,
			isActive: row.is_active,
			subjects: row.exam_type_subjects.map((rule) => ({
				subjectId: rule.subject_id,
				questionCount: rule.question_count,
				isCompulsory: rule.is_compulsory,
			})),
		})),
	);
}

/**
 * Suggested subjects for a stream, in display order.
 * @param {string} streamCode - 'science' | 'arts' | 'commercial'
 * @returns {Promise<import('./result.js').Result<Subject[]>>}
 */
export async function getRecommendedSubjects(streamCode) {
	const { data, error } = await supabase
		.from("subject_recommendations")
		.select("position, subjects ( id, slug, name )")
		.eq("stream_code", streamCode)
		.order("position");

	return error ? fail(error) : ok(data.map((row) => row.subjects));
}
