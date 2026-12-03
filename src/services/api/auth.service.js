import { supabase } from "@src/services/supabase/client.js";

// TEMPORARY: everyone is a 'member' until the schema session decides where roles live.
const toUser = (u) => (u ? { id: u.id, email: u.email, role: "member" } : null);

export async function getCurrentUser() {
	const { data } = await supabase.auth.getSession();
	return toUser(data.session?.user);
}

/**
 * @param {String} email
 * @param {String} password
 */
export function signIn(email, password) {
	return supabase.auth.signInWithPassword({ email, password });
}

export function signOut() {
	return supabase.auth.signOut();
}

/**
 * @param {String} email
 * @param {String} password
 */
export function signUp(email, password) {
	return supabase.auth.signUp({ email, password });
}
