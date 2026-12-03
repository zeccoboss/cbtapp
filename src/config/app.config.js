/**
 * @file Application-wide configuration.
 *
 * This is the ONLY module that reads `import.meta.env`.
 * Everything else imports `appConfig` instead, so if an env variable
 * is renamed or missing, there is exactly one place to look.
 *
 * Location: src/config/app.config.js
 */

/**
 * Reads a required environment variable and fails loudly if it is missing.
 * A clear crash at startup beats a vague "fetch failed" ten screens later.
 *
 * @param {string} key - Variable name, must start with VITE_ to be exposed by Vite.
 * @returns {string} The variable's value.
 * @throws {Error} When the variable is missing or empty.
 */
function requireEnv(key) {
	const value = import.meta.env[key];

	if (!value) {
		throw new Error(
			`[app.config] Missing environment variable "${key}". Add it to your .env file (see .env.example).`,
		);
	}

	return value;
}

/**
 * Frozen app configuration. Read-only at runtime.
 *
 * @typedef {Object} AppConfig
 * @property {string} APP_NAME - Display name (titles, UI text).
 * @property {string} APP_TAGLINE - Short marketing line.
 * @property {string} STORAGE_PREFIX - Namespace for localStorage/sessionStorage keys.
 *   Deliberately separate from APP_NAME so a rebrand doesn't orphan saved data.
 * @property {boolean} IS_DEV - True when running `vite dev`.
 * @property {{ URL: string, PUBLISHABLE_KEY: string }} SUPABASE - Supabase project credentials.
 *   PUBLISHABLE_KEY (sb_publishable_...) replaces the legacy anon key.
 */

/** @type {Readonly<AppConfig>} */
export const appConfig = Object.freeze({
	APP_NAME: import.meta.env.VITE_APP_NAME || "ExamPrep",
	APP_TAGLINE: "Practice Smarter, Perform Better",
	STORAGE_PREFIX: "examprep",
	IS_DEV: import.meta.env.DEV,
	CONTACT: {
		email: "ezekielobang@gmail.com", // e.g. "hello@yourdomain.com"
		whatsapp: "2348146441624", // digits only, with country code, no "+": "2348012345678"
		telegram: "@zeccoboss", // username only, no "@"
	},

	SUPABASE: Object.freeze({
		URL: requireEnv("VITE_SUPABASE_URL"),
		PUBLISHABLE_KEY: requireEnv("VITE_SUPABASE_PUBLISHABLE_KEY"),
	}),
});
