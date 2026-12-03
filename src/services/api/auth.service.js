/**
 * @file Authentication: who is logged in, and what role they have.
 * Location: src/services/api/auth.service.js
 *
 * signIn / signUp / signOut still return Supabase's raw { data, error },
 * because login.events.js and signup.events.js already read that shape.
 */
import { supabase } from "@src/services/supabase/client.js";

/**
 * @typedef {Object} CurrentUser
 * @property {string} id
 * @property {string} email
 * @property {'member'|'moderator'|'admin'} role
 */

/**
 * The id of the logged-in user, or null.
 * Reads the locally stored session, so it doesn't hit the network.
 * @returns {Promise<string|null>}
 */
export async function getUserId() {
	const { data } = await supabase.auth.getSession();
	return data.session?.user.id ?? null;
}

/**
 * The logged-in user with their real role from public.user_roles.
 * Used by the route guards and the sidebar.
 * @returns {Promise<CurrentUser|null>}
 */
export async function getCurrentUser() {
	const { data } = await supabase.auth.getSession();
	const user = data.session?.user;
	if (!user) return null;

	const { data: row, error } = await supabase
		.from("user_roles")
		.select("role")
		.eq("user_id", user.id)
		.single();

	if (error) console.error("Role lookup failed:", error);

	// On failure, assume the lowest role. RLS protects the data either way;
	// this only decides which links and pages the UI offers.
	return { id: user.id, email: user.email, role: error ? "member" : row.role };
}

export function signIn(email, password) {
	return supabase.auth.signInWithPassword({ email, password });
}

export function signUp(email, password) {
	return supabase.auth.signUp({ email, password });
}

export function signOut() {
	return supabase.auth.signOut();
}

/**
 * Emails a password-reset link. The link lands on /reset-password.
 * @param {string} email
 */
export function requestPasswordReset(email) {
	return supabase.auth.resetPasswordForEmail(email, {
		redirectTo: `${location.origin}/reset-password`,
	});
}

/**
 * Sets a new password for the logged-in user (also works in a recovery session).
 * @param {string} password
 */
export function updatePassword(password) {
	return supabase.auth.updateUser({ password });
}
