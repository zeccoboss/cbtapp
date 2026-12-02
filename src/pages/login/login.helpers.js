/** Returns { field: message } for each problem; empty object means valid. */
export function validateLogin({ email, password }) {
   const errors = {};
   if (!email) errors.email = "Enter your email.";
   else if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = "Enter a valid email.";
   if (!password) errors.password = "Enter your password.";
   return errors;
}

/** Turns a Supabase auth error into something a student can act on. */
export function friendlyAuthError(error) {
   switch (error?.code) {
      case "invalid_credentials":
         return "Incorrect email or password.";
      case "email_not_confirmed":
         return "Please confirm your email first. Check your inbox.";
      default:
         return "Could not log in. Check your connection and try again.";
   }
}