/**
 * @typedef {'public' | 'guest' | 'member' | 'moderator' | 'admin'} Access
 * @typedef {'public' | 'auth' | 'app' | 'exam'} LayoutName
 *
 * @typedef {Object} Route
 * @property {string} path     Navigo path, e.g. '/results/:sessionId'
 * @property {string} name     Unique id, used by events and the sidebar
 * @property {LayoutName} layout  Which folder in src/layouts/ wraps the page
 * @property {Access} access   Who may enter (checked in guards.js)
 * @property {() => Promise<object>} load  Lazy import of the page module
 */

/** @type {Route[]} */
export const routes = [
	{
		path: "/",
		name: "home",
		layout: "public",
		access: "public",
		load: () => import("@src/pages/home/home.page.js"),
	},
	{
		path: "/login",
		name: "login",
		layout: "auth",
		access: "guest",
		load: () => import("@src/pages/login/login.page.js"),
	},
	{
		path: "/signup",
		name: "signup",
		layout: "auth",
		access: "guest",
		load: () => import("@src/pages/signup/signup.page.js"),
	},
	{
		path: "/subjects",
		name: "subjects",
		layout: "app",
		access: "member",
		load: () => import("@src/pages/subjects/subjects.page.js"),
	},
	{
		path: "/exam",
		name: "exam",
		layout: "exam",
		access: "member",
		load: () => import("@src/pages/exam/exam.page.js"),
	},
	{
		path: "/results/:sessionId",
		name: "results",
		layout: "app",
		access: "member",
		load: () => import("@src/pages/results/results.page.js"),
	},
	// {
	// 	path: "/settings",
	// 	name: "settings",
	// 	layout: "app",
	// 	access: "member",
	// 	load: () => import("@src/pages/settings/settings.page.js"),
	// },
	{
		path: "/admin",
		name: "admin-dashboard",
		layout: "app",
		access: "admin",
		load: () => import("@src/pages/admin/admin.page.js"),
	},
];
