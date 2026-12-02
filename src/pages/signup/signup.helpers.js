const MIN_LENGTH = 8;
const MAX_BYTES = 72; // bcrypt (what Supabase hashes with) only reads the first 72 bytes
const EMAIL_RE = /^\S+@\S+\.\S+$/;

/** Returns { field: message } for each problem; empty object means valid. */
export function validateSignup({ email, password, confirm }) {
   const errors = {};
   
   if (!email) errors.email = "Enter your email.";
   else if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email.";
   
   if (password.length < MIN_LENGTH) {
      errors.password = `Use at least ${MIN_LENGTH} characters.`;
   } else if (new TextEncoder().encode(password).length > MAX_BYTES) {
      errors.password = "Password is too long. Use 72 characters or fewer.";
   } else if (confirm !== password) {
      errors.confirm = "Passwords don't match.";
   }
   
   return errors;
}

/** Turns a Supabase signup error into something a student can act on. */
export function friendlySignupError(error) {
   switch (error?.code) {
      case "user_already_exists":
         return "An account with this email already exists. Try logging in.";
      case "weak_password":
         return "That password is too easy to guess. Try a longer one.";
      case "over_email_send_rate_limit":
         return "Too many attempts. Wait a few minutes and try again.";
      default:
         return "Could not create your account. Check your connection and try again.";
   }
}