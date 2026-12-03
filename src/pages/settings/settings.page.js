import "./settings.styles.css";
import { toast } from "@src/components/toast/toast.js";
import store from "@src/store/app.store.js";
import { themeManager } from "@src/core/theme-manager.js";
import {
	getCurrentUser,
	updatePassword,
	signOut,
} from "@src/services/api/auth.service.js";
import {
	getProfile,
	updateProfile,
} from "@src/services/api/profile.service.js";
import { getStreams } from "@src/services/api/catalog.service.js";
import {
	validateNewPassword,
	authErrorMessage,
} from "@src/utils/validation/auth-fields.js";
import { SettingsView } from "./settings.view.js";
import { settingsEvents } from "./settings.events.js";
import { isSection } from "./settings.helpers.js";

export default function SettingsPage({ params, onDestroy }) {
	const section = isSection(params.section) ? params.section : null;
	const view = SettingsView({ section });

	let destroyed = false;
	let profileBusy = false;
	let passwordBusy = false;
	let currentStream = null;

	// ── Load what this screen needs ────────────────────────────────────────
	getCurrentUser()
		.then((user) => {
			if (!destroyed && user) view.setIdentity({ email: user.email });
		})
		.catch((error) => console.error("Settings user lookup failed:", error));

	const profileRequest = getProfile();

	profileRequest.then(({ data, error }) => {
		if (destroyed) return;
		if (error)
			return toast({ message: error, type: "error", id: "settings-profile" });
		view.setIdentity({ name: data.displayName });
	});

	if (view.active === "stream") {
		Promise.all([getStreams(), profileRequest]).then(([streams, profile]) => {
			if (destroyed) return;
			if (streams.error)
				return toast({
					message: streams.error,
					type: "error",
					id: "settings-streams",
				});
			currentStream = profile.data?.streamCode ?? null;
			view.setStreams(streams.data, currentStream);
		});
	}

	if (view.active === "appearance") view.setTheme(themeManager.preference); // ← ADAPT: getter name

	// ── Handlers ───────────────────────────────────────────────────────────
	const handleProfile = async ({ displayName }) => {
		if (profileBusy) return;
		if (!displayName) {
			view.setFormState("profile", {
				fieldErrors: { displayName: "Enter a name." },
			});
			return;
		}

		profileBusy = true;
		view.setFormState("profile", { busy: true });
		try {
			const { error } = await updateProfile({ displayName });
			if (destroyed) return;

			view.setFormState("profile", { formError: error });
			if (error) return;

			view.setIdentity({ name: displayName });
			view.setEditing("name", false);
			toast({ message: "Name saved.", type: "success", id: "settings-saved" });
		} catch (error) {
			console.error("Profile save failed:", error);
			if (!destroyed)
				view.setFormState("profile", {
					formError: "Something went wrong. Please try again.",
				});
		} finally {
			profileBusy = false;
		}
	};

	const handlePassword = async ({ password, confirm }) => {
		if (passwordBusy) return;

		const fieldErrors = validateNewPassword(password, confirm);
		if (Object.keys(fieldErrors).length) {
			view.setFormState("password", { fieldErrors });
			return;
		}

		passwordBusy = true;
		view.setFormState("password", { busy: true });
		try {
			const { error } = await updatePassword(password);
			if (destroyed) return;

			if (error) {
				view.setFormState("password", { formError: authErrorMessage(error) });
				return;
			}
			view.setEditing("password", false); // closes the form and clears the fields
			toast({
				message: "Password updated.",
				type: "success",
				id: "settings-password",
			});
		} catch (error) {
			console.error("Password update failed:", error);
			if (!destroyed)
				view.setFormState("password", { formError: authErrorMessage(null) });
		} finally {
			passwordBusy = false;
		}
	};

	const handleStream = async (code) => {
		const previous = currentStream;
		currentStream = code;

		const { error } = await updateProfile({ streamCode: code });
		if (destroyed) return;

		if (error) {
			currentStream = previous;
			view.selectStream(previous); // put the radio back
			toast({ message: error, type: "error", id: "settings-stream" });
			return;
		}
		store.setStream(code); // keeps the subjects screen's recommendations in step
		toast({
			message: "Stream updated.",
			type: "success",
			id: "settings-stream",
		});
	};

	const handleTheme = (pref) => themeManager.set(pref);

	/** Same approach as the sidebar: full reload on purpose, so nothing of this user survives. */
	const handleLogout = async (button) => {
		button.disabled = true;
		const { error } = await signOut();

		if (error) {
			console.error("Logout failed:", error);
			toast({
				message: "Could not log out. Please try again.",
				type: "error",
				id: "logout",
			});
			button.disabled = false;
			return;
		}
		location.assign("/login");
	};

	onDestroy(
		settingsEvents(view.el, {
			onEdit: view.setEditing,
			onProfile: handleProfile,
			onPassword: handlePassword,
			onStream: handleStream,
			onTheme: handleTheme,
			onLogout: handleLogout,
		}),
	);
	onDestroy(() => {
		destroyed = true;
	});

	return view.el;
}
