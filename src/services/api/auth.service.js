// TEMPORARY: replaced by Supabase Auth in the schema session.
// Edit this to test: null = logged out, or { id: '1', role: 'member' | 'moderator' | 'admin' }
const FAKE_USER = null;

export async function getCurrentUser() {
   return FAKE_USER;
}