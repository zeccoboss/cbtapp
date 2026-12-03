import "./toast.css";

/**
 * Toast — Lightweight notification system
 *
 * Singleton container mounted once on document.body at boot.
 * Call toast() from anywhere in the app.
 *
 * Usage:
 *   import { toast } from "@src/components/toast/toast.js";
 *
 *   toast({ message: "Track uploaded!" });
 *   toast({ message: "Login required", type: "warning" });
 *   toast({ message: "Something went wrong", type: "error" });
 *   toast({ message: "Redirecting...", type: "info", duration: 5000 });
 *   toast({
 *     message: "Upload complete",
 *     type: "success",
 *     action: { label: "View", onClick: () => router.navigate("/library") }
 *   });
 *
 * Props:
 *   message  {string}   — required, text to display
 *   type     {string}   — "success" | "error" | "warning" | "info" (default: "info")
 *   duration {number}   — ms before auto-dismiss (default: 3500)
 *   id       {string}   — optional, lets you dismiss a specific toast programmatically
 *   action   {Object}   — optional { label: string, onClick: Function }
 */

// ── Icon map per type ────────────────────────────────────────
const ICONS = {
   success: "bi-check-circle-fill",
   error: "bi-exclamation-circle-fill",
   warning: "bi-exclamation-triangle-fill",
   info: "bi-info-circle-fill",
};

// ── Singleton container ───────────────────────────────────────
let container = null;

const getContainer = () => {
   if (container && document.body.contains(container)) return container;
   
   container = document.createElement("div");
   container.className = "toast-container";
   container.setAttribute("aria-live", "polite");
   container.setAttribute("aria-atomic", "false");
   document.body.appendChild(container);
   return container;
};

// ── Active toasts map ─────────────────────────────────────────
// Keyed by id so programmatic dismiss works
const activeToasts = new Map();

// ── Dismiss a single toast ────────────────────────────────────
const dismiss = (id) => {
   const el = activeToasts.get(id);
   if (!el || el.classList.contains("toast--out")) return; // already leaving
   
   el.classList.add("toast--out");
   
   const remove = () => {
      el.remove();
      activeToasts.delete(id);
   };
   el.addEventListener("animationend", remove, { once: true });
   setTimeout(remove, 400); // fallback if animationend never fires
};

// ── Main toast function ───────────────────────────────────────
/**
 * @param {Object} props
 * @param {string}   props.message
 * @param {string}   [props.type="info"]
 * @param {number}   [props.duration=3500]
 * @param {string}   [props.id]
 * @param {Object}   [props.action]
 * @param {string}   props.action.label
 * @param {Function} props.action.onClick
 * @returns {string} id — use to dismiss programmatically
 */
const toast = ({
   message,
   type = "info",
   duration = 3500,
   id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
   action = null,
}) => {
   if (!message) return id;
   
   if (!message) return id;
   if (activeToasts.has(id)) return id; // same toast already on screen
   
   const validType = ["success", "error", "warning", "info"].includes(type) ?
      type :
      "info";
   const icon = ICONS[validType];
   const c = getContainer();
   
   
   // Build toast element (dynamic text goes in via textContent, never innerHTML)
   const el = document.createElement("div");
   el.className = `toast toast--${validType}`;
   el.setAttribute("role", validType === "error" ? "alert" : "status");
   el.dataset.id = id;
   
   const iconWrap = document.createElement("div");
   iconWrap.className = "toast-icon";
   iconWrap.innerHTML = `<i class="bi ${icon}" aria-hidden="true"></i>`; // from our own ICONS map
   
   const text = document.createElement("span");
   text.className = "toast-message";
   text.textContent = message;
   
   const right = document.createElement("div");
   right.className = "toast-right";
   
   if (action) {
      const actionBtn = document.createElement("button");
      actionBtn.className = "toast-action-btn";
      actionBtn.type = "button";
      actionBtn.textContent = action.label;
      actionBtn.addEventListener("click", () => {
         action.onClick?.();
         dismiss(id);
      });
      right.append(actionBtn);
   }
   
   const closeBtn = document.createElement("button");
   closeBtn.className = "toast-close-btn";
   closeBtn.type = "button";
   closeBtn.setAttribute("aria-label", "Dismiss");
   closeBtn.innerHTML = `<i class="bi bi-x" aria-hidden="true"></i>`;
   closeBtn.addEventListener("click", () => dismiss(id));
   right.append(closeBtn);
   
   el.append(iconWrap, text, right);
   
   // Mount
   c.appendChild(el);
   activeToasts.set(id, el);
   
   // Auto-dismiss, paused while hovered
   let timer = setTimeout(() => dismiss(id), duration);
   el.addEventListener("mouseenter", () => clearTimeout(timer));
   el.addEventListener("mouseleave", () => {
      timer = setTimeout(() => dismiss(id), 1500);
   });
   
   return id;
};

// ── Programmatic dismiss by id ────────────────────────────────
/**
 * Dismiss a specific toast by the id returned from toast()
 * @param {string} id
 */
const dismissToast = (id) => dismiss(id);

/**
 * Dismiss all active toasts
 */
const dismissAll = () => {
   activeToasts.forEach((_, id) => dismiss(id));
};

export { toast, dismissToast, dismissAll };
export default toast;