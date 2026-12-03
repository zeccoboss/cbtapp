import Navigo from "navigo";
import { bus } from "@src/core/event-bus.js";
import { ROUTER } from "@src/core/event-names.js";
import { toast } from "@src/components/toast/toast.js";
import { routes } from "./routes.js";
import { checkAccess } from "./guards.js";
import { mountRoute, mountNotFound } from "./mount.js";

/**
 * Intercepts clicks on [data-navigo] links anywhere in the app, including
 * links rendered after startup, and routes them without a page reload.
 */
document.addEventListener("click", (event) => {
	const link = event.target.closest("a[data-navigo]");
	if (!link) return;

	// Let the browser handle anything that isn't a plain left click in this tab.
	if (event.defaultPrevented) return; // someone already handled it
	if (event.button !== 0) return; // middle/right click
	if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; // new tab/window
	if (link.target && link.target !== "_self") return;
	if (link.origin !== window.location.origin) return; // external link

	event.preventDefault();
	router.navigate(link.pathname + link.search + link.hash);
});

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
					const timer = setTimeout(
						() =>
							toast({
								message: "Checking your session…",
								id: "session-check",
								duration: 1500,
							}),
						400,
					);

					let result;
					try {
						result = await checkAccess(route);
					} finally {
						clearTimeout(timer); // runs on success and on error
					}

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
