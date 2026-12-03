import { getCurrentUser } from '../services/api/auth.service.js';
import { ROLE_RANK } from '../core/constants.js';

const LOGIN_PATH = '/login';
const MEMBER_HOME = '/subjects';

const allow = () => ({ allowed: true });
const deny = (redirectTo, notice) => ({ allowed: false, redirectTo, notice });

/**
 * Decides whether the current user may enter a route.
 * @param {import('./routes.js').Route} route
 * @returns {Promise<{ allowed: boolean, redirectTo?: string, notice?: object }>}
 */
export async function checkAccess(route) {
   // 'public': anyone, no need to even ask who the user is
   if (route.access === 'public') return allow();
   
   const user = await getCurrentUser();
   
   // 'guest': logged-out only (login, signup). Silent bounce, no toast.
   if (route.access === 'guest') {
      return user ? deny(MEMBER_HOME) : allow();
   }
   
   // Everything below needs a logged-in user
   if (!user) {
      return deny(LOGIN_PATH, {
         message: 'Log in to continue.',
         type: 'warning',
         id: 'auth-required',
      });
   }
   
   const required = ROLE_RANK[route.access];
   
   // Typo in routes.js (e.g. 'admn')? Fail closed and say so loudly.
   if (required === undefined) {
      console.error(`Unknown access level "${route.access}" on route "${route.name}"`);
      return deny(MEMBER_HOME);
   }
   
   if (ROLE_RANK[user.role] >= required) return allow();
   
   return deny(MEMBER_HOME, {
      message: "You don't have access to that page.",
      type: 'error',
      id: 'no-access',
   });
}