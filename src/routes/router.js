import Navigo from "navigo";
import { bus } from "@src/core/event-bus.js";
import { ROUTER } from "@src/core/event-names.js";
import { toast } from "@src/component/toast/toast.js";
import { routes } from "./routes.js";
import { checkAccess } from "./guards.js";
import { mountRoute, mountNotFound } from "./mount.js";

/** The single Navigo instance for the whole app. */
export const router = new Navigo("/");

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
				bus.emit(ROUTER.NAVIGATED, {
					name: route.name,
					path: match.url,
				});
			},
			{
				// Runs before the handler, like Express middleware
				before: async (done) => {
					const result = await checkAccess(route);
					if (result.allowed) return done();

					done(false); // cancel this navigation
					if (result.notice) toast(result.notice);
					router.navigate(result.redirectTo);
				},
			},
		);
	}

	router.notFound(async () => {
		const mounted = await mountNotFound();
		if (mounted) router.updatePageLinks();
	});

	router.resolve(); // match the URL the user landed on
}
