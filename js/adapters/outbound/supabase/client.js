let cachedClient = null;

export function createSupabaseClient() {
  if (cachedClient) return cachedClient;

  const cfg = window.GROUPSYNC_CONFIG || {};
  const rawUrl = (cfg.SUPABASE_URL || cfg.url || '').trim();
  const url = rawUrl && !/^https?:\/\//i.test(rawUrl)
    ? `https://${rawUrl}.supabase.co`
    : rawUrl;
  const key = (cfg.SUPABASE_KEY || cfg.SUPABASE_ANON_KEY || cfg.anonKey || cfg.key || '').trim();

  if (!window.supabase || !url || !key) {
    console.error('GroupSync: Supabase is not set up. Check js/main/config.js and your internet connection.');
    return null;
  }

  cachedClient = window.supabase.createClient(url, key);
  window.GroupSync = window.GroupSync || {};
  window.GroupSync.sb = cachedClient;
  return cachedClient;
}

export const sb = createSupabaseClient();