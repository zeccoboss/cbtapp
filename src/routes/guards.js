import { getCurrentUser } from '../services/api/auth.service.js';

/** Higher number = more power. Higher roles include lower ones. */
const ROLE_RANK = { member: 1, moderator: 2, admin: 3 };

const LOGIN_PATH = '/login';
const MEMBER_HOME = '/subjects';

const allow = () => ({ allowed: true });
const deny = (redirectTo) => ({ allowed: false, redirectTo });

/**
 * Decides whether the current user may enter a route.
 * @param {import('./routes.js').Route} route
 * @returns {Promise<{ allowed: boolean, redirectTo?: string }>}
 */
export async function checkAccess(route) {
   // 'public': anyone, no need to even ask who the user is
   if (route.access === 'public') return allow();
   
   const user = await getCurrentUser();
   
   // 'guest': logged-out only (login, signup)
   if (route.access === 'guest') {
      return user ? deny(MEMBER_HOME) : allow();
   }
   
   // Everything below needs a logged-in user
   if (!user) return deny(LOGIN_PATH);
   
   const required = ROLE_RANK[route.access];
   
   // Typo in routes.js (e.g. 'admn')? Fail closed and say so loudly.
   if (required === undefined) {
      console.error(`Unknown access level "${route.access}" on route "${route.name}"`);
      return deny(MEMBER_HOME);
   }
   
   return ROLE_RANK[user.role] >= required ? allow() : deny(MEMBER_HOME);
}