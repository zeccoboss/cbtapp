import { bus } from "@zecco/core/event-bus.js";
import { THEME } from "@zecco/core/event-names.js";
import {
   readFromLocalStorage,
   writeToLocalStorage,
} from "@zecco/services/storage/local-storage.js";

/**
 * What the user chose.
 * @typedef {"system" | "light" | "dark"} ThemePreference
 */

/**
 * What is on screen right now.
 * @typedef {"light" | "dark"} AppliedTheme
 */

/**
 * Payload of THEME.CHANGED.
 * @typedef {Object} ThemeState
 * @property {ThemePreference} preference
 * @property {AppliedTheme} applied
 */

/** Every value a user can choose, in the order a settings page would list them. */
export const THEME_PREFERENCES = Object.freeze(
   /** @type {ThemePreference[]} */
   (["system", "light", "dark"]),
);

const STORAGE_KEY = "theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * ThemeManager — decides which theme is applied and tells the page.
 *
 * Its only output to the page is the `data-theme` attribute on <html>.
 * All colours live in styles/tokens.css and switch when that attribute changes.
 *
 * Two values are kept apart on purpose:
 *   preference: what the user chose ("system", "light" or "dark")
 *   applied:    what is on screen ("light" or "dark")
 * In "system" mode the applied theme follows the operating system.
 *
 * The inline script in index.html applies the saved theme before the first
 * paint. It uses the same storage key and the same "system" rule as this file,
 * so keep the two in step.
 *
 * @example
 * themeManager.init();         // once, at boot
 * themeManager.set("dark");    // from a settings page
 * bus.on(THEME.CHANGED, ({ applied }) => { ... });
 */
class ThemeManager {
   /** @type {ThemePreference} */
   #preference = "system";
   
   /** @type {AppliedTheme} */
   #applied = "light";
   
   #systemQuery = window.matchMedia(DARK_QUERY);
   
   #started = false;
   
   /**
    * Read the saved preference, apply it, and start following the OS.
    * Safe to call more than once.
    */
   init() {
      if (this.#started) return;
      this.#started = true;
      
      this.#preference = this.#readSaved();
      this.#applied = this.#resolve();
      this.#paint();
      
      this.#systemQuery.addEventListener("change", () => {
         if (this.#preference === "system") this.#update();
      });
   }
   
   /** @returns {ThemePreference} */
   get preference() {
      return this.#preference;
   }
   
   /** @returns {AppliedTheme} */
   get applied() {
      return this.#applied;
   }
   
   /**
    * Change the preference, save it and apply it. Unknown values are ignored.
    * @param {ThemePreference} preference
    */
   set(preference) {
      if (!THEME_PREFERENCES.includes(preference)) return;
      if (preference === this.#preference) return;
      
      this.#preference = preference;
      writeToLocalStorage(STORAGE_KEY, preference);
      this.#update();
   }
   
   /** @returns {ThemePreference} The saved value, or "system" if missing or invalid. */
   #readSaved() {
      const saved = readFromLocalStorage(STORAGE_KEY);
      return THEME_PREFERENCES.includes(saved) ? saved : "system";
   }
   
   /** @returns {AppliedTheme} */
   #resolve() {
      if (this.#preference === "system") {
         return this.#systemQuery.matches ? "dark" : "light";
      }
      return this.#preference;
   }
   
   #paint() {
      document.documentElement.dataset.theme = this.#applied;
   }
   
   /** Recalculate, repaint and announce. */
   #update() {
      this.#applied = this.#resolve();
      this.#paint();
      
      /** @type {ThemeState} */
      const state = { preference: this.#preference, applied: this.#applied };
      bus.emit(THEME.CHANGED, state);
   }
}

export const themeManager = new ThemeManager();