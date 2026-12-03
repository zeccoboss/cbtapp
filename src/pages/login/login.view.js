export function LoginView() {
   const el = document.createElement("section");
   el.className = "login";
   
   el.innerHTML = `
    <h1>Welcome back</h1>
    <p>Log in to continue practising.</p>
    <form class="login__form" novalidate>
      <div class="login__field">
        <label for="login-email">Email</label>
        <input id="login-email" name="email" type="email" autocomplete="email" inputmode="email" required />
        <p class="login__error" data-error-for="email" hidden></p>
      </div>
      <div class="login__field">
        <label for="login-password">Password</label>
        <input id="login-password" name="password" type="password" autocomplete="current-password" required />
        <p class="login__error" data-error-for="password" hidden></p>
      </div>
      <p class="login__error" role="alert" data-form-error hidden></p>
      <button type="submit" class="login__submit">Log in</button>
    </form>
    <p class="login__alt">New here? <a href="/signup" data-navigo>Create an account</a></p>
  `;
   
   const form = el.querySelector("form");
   const submitBtn = el.querySelector(".login__submit");
   const formErrorEl = el.querySelector("[data-form-error]");
   const fieldErrorEls = el.querySelectorAll("[data-error-for]");
   
   /**
    * @param {{ status?: 'idle'|'submitting', formError?: string|null, fieldErrors?: Record<string,string> }} state
    */
   const setState = ({ status = "idle", formError = null, fieldErrors = {} } = {}) => {
      const submitting = status === "submitting";
      submitBtn.disabled = submitting;
      submitBtn.textContent = submitting ? "Logging in…" : "Log in";
      
      formErrorEl.textContent = formError ?? "";
      formErrorEl.hidden = !formError;
      
      for (const node of fieldErrorEls) {
         const name = node.dataset.errorFor;
         const message = fieldErrors[name];
         node.textContent = message ?? "";
         node.hidden = !message;
         form.elements[name].setAttribute("aria-invalid", String(Boolean(message)));
      }
   };
   
   return { el, form, setState };
}