import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const SUPABASE_URL = 'https://weqivwcbwbzlbsnqycue.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_KT9fSOpWy3CJR5trWV-86w_FvMEXOY0'; // public anon key only

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false, // RN has no URL redirects
  },
});
