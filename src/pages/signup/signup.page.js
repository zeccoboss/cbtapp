import "./signup.styles.css";
import { router } from "@src/router/router.js";
import { signUp } from "@src/services/api/auth.service.js";
import { bindFormDraft } from "@src/utils/dom/form-draft.js";
import { SignupView } from "./signup.view.js";
import { signupEvents } from "./signup.events.js";
import { validateSignup, friendlySignupError } from "./signup.helpers.js";

export default function SignupPage() {
   const view = SignupView();
   const clearDraft = bindFormDraft(view.form, "draft:auth"); // same key as login: email carries over
   let busy = false;
   
   const handleSubmit = async ({ email, password, confirm }) => {
      if (busy) return;
      
      const fieldErrors = validateSignup({ email, password, confirm });
      if (Object.keys(fieldErrors).length) {
         view.setState({ fieldErrors });
         return;
      }
      
      busy = true;
      view.setState({ status: "submitting" });
      
      try {
         const { data, error } = await signUp(email, password);
         if (error) {
            view.setState({ formError: friendlySignupError(error) });
            return;
         }
         
         clearDraft();
         
         if (data.session) {
            router.navigate("/subjects"); // confirmation off: already logged in
            return;
         }
         view.setState({ status: "sent", email }); // confirmation on: wait for the email link
      } catch (error) {
         console.error("Signup failed:", error);
         view.setState({ formError: friendlySignupError(null) });
      } finally {
         busy = false;
      }
   };
   
   signupEvents(view, { onSubmit: handleSubmit });
   return view.el;
}