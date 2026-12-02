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
      router.on(
         route.path,
         async (match) => {
            const mounted = await mountRoute(route, match);
            if (!mounted) return; // stale or failed: announce nothing
            
            router.updatePageLinks();
            bus.emit(EVENTS.ROUTER.NAVIGATED, { name: route.name, path: match.url });
         },
         {
            before: async (done, match) => {
               /* unchanged */
            },
         },
      );
   };
}

router.notFound(() => mountNotFound());

router.resolve(); // match the URL the user landed on
