// Cliente Supabase — anon/publishable key é pública por design (protegida por RLS).
import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://jsecszctqyneehonquia.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_WOZeFTiQ7SIAQ2o-jocFbw_v5Lpjvkc";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
  },
});
