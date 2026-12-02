import Navigo from 'navigo';
import { bus } from '../core/event-bus.js';
import { EVENTS } from '../core/event-names.js';
import { routes } from './routes.js';
import { checkAccess } from './guards.js';
import { mountRoute, mountNotFound } from './mount.js';

/** The single Navigo instance for the whole app. */
export const router = new Navigo('/');

/**
 * Registers every route, wires guards, and starts matching URLs.
 * Call once from main.js.
 */
export function initRouter() {
   for (const route of routes) {
      router.on(route.path, (match) => mountRoute(route, match), {
         // Runs before the handler, like Express middleware
         before: async (done, match) => {
            const result = await checkAccess(route);
            
            if (result.allowed) return done();
            
            done(false); // cancel this navigation
            router.navigate(result.redirectTo);
         },
         after: (match) => {
            bus.emit(EVENTS.ROUTER.NAVIGATED, {
               name: route.name,
               path: match.url,
            });
         },
      });
   }
   
   router.notFound(() => mountNotFound());
   
   router.resolve(); // match the URL the user landed on
}