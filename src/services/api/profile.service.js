/**
 * @file The student's profile and saved subject selection.
 * Location: src/services/api/profile.service.js
 *
 * Always filters by the user's own id. RLS would hide other rows from
 * members anyway, but admins can see every row, and .single() would break.
 */
import { supabase } from "@src/services/supabase/client.js";
import { getUserId } from "./auth.service.js";
import { ok, fail } from "./result.js";

const NOT_LOGGED_IN = "You need to be logged in.";

/**
 * @typedef {Object} Profile
 * @property {string} id
 * @property {string|null} displayName
 * @property {string|null} streamCode
 */

/** @param {any} row @returns {Profile} */
const toProfile = (row) => ({
	id: row.id,
	displayName: row.display_name,
	streamCode: row.stream_code,
});

/** @returns {Promise<import('./result.js').Result<Profile>>} */
export async function getProfile() {
	const userId = await getUserId();
	if (!userId) return fail(NOT_LOGGED_IN);

	const { data, error } = await supabase
		.from("profiles")
		.select("id, display_name, stream_code")
		.eq("id", userId)
		.single();

	return error ? fail(error) : ok(toProfile(data));
}

/**
 * Updates only the fields you pass. Omit a field to leave it unchanged.
 * @param {{ displayName?: string, streamCode?: string|null }} changes
 * @returns {Promise<import('./result.js').Result<Profile>>}
 */
export async function updateProfile(changes) {
	const userId = await getUserId();
	if (!userId) return fail(NOT_LOGGED_IN);

	/** @type {Record<string, unknown>} */
	const patch = {};
	if ("displayName" in changes)
		patch.display_name = changes.displayName?.trim() || null;
	if ("streamCode" in changes) patch.stream_code = changes.streamCode;

	const { data, error } = await supabase
		.from("profiles")
		.update(patch)
		.eq("id", userId)
		.select("id, display_name, stream_code")
		.single();

	return error ? fail(error) : ok(toProfile(data));
}

/**
 * The subjects the student saved last time.
 * @returns {Promise<import('./result.js').Result<import('./catalog.service.js').Subject[]>>}
 */
export async function getSavedSubjects() {
	const userId = await getUserId();
	if (!userId) return fail(NOT_LOGGED_IN);

	const { data, error } = await supabase
		.from("user_subjects")
		.select("subjects ( id, slug, name )")
		.eq("user_id", userId);

	return error ? fail(error) : ok(data.map((row) => row.subjects));
}

/**
 * Replaces the saved selection with exactly these subjects.
 * Two steps (add the new ones, remove the rest). Not atomic: if the second
 * step fails, the old extras stay saved; harmless, and the next save fixes it.
 * @param {string[]} subjectIds
 * @returns {Promise<import('./result.js').Result<true>>}
 */
export async function saveSubjects(subjectIds) {
	const userId = await getUserId();
	if (!userId) return fail(NOT_LOGGED_IN);

	if (subjectIds.length > 0) {
		const { error } = await supabase.from("user_subjects").upsert(
			subjectIds.map((subjectId) => ({
				user_id: userId,
				subject_id: subjectId,
			})),
			{ onConflict: "user_id,subject_id", ignoreDuplicates: true },
		);
		if (error) return fail(error);
	}

	let removeQuery = supabase
		.from("user_subjects")
		.delete()
		.eq("user_id", userId);
	if (subjectIds.length > 0) {
		removeQuery = removeQuery.not(
			"subject_id",
			"in",
			`(${subjectIds.join(",")})`,
		);
	}

	const { error } = await removeQuery;
	return error ? fail(error) : ok(true);
}
