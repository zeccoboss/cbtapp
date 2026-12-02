export function signupEvents(view, { onSubmit }) {
   view.form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(view.form);
      onSubmit({
         email: String(data.get("email")).trim(),
         password: String(data.get("password")),
         confirm: String(data.get("confirm")),
      });
   });
   
   // From the "check your inbox" panel back to the form
   view.el.querySelector("[data-reset]").addEventListener("click", () => {
      view.setState({ status: "idle" });
   });
}