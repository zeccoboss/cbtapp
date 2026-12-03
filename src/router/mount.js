/**
 * @file Mounts a matched route: builds (or reuses) its layout, then renders
 * the page into the layout's [data-outlet].
 *
 * Location: src/routes/mount.js (moves to src/router/ after the rename)
 *
 * Lifecycle hooks handed to layouts and pages:
 *   onDestroy(fn)      layouts and pages: runs fn when they are removed
 *   onRouteChange(fn)  layouts only: runs fn(route) after every page mounts inside them
 */

const root = document.querySelector("#app");

const layoutLoaders = {
	public: () => import("@src/layouts/public/public.layout.js"),
	auth: () => import("@src/layouts/auth/auth.layout.js"),
	app: () => import("@src/layouts/app/app.layout.js"),
	exam: () => import("@src/layouts/exam/exam.layout.js"),
};

/**
 * Collects cleanup callbacks; destroy() runs them all, once.
 * @returns {{ onDestroy: (fn: Function) => void, destroy: () => void }}
 */
function createLifecycle() {
	const fns = [];

	return {
		onDestroy: (fn) => fns.push(fn),
		destroy: () => {
			for (const fn of fns.splice(0)) {
				try {
					fn();
				} catch (error) {
					console.error("Cleanup failed:", error);
				}
			}
		},
	};
}

/**
 * Collects a layout's route-change listeners; notify(route) calls them all.
 * Lets a reused layout (e.g. auth for /login then /signup) update itself.
 * @returns {{ onRouteChange: (fn: Function) => void, notify: (route: Object) => void }}
 */
function createRouteHooks() {
	const fns = [];

	return {
		onRouteChange: (fn) => fns.push(fn),
		notify: (route) => {
			for (const fn of fns) {
				try {
					fn(route);
				} catch (error) {
					console.error("Route hook failed:", error);
				}
			}
		},
	};
}

/** What is on screen right now. */
const current = {
	layoutName: null,
	layoutLife: null,
	layoutHooks: null,
	pageLife: null,
	outlet: null,
};

/** Tears down everything on screen and forgets it, so the next mount rebuilds. */
function resetCurrent() {
	current.pageLife?.destroy();
	current.layoutLife?.destroy();

	Object.assign(current, {
		layoutName: null,
		layoutLife: null,
		layoutHooks: null,
		pageLife: null,
		outlet: null,
	});
}

/** Increases on every navigation; a mount whose id is stale gives up. */
let renderId = 0;

/**
 * Renders a route into #app.
 * @param {Object} route - Entry from routes.js (name, layout, load, intro...).
 * @param {Object|null} match - Navigo match (data = path params, params = query).
 * @returns {Promise<void>}
 */
export async function mountRoute(route, match) {
	const id = ++renderId;

	try {
		const [layoutModule, pageModule] = await Promise.all([
			layoutLoaders[route.layout](),
			route.load(),
		]);
		if (id !== renderId) return;

		// Layout changed? Tear down old page + layout, build the new layout.
		if (current.layoutName !== route.layout) {
			resetCurrent();

			const layoutLife = createLifecycle();
			const layoutHooks = createRouteHooks();
			const layoutEl = layoutModule.default({
				onDestroy: layoutLife.onDestroy,
				onRouteChange: layoutHooks.onRouteChange,
			}); // sync

			current.layoutName = route.layout;
			current.layoutLife = layoutLife;
			current.layoutHooks = layoutHooks;
			current.outlet = layoutEl.querySelector("[data-outlet]");
			root.replaceChildren(layoutEl);
		}

		const pageLife = createLifecycle();
		const pageEl = await pageModule.default({
			params: match?.data ?? {},
			query: match?.params ?? {},
			onDestroy: pageLife.onDestroy,
		});

		// A newer navigation won while this page was building: clean it up and drop it.
		if (id !== renderId) {
			pageLife.destroy();
			return;
		}

		current.pageLife?.destroy();
		current.pageLife = pageLife;
		current.outlet.replaceChildren(pageEl);

		// After the swap, so layout text (e.g. the auth intro) changes with the page.
		current.layoutHooks.notify(route);
	} catch (error) {
		console.error("Failed to mount route:", route.name, error);

		// Without the reset, the next same-layout navigation would render into
		// a detached outlet: blank screen, no error.
		resetCurrent();
		root.textContent = "Something went wrong loading this page.";
	}
}

/**
 * Renders the not-found page inside the public layout.
 * @returns {Promise<void>}
 */
export function mountNotFound() {
	return mountRoute(
		{
			name: "not-found",
			layout: "public",
			load: () => import("@src/pages/not-found/not-found.page.js"),
		},

		null,
	);
}
