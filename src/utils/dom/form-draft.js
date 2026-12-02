import { sessionStore } from "@src/services/storage/session-storage.js";

/**
 * Restores a form's typed values from sessionStorage and keeps saving them as the user types.
 * Password inputs are NEVER saved. Add data-no-draft to any other input to skip it too.
 *
 * @param {HTMLFormElement} form
 * @param {string} key  Drafts with the same key share values (matching field names only)
 * @returns {() => void} Call after a successful submit to clear the draft
 */
export function bindFormDraft(form, key) {
   const skip = (field) =>
      !field.name || field.type === "password" || "noDraft" in field.dataset;
   
   // Restore
   const saved = sessionStore.get(key) ?? {};
   for (const field of form.elements) {
      if (skip(field) || !(field.name in saved)) continue;
      field.value = saved[field.name];
   }
   
   // Save on every keystroke
   form.addEventListener("input", () => {
      const data = {};
      for (const field of form.elements) {
         if (!skip(field)) data[field.name] = field.value;
      }
      sessionStore.set(key, data);
   });
   
   return () => sessionStore.remove(key);
}