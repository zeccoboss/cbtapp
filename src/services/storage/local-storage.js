import { createStore } from "./create-store.js";

export const localStore = createStore("Local Storage", () => localStorage);

// Old names kept so existing code (e.g. the theme manager) doesn't need touching
export const readFromLocalStorage = localStore.get;
export const writeToLocalStorage = localStore.set;
export const removeFromLocalStorage = localStore.remove;