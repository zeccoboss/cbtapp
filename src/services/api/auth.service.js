// TEMPORARY: replaced by Supabase Auth in the schema session.
// Edit this to test: null = logged out, or { id: '1', role: 'member' | 'moderator' | 'admin' }
const FAKE_USER = null;

export async function getCurrentUser() {
   return FAKE_USER;
}

import { supabase } from "@src/services/supabase/client.js";

// TEMPORARY: everyone is a 'member' until the schema session decides where roles live.
const toUser = (u) => (u ? { id: u.id, email: u.email, role: "member" } : null);

export async function getCurrentUser() {
   const { data } = await supabase.auth.getSession();
   return toUser(data.session?.user);
}

export function signIn(email, password) {
   return supabase.auth.signInWithPassword({ email, password });
}

export function signOut() {
   return supabase.auth.signOut();
}