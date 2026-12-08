/**
 * @typedef {'public' | 'guest' | 'member' | 'moderator' | 'admin'} Access
 * @typedef {'public' | 'auth' | 'app' | 'exam'} LayoutName
 *
 * @typedef {Object} Route
 * @property {{ title: string, text: string }} [intro] Auth layout only.
 * @property {string} path Navigo path, e.g. '/results/:sessionId'
 * @property {string} name Unique id, used by events and the sidebar
 * @property {LayoutName} layout  Which folder in src/layouts/ wraps the page
 * @property {Access} access   Who may enter (checked in guards.js)
 * @property {() => Promise<object>} load  Lazy import of the page module
 * @property {{ title: string, text: string }} [intro]  Auth layout only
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
		intro: {
			title: "Welcome back.",
			text: "Pick up where you left off. Your subjects and results are waiting.",
		},
		load: () => import("@src/pages/login/login.page.js"),
	},
	{
		path: "/signup",
		name: "signup",
		layout: "auth",
		access: "guest",
		intro: {
			title: "Practise like it's exam day.",
			text: "Timed CBT practice for JAMB and WAEC, with explanations for every answer.",
		},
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
	{
		path: "/setup",
		name: "exam-setup",
		layout: "app",
		access: "member",
		load: () => import("@src/pages/setup/setup.page.js"),
	},
	{
		path: "/forgot-password",
		name: "forgot-password",
		layout: "auth",
		access: "guest",
		intro: {
			title: "Locked out? It happens.",
			text: "Enter your email and we'll send you a link to set a new password.",
		},
		load: () => import("@src/pages/forgot-password/forgot-password.page.js"),
	},
	{
		path: "/reset-password",
		name: "reset-password",
		layout: "auth",
		access: "public", // keep: the recovery link signs them in, 'guest' would bounce them
		intro: {
			title: "Choose a new password.",
			text: "Pick something you'll remember. You'll be logged in right after.",
		},
		load: () => import("@src/pages/reset-password/reset-password.page.js"),
	},
	{
		path: "/history",
		name: "history",
		layout: "app",
		access: "member",
		load: () => import("@src/pages/history/history.page.js"),
	},
	{
		path: "/settings/:section",
		name: "settings-section",
		layout: "app",
		access: "member",
		load: () => import("@src/pages/settings/settings.page.js"),
	},
	{
		path: "/settings",
		name: "settings",
		layout: "app",
		access: "member",
		load: () => import("@src/pages/settings/settings.page.js"),
	},
	{
		path: "/admin",
		name: "admin",
		access: "admin",
		layout: "app",
		load: () => import("@src/pages/admin/admin.page.js"),
	},
	{
		path: "/dashboard",
		name: "dashboard",
		layout: "app",
		access: "member",
		load: () => import("@src/pages/dashboard/dashboard.page.js"),
	},
	{
		path: "/admin/users",
		name: "admin-users",
		layout: "app",
		access: "admin",
		load: () => import("@src/pages/admin-users/admin-users.page.js"),
	},
];
