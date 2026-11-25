// GroupSync API client. Include it before your page scripts:
//   <script src="js/api.js"></script>
// Every method returns a Promise and throws an Error (with .status and .details) on failure.
window.GroupSync = window.GroupSync || {};

(function () {
  // Served by the backend -> same origin. Opened from a file or another dev server -> talk to localhost:3000.
  const BASE = window.GROUPSYNC_API ||
    (location.protocol === 'file:' || (location.port && location.port !== '3000') ? 'http://localhost:3000/api' : '/api');
  const TOKEN_KEY = 'groupsync_token';

  const getToken = () => localStorage.getItem(TOKEN_KEY);
  const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
  const clearToken = () => localStorage.removeItem(TOKEN_KEY);

  async function request(method, path, body, query) {
    const qs = query
      ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()
      : '';
    const res = await fetch(BASE + path + qs, {
      method,
      headers: { 'Content-Type': 'application/json', ...(getToken() ? { Authorization: 'Bearer ' + getToken() } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && !path.startsWith('/auth/')) {   // session expired -> back to login
        clearToken();
        if (!location.pathname.endsWith('index.html') && location.pathname !== '/') location.href = 'index.html';
      }
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.details = data.details;
      throw err;
    }
    return data;
  }
  const get = (p, q) => request('GET', p, undefined, q);
  const post = (p, b) => request('POST', p, b ?? {});
  const patch = (p, b) => request('PATCH', p, b);
  const del = (p) => request('DELETE', p);

  const saveSession = (data) => { setToken(data.token); return data; };

  window.GroupSync.API = {
    isLoggedIn: () => Boolean(getToken()),

    // ---- auth ----
    login: (name, email, password) => post('/auth/login', { name, email, password }).then(saveSession),
    joinWithCode: (groupCode, name) => post('/auth/join', { groupCode, name }).then(saveSession),
    logout: () => { clearToken(); location.href = 'index.html'; },
    me: () => get('/auth/me'),                                   // { user, settings }
    updateProfile: (fields) => patch('/auth/me', fields),        // { name?, email? }

    // ---- projects ----
    projects: {
      list: (q) => get('/projects', { q }),
      create: (p) => post('/projects', p),                       // { name, subtitle, deadline, ... }
      get: (id) => get(`/projects/${id}`),                       // { project, members, tasks, board, counts }
      update: (id, p) => patch(`/projects/${id}`, p),
      remove: (id) => del(`/projects/${id}`),
      progress: (id) => get(`/projects/${id}/progress`),
      regenerateCode: (id) => post(`/projects/${id}/regenerate-code`),
    },

    // ---- members (per project) ----
    members: {
      list: (projectId) => get(`/projects/${projectId}/members`),
      invite: (projectId, { name, role, email }) => post(`/projects/${projectId}/members`, { name, role, email }),
      setRole: (projectId, userId, role) => patch(`/projects/${projectId}/members/${userId}`, { role }),
      remove: (projectId, userId) => del(`/projects/${projectId}/members/${userId}`),
    },

    // ---- tasks ----
    tasks: {
      list: (filters) => get('/tasks', filters),                 // { projectId, project, status, priority, assignee, q, limit }
      create: (t) => post('/tasks', t),                          // { title, project|projectId, assignee, priority, dueDate, boardColumn? }
      update: (id, t) => patch(`/tasks/${id}`, t),
      cycleStatus: (id) => post(`/tasks/${id}/cycle`),           // Pending → In Progress → Completed
      move: (id, column) => post(`/tasks/${id}/move`, { column }), // 'To Do' | 'Doing' | 'Done'
      remove: (id) => del(`/tasks/${id}`),
    },

    // ---- resources ----
    resources: {
      list: (filters) => get('/resources', filters),             // { category, q, projectId }
      create: (r) => post('/resources', r),                      // { title, type, category, url, projectId? }
      remove: (id) => del(`/resources/${id}`),
    },

    // ---- aggregates ----
    dashboard: (opts) => get('/dashboard', opts),
    reports: (opts) => get('/reports', opts),                    // { timeframe: 'week'|'month'|'all', projectId? }

    // ---- notifications & settings ----
    notifications: {
      list: () => get('/notifications'),                         // { unread, items:[{id,text,time}] }
      readAll: () => post('/notifications/read-all'),
    },
    settings: {
      get: () => get('/settings'),
      update: (partial) => patch('/settings', partial),          // { darkMode: true, ... }
    },
  };
})();
