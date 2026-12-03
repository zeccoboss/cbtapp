export const SECTIONS = [
	{ key: "profile", label: "Profile", icon: "bi-person" },
	{ key: "stream", label: "Stream", icon: "bi-mortarboard" },
	{ key: "appearance", label: "Appearance", icon: "bi-circle-half" },
	{ key: "account", label: "Account", icon: "bi-shield-lock" },
];

export const THEME_OPTIONS = [
	{ value: "system", label: "System", hint: "Match your device" },
	{ value: "light", label: "Light", hint: "Always light" },
	{ value: "dark", label: "Dark", hint: "Always dark" },
];

export const isSection = (key) => SECTIONS.some((s) => s.key === key);
