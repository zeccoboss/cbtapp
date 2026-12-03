/**
 * @file Shared result helpers for every service.
 * Location: src/services/api/result.js
 *
 * Contract: every service function resolves to { data, error } and never throws.
 *   data  - already translated into app shape (camelCase), or null on failure
 *   error - a plain sentence that is safe to show in a toast, or null on success
 */

/**
 * @template T
 * @typedef {{ data: T, error: null } | { data: null, error: string }} Result
 */

/**
 * @template T
 * @param {T} data
 * @returns {Result<T>}
 */
export const ok = (data) => ({ data, error: null });

/**
 * Logs the raw error for you, returns a readable message for the user.
 * @param {unknown} error - Supabase/PostgREST error, or any thrown value.
 * @returns {Result<null>}
 */
export function fail(error) {
	console.error("[service]", error);
	return { data: null, error: toMessage(error) };
}

/**
 * Turns database and network errors into sentences a student understands.
 * @param {any} error
 * @returns {string}
 */
function toMessage(error) {
	if (typeof error === "string") return error;

	// Network down, DNS failure, CORS: fetch itself failed.
	if (error?.message?.includes("Failed to fetch") || !navigator.onLine) {
		return "You're offline. Check your connection and try again.";
	}

	switch (error?.code) {
		// `raise exception` inside our SQL functions: the message is already written for users.
		case "P0001":
			return error.message;
		// Blocked by RLS or a column grant.
		case "42501":
			return "You don't have permission to do that.";
		// Unique violation, e.g. saving the same subject twice.
		case "23505":
			return "That already exists.";
		// Foreign key violation, e.g. an option that isn't part of this question.
		case "23503":
			return "That choice isn't valid for this question.";
		// .single() found no row.
		case "PGRST116":
			return "We couldn't find that.";
		default:
			return "Something went wrong. Please try again.";
	}
}
