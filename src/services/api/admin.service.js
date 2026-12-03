/**
 * @file Admin overview numbers.
 * Location: src/services/api/admin.service.js
 *
 * Counts only (head requests: no rows travel). What an admin may count is
 * decided by RLS, so a non-admin simply gets small or zero numbers.
 */
import { supabase } from '@src/services/supabase/client.js';
import { ok, fail } from './result.js';

/**
 * @param {string} table
 * @param {string} column - any column; head:true means nothing is fetched
 * @returns {Promise<number>}
 */
async function countRows(table, column) {
	const { count, error } = await supabase.from(table).select(column, { count: 'exact', head: true });
	if (error) throw error;
	return count ?? 0;
}

/**
 * @returns {Promise<import('./result.js').Result<{
 *   questions: number, users: number, sessions: number, submitted: number }>>}
 */
export async function getOverview() {
	try {
		const [questions, users, sessions] = await Promise.all([
			countRows('questions', 'id'),
			countRows('user_roles', 'user_id'),
			countRows('exam_sessions', 'id'),
		]);

		const { count: submitted, error } = await supabase
			.from('exam_sessions')
			.select('id', { count: 'exact', head: true })
			.eq('status', 'submitted');
		if (error) throw error;

		return ok({ questions, users, sessions, submitted: submitted ?? 0 });
	} catch (error) {
		return fail(error);
	}
}
