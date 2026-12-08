/**
 * @file User management for admins.
 * Location: src/services/api/user-admin.service.js
 *
 * Emails live in auth.users, which the browser can't read, so both calls go
 * through SQL functions (0011_admin_users.sql). Same contract as the other
 * services: resolves to { data, error }, never throws.
 */
import { supabase } from '@src/services/supabase/client.js';
import { ok, fail } from './result.js';

/**
 * @typedef {'member'|'moderator'|'admin'} Role
 *
 * @typedef {Object} AdminUser
 * @property {string} userId
 * @property {string} email
 * @property {string|null} displayName
 * @property {Role} role
 * @property {number} examsStarted
 * @property {string} joinedAt        ISO date
 */

/**
 * One page of users, newest first.
 * @param {Object} [filters]
 * @param {string} [filters.search]   matches email and display name
 * @param {'all'|Role} [filters.role]
 * @param {number} [filters.page]     1-based
 * @param {number} [filters.pageSize]
 * @returns {Promise<import('./result.js').Result<{ items: AdminUser[], total: number }>>}
 */
export async function getUsers({ search = '', role = 'all', page = 1, pageSize = 20 } = {}) {
	const { data, error } = await supabase.rpc('admin_list_users', {
		p_search: search,
		p_role: role,
		p_limit: pageSize,
		p_offset: (page - 1) * pageSize,
	});

	if (error) return fail(error);

	return ok({
		// total_count is the same on every row; an empty page has no rows to read it from.
		total: Number(data[0]?.total_count ?? 0),
		items: data.map((row) => ({
			userId: row.user_id,
			email: row.email,
			displayName: row.display_name,
			role: row.role,
			examsStarted: Number(row.exams_started),
			joinedAt: row.joined_at,
		})),
	});
}

/**
 * Changes someone's role. The database refuses changing your own role and
 * anything that isn't member, moderator or admin; its message comes back as `error`.
 * @param {string} userId
 * @param {Role} role
 * @returns {Promise<import('./result.js').Result<true>>}
 */
export async function setUserRole(userId, role) {
	const { error } = await supabase.rpc('admin_set_user_role', {
		p_user_id: userId,
		p_role: role,
	});
	return error ? fail(error) : ok(true);
}
