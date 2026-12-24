import { createClient } from "@supabase/supabase-js";
// Must run before createClient(): snapshots a recovery link from the URL
// before Supabase consumes and strips the auth hash.
import "@/lib/passwordReset";

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
