import { appConfig } from "@src/config/app.config.js";
import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
	appConfig.SUPABASE.URL,
	appConfig.SUPABASE.PUBLISHABLE_KEY,
);
