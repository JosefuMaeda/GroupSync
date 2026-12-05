(function () {
  window.GroupSync = window.GroupSync || {};
  const cfg = window.GROUPSYNC_CONFIG || {};

  if (!window.supabase || !cfg.SUPABASE_URL || !cfg.SUPABASE_KEY ||
      cfg.SUPABASE_URL.includes('YOUR-PROJECT-ID')) {
    console.error('GroupSync: Supabase is not set up. Check js/config.js and your internet connection.');
    alert('GroupSync could not connect to Supabase. Check js/config.js and your internet connection.');
    return;
  }

  window.GroupSync.sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });
})();