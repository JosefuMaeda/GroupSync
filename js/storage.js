window.GroupSync = window.GroupSync || {};

// Server-backed storage. The data now lives in MySQL (through backend/api/*.php),
// so every signed-in user sees the same shared projects, tasks and members.
//
// The pages still call getData() / saveData(data) like before:
//   getData()   -> loads the signed-in user's workspace from the server (once per page load)
//   saveData(d) -> compares d with what the server sent, and sends only the changes
(function () {
  const NEW_ID = /^(proj|task|mem|res)-/;   // ids that pages generate for brand-new items

  let cache = null;      // the object pages work with
  let snapshot = null;   // untouched copy of what the server sent
  let warned = false;
  let initPromise = null;

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const isNew = (id) => NEW_ID.test(String(id));

  function emptyData() {
    return {
      currentUser: { id: '', name: 'Guest', initials: 'G', role: 'Member', email: '' },
      projects: [], tasks: [], members: [], resources: [], notifications: [],
      settings: { darkMode: false, deadlineReminders: true, taskAssignments: true,
                  projectUpdates: true, accountVisibility: true, projectVisibility: true }
    };
  }

  // Synchronous request so the existing page code (which expects data right away) keeps working.
  function request(method, file, payload) {
    const x = new XMLHttpRequest();
    x.open(method, API + file, false);
    x.setRequestHeader('Content-Type', 'application/json');
    try {
      x.send(payload ? JSON.stringify(payload) : null);
    } catch (e) {
      return { status: 0, json: { success: false, message: 'Cannot reach the server.' } };
    }
    let json;
    try { json = JSON.parse(x.responseText); }
    catch (e) { json = { success: false, message: 'Server error (' + x.status + '). Is Apache running and backend/db.php set up?' }; }
    return { status: x.status, json: json };
  }

  function showProblem(message) {
    if (window.GroupSync.UI && window.GroupSync.UI.showToast) {
      window.GroupSync.UI.showToast(message);
    } else if (!warned) {
      warned = true;
      alert(message);
    }
  }

  async function load() {
    const sb = window.GroupSync.sb;
    let ok = false;
    if (!sb) {
      showProblem('Supabase is not set up. Check js/config.js.');
      cache = emptyData();
      snapshot = clone(cache);
      return false;
    }
    try {
      const { data: s } = await sb.auth.getSession();
      if (!s || !s.session) {                 // not signed in
        cache = emptyData();
        snapshot = clone(cache);
        location.replace('index.html');
        return false;
      }
      const { data, error, status } = await sb.rpc('get_workspace');
      if (error) {
        if (error.code === 'PT401' || status === 401) {   // session no longer valid
          await sb.auth.signOut();
          location.replace('index.html');
        } else {
          showProblem(error.message || 'Could not load your data.');
        }
        cache = emptyData();
      } else {
        cache = data;
        ok = true;
      }
    } catch (e) {
      showProblem('Cannot reach Supabase. Check your internet connection.');
      cache = emptyData();
    }
    snapshot = clone(cache);
    return ok;
  }

  // ---- work out what changed between the server copy and the page's copy ----
  function computeOps(before, after) {
    const ops = [];
    const byId = (list) => Object.fromEntries((list || []).map((x) => [x.id, x]));
    const oldProjects = byId(before.projects);
    const oldTasks = byId(before.tasks);

    const projectIdByName = {};
    after.projects.forEach((p) => { if (!isNew(p.id)) projectIdByName[p.name] = p.id; });
    const memberIdByName = {};
    after.members.forEach((m) => { if (!isNew(m.id)) memberIdByName[m.name] = m.id; });

    // projects + their members
    after.projects.forEach((p) => {
      if (isNew(p.id)) {
        ops.push({ op: 'createProject', name: p.name, subtitle: p.subtitle || '',
                   description: p.description || '', deadline: p.deadline || '' });
        return;
      }
      const old = oldProjects[p.id];
      const now = p.memberIds || [];
      if (old) {
        (old.memberIds || []).filter((id) => !now.includes(id))
          .forEach((uid) => ops.push({ op: 'removeMember', projectId: p.id, userId: uid }));
      }
      now.filter(isNew).forEach((mid) => {
        const m = after.members.find((x) => x.id === mid);
        if (m) ops.push({ op: 'inviteMember', projectId: p.id, email: m.email || '', role: m.role || 'Member' });
      });
    });

    const oldMembers = byId(before.members);
    after.members.forEach((m) => {
      const old = oldMembers[m.id];
      if (isNew(m.id) || !old) return;
      Object.keys(m.roles || {}).forEach((pid) => {
        const was = (old.roles || {})[pid];
        if (!isNew(pid) && was && m.roles[pid] !== was) {
          ops.push({ op: 'updateRole', projectId: pid, userId: m.id, role: m.roles[pid] });
        }
      });
    });

    // tasks
    after.tasks.forEach((t) => {
      if (isNew(t.id)) {
        ops.push({ op: 'createTask', projectId: t.projectId || projectIdByName[t.project],
                   title: t.title, assigneeId: memberIdByName[t.assignee] || null,
                   priority: t.priority, dueDate: t.dueDate || '', status: t.status });
        return;
      }
      const old = oldTasks[t.id];
      if (!old) return;
      const change = {};
      ['title', 'status', 'priority', 'dueDate'].forEach((k) => { if (t[k] !== old[k]) change[k] = t[k]; });
      if (t.assignee !== old.assignee) change.assigneeId = memberIdByName[t.assignee] || null;
      if (Object.keys(change).length) ops.push(Object.assign({ op: 'updateTask', id: t.id }, change));
    });
    before.tasks.forEach((t) => {
      if (!after.tasks.some((x) => x.id === t.id)) ops.push({ op: 'deleteTask', id: t.id });
    });

    // resources
    const firstProject = after.projects.find((p) => !isNew(p.id));
    after.resources.forEach((r) => {
      if (isNew(r.id)) {
        ops.push({ op: 'createResource', projectId: r.projectId || (firstProject && firstProject.id) || '',
                   title: r.title, type: r.type, category: r.category, url: r.url, meta: r.meta });
      }
    });
    (before.resources || []).forEach((r) => {
      if (!after.resources.some((x) => x.id === r.id)) ops.push({ op: 'deleteResource', id: r.id });
    });

    // settings + profile
    if (JSON.stringify(after.settings) !== JSON.stringify(before.settings)) {
      ops.push({ op: 'saveSettings', settings: after.settings });
    }
    if (after.currentUser.email !== before.currentUser.email) {
      ops.push({ op: 'updateProfile', email: after.currentUser.email });
    }
    return ops;
  }

  const Storage = {
    lastError: null,

    getData() {
      if (!cache) load();
      return cache;
    },

        // Pages call this once, first: if (!(await GroupSync.Storage.init())) return;
    init() {
      if (!initPromise) initPromise = load();
      return initPromise;
    },

    getData() {
      if (!cache) {
        console.warn('GroupSync: call await Storage.init() before getData().');
        cache = emptyData();
        snapshot = clone(cache);
      }
      return cache;
    },

    async saveData(data) {
      Storage.lastError = null;
      const ops = computeOps(snapshot, data);
      if (ops.length) {
        const { data: res, error } = await window.GroupSync.sb.rpc('apply_ops', { ops: ops });
        if (error) {
          Storage.lastError = error.message || 'Could not save your changes.';
          showProblem(Storage.lastError);
        } else if (res && res.deletedFiles && res.deletedFiles.length) {
          try { await window.GroupSync.sb.storage.from('resources').remove(res.deletedFiles); }
          catch (e) { console.warn('Could not remove file from storage:', e); }
        }
      }
      await load();                 // always show what the database really has now
      return !Storage.lastError;
    },

    // Kept so old calls do not break: reloads the data from Supabase.
    async resetDemoData() { await load(); return cache; },

    // Kept so old calls do not break. Data now lives on the server.
    resetDemoData() { load(); return cache; },

    getProjectMembers(data, proj) {
      if (!proj || !Array.isArray(proj.memberIds)) return data.members;
      return data.members.filter((m) => proj.memberIds.includes(m.id));
    },

    currentMemberId(data) {
      return data.currentUser && data.currentUser.id ? data.currentUser.id : null;
    },

    _computeOps: computeOps   // exposed for testing
  };

  window.GroupSync.Storage = Storage;
})();
