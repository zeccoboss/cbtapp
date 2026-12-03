export function SignupView() {
   const el = document.createElement("section");
   el.className = "signup";
   
   el.innerHTML = `
    <div data-panel="form">
      <h1>Create your account</h1>
      <p>Just an email and a password to get started.</p>
      <form class="signup__form" novalidate>
        <div class="signup__field">
          <label for="signup-email">Email</label>
          <input id="signup-email" name="email" type="email" autocomplete="email" inputmode="email" required />
          <p class="signup__error" data-error-for="email" hidden></p>
        </div>
        <div class="signup__field">
          <label for="signup-password">Password</label>
          <input id="signup-password" name="password" type="password" autocomplete="new-password" aria-describedby="signup-password-hint" required />
          <p class="signup__hint" id="signup-password-hint">At least 8 characters.</p>
          <p class="signup__error" data-error-for="password" hidden></p>
        </div>
        <div class="signup__field">
          <label for="signup-confirm">Confirm password</label>
          <input id="signup-confirm" name="confirm" type="password" autocomplete="new-password" required />
          <p class="signup__error" data-error-for="confirm" hidden></p>
        </div>
        <p class="signup__error" role="alert" data-form-error hidden></p>
        <button type="submit" class="signup__submit">Create account</button>
      </form>
      <p class="signup__alt">Already have an account? <a href="/login" data-navigo>Log in</a></p>
    </div>

    <div data-panel="sent" hidden>
      <h1>Check your inbox</h1>
      <p>We sent a confirmation link to <strong data-sent-email></strong>. Open it to finish creating your account.</p>
      <button type="button" class="signup__link-btn" data-reset>Use a different email</button>
    </div>
  `;
   
   const form = el.querySelector("form");
   const formPanel = el.querySelector('[data-panel="form"]');
   const sentPanel = el.querySelector('[data-panel="sent"]');
   const sentEmail = el.querySelector("[data-sent-email]");
   const submitBtn = el.querySelector(".signup__submit");
   const formErrorEl = el.querySelector("[data-form-error]");
   const fieldErrorEls = el.querySelectorAll("[data-error-for]");
   
   /**
    * @param {{ status?: 'idle'|'submitting'|'sent', formError?: string|null,
    *           fieldErrors?: Record<string,string>, email?: string }} state
    */
   const setState = ({ status = "idle", formError = null, fieldErrors = {}, email = "" } = {}) => {
      const sent = status === "sent";
      formPanel.hidden = sent;
      sentPanel.hidden = !sent;
      
      if (sent) {
         sentEmail.textContent = email; // textContent, never innerHTML
         form.elements.password.value = ""; // don't leave passwords sitting in the DOM
         form.elements.confirm.value = "";
      }
      
      const submitting = status === "submitting";
      submitBtn.disabled = submitting;
      submitBtn.textContent = submitting ? "Creating account…" : "Create account";
      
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