import { createStore } from "./create-store.js";

export const sessionStore = createStore("Session Storage", () => sessionStorage);