process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
process.env.FRONTEND_DIR = '/nonexistent';
const app = require('./server');

let passed = 0, failed = 0;
const check = (name, cond, extra) => {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; console.log(`  ✗ ${name}`, extra !== undefined ? JSON.stringify(extra) : ''); }
};

const server = app.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (method, path, { token, body } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };

  try {
    console.log('Auth');
    let r = await call('GET', '/projects');
    check('protected route rejects anonymous', r.status === 401);
    r = await call('POST', '/auth/login', { body: { name: 'Admin', email: 'bad' } });
    check('login validates email', r.status === 400);
    r = await call('POST', '/auth/login', { body: { name: 'Admin', email: 'admin@groupsync.com' } });
    check('login creates account + token', r.status === 200 && r.body.token && r.body.user.initials === 'A', r.body);
    const admin = r.body.token;
    r = await call('POST', '/auth/login', { body: { name: 'Someone', email: 'ADMIN@groupsync.com' } });
    check('login is case-insensitive on email (same account)', r.body.user.name === 'Admin');

    console.log('Projects');
    r = await call('POST', '/projects', { token: admin, body: { name: 'GroupSync', subtitle: 'Web Dev', deadline: 'Dec 1, 2026' } });
    check('create project', r.status === 201 && /^GR-\d{4}$/.test(r.body.groupCode) && r.body.role === 'Owner' && r.body.membersCount === 1, r.body);
    const proj = r.body;
    r = await call('POST', '/projects', { token: admin, body: { name: '' } });
    check('project name required', r.status === 400);
    r = await call('GET', '/projects?q=group', { token: admin });
    check('list + search projects', r.body.length === 1);

    console.log('Join by group code');
    r = await call('POST', '/auth/join', { body: { groupCode: 'NOPE-0000', name: 'X' } });
    check('invalid code → 404', r.status === 404);
    r = await call('POST', '/auth/join', { body: { groupCode: proj.groupCode.toLowerCase(), name: 'John D.' } });
    check('guest joins with code (case-insensitive)', r.status === 201 && r.body.token && r.body.project.id === proj.id, r.body);
    const john = r.body.token, johnId = r.body.user.id;

    console.log('Members');
    r = await call('POST', `/projects/${proj.id}/members`, { token: admin, body: { name: 'Maria J.', role: 'Member' } });
    check('owner invites member by name', r.status === 201 && r.body.role === 'Member', r.body);
    const mariaId = r.body.id;
    r = await call('POST', `/projects/${proj.id}/members`, { token: admin, body: { name: 'maria j.' } });
    check('duplicate member name → 409', r.status === 409);
    r = await call('POST', `/projects/${proj.id}/members`, { token: john, body: { name: 'Hacker' } });
    check('non-owner cannot invite', r.status === 403);
    r = await call('GET', `/projects/${proj.id}/members`, { token: john });
    check('member list has 3 with Owner first', r.body.length === 3 && r.body[0].role === 'Owner', r.body);

    console.log('Tasks');
    r = await call('POST', '/tasks', { token: admin, body: { title: 'Design UI', project: 'groupsync', assignee: 'John D.', priority: 'High', dueDate: 'Nov 20' } });
    check('create task by project + assignee name', r.status === 201 && r.body.status === 'Pending' && r.body.boardColumn === 'To Do' && r.body.assignee === 'John D.', r.body);
    const t1 = r.body;
    r = await call('POST', '/tasks', { token: admin, body: { title: 'Docs', projectId: proj.id, assignee: 'Maria J.', boardColumn: 'Doing' } });
    check('create from board column derives status', r.body.status === 'In Progress', r.body);
    const t2 = r.body;
    r = await call('POST', '/tasks', { token: admin, body: { title: 'Bad', projectId: proj.id, assignee: 'Nobody' } });
    check('assignee must be a project member', r.status === 400);
    r = await call('POST', `/tasks/${t1.id}/cycle`, { token: john });
    check('cycle: Pending → In Progress (+column Doing)', r.body.status === 'In Progress' && r.body.boardColumn === 'Doing', r.body);
    r = await call('POST', `/tasks/${t1.id}/cycle`, { token: john });
    check('cycle: → Completed (+column Done, completedAt set)', r.body.status === 'Completed' && r.body.boardColumn === 'Done' && r.body.completedAt, r.body);
    r = await call('POST', `/tasks/${t1.id}/cycle`, { token: john });
    check('cycle wraps back to Pending', r.body.status === 'Pending' && r.body.completedAt === null);
    r = await call('POST', `/tasks/${t2.id}/move`, { token: john, body: { column: 'Done' } });
    check('kanban move → Completed', r.body.status === 'Completed', r.body);
    r = await call('PATCH', `/tasks/${t1.id}`, { token: admin, body: { status: 'Done', priority: 'Low' } });
    check("PATCH accepts 'Done' alias", r.body.status === 'Completed' && r.body.priority === 'Low', r.body);
    r = await call('GET', `/tasks?status=Completed&project=All&priority=All&q=des`, { token: admin });
    check('filters + search (All = no filter)', r.body.length === 1 && r.body[0].title === 'Design UI', r.body);
    r = await call('GET', `/projects/${proj.id}/progress`, { token: admin });
    check('progress = done / all (2/2 = 100)', r.body.progress === 100 && r.body.total === 2, r.body);
    r = await call('POST', '/tasks', { token: admin, body: { title: 'Third', projectId: proj.id } });
    const t3 = r.body;
    r = await call('GET', `/projects/${proj.id}/progress`, { token: admin });
    check('progress recalculates (2/3 = 67)', r.body.progress === 67, r.body);

    console.log('Project details (board)');
    r = await call('GET', `/projects/${proj.id}`, { token: john });
    check('board grouped by column with counts', r.body.counts.Done === 2 && r.body.counts['To Do'] === 1 && r.body.members.length === 3, r.body.counts);

    console.log('Access control');
    r = await call('POST', '/auth/login', { body: { name: 'Eve', email: 'eve@x.com' } });
    const eve = r.body.token;
    r = await call('GET', `/projects/${proj.id}`, { token: eve });
    check('non-member cannot see project (404)', r.status === 404);
    r = await call('GET', `/tasks/${t1.id}`, { token: eve });
    check('non-member cannot see task (404)', r.status === 404);
    r = await call('GET', '/tasks', { token: eve });
    check('non-member task list is empty', r.body.length === 0);
    r = await call('DELETE', `/tasks/${t3.id}`, { token: john });
    check('member who did not create task cannot delete it', r.status === 403);
    r = await call('DELETE', `/tasks/${t3.id}`, { token: admin });
    check('owner can delete task', r.status === 204);
    r = await call('DELETE', `/projects/${proj.id}`, { token: john });
    check('member cannot delete project', r.status === 403);
    r = await call('DELETE', `/projects/${proj.id}/members/${(await call('GET', '/auth/me', { token: admin })).body.user.id}`, { token: admin });
    check('last owner cannot be removed', r.status === 400);
    r = await call('PATCH', `/projects/${proj.id}/members/${johnId}`, { token: admin, body: { role: 'Owner' } });
    check('owner promotes member', r.body.role === 'Owner', r.body);

    console.log('Resources');
    r = await call('POST', '/resources', { token: admin, body: { title: 'Figma', type: 'link', url: 'https://figma.com' } });
    check('create LINK resource (type uppercased, category inferred)', r.status === 201 && r.body.type === 'LINK' && r.body.category === 'Links' && r.body.meta === 'LINK • figma.com', r.body);
    r = await call('POST', '/resources', { token: admin, body: { title: 'Bad', type: 'LINK', url: 'javascript:alert(1)' } });
    check('rejects non-http link URLs', r.status === 400);
    r = await call('POST', '/resources', { token: admin, body: { title: 'Proposal', type: 'PDF', url: '245 KB' } });
    check('create PDF resource → Documents', r.body.category === 'Documents' && r.body.meta === 'PDF • 245 KB', r.body);
    r = await call('GET', '/resources?category=Links&q=fig', { token: john });
    check('filter resources by category + search', r.body.length === 1 && r.body[0].uploadedBy === 'Admin', r.body);
    r = await call('GET', '/resources', { token: eve });
    check('non-member sees no resources', r.body.length === 0);

    console.log('Dashboard / Reports');
    r = await call('GET', '/dashboard', { token: john });
    check('dashboard payload', r.body.featuredProject.id === proj.id && r.body.tasks.length === 2 && r.body.members.length === 3 && r.body.totals.completed === 2, r.body);
    r = await call('GET', '/reports?timeframe=week', { token: admin });
    check('report totals', r.body.total === 2 && r.body.completed === 2 && r.body.pending === 0 && r.body.progress === 100, r.body);
    check('report member share sums to ~100', r.body.memberContribution.reduce((s, m) => s + m.share, 0) >= 99, r.body.memberContribution);
    r = await call('GET', `/reports?projectId=${proj.id}&timeframe=bogus`, { token: admin });
    check('report rejects bad timeframe', r.status === 400);

    console.log('Notifications / Settings / Profile');
    r = await call('GET', '/notifications', { token: john });
    check('assignee got a notification', r.body.unread >= 1 && r.body.items.some((n) => n.text.includes('assigned you "Design UI"')), r.body);
    r = await call('POST', '/notifications/read-all', { token: john });
    r = await call('GET', '/notifications', { token: john });
    check('read-all clears unread', r.body.unread === 0);
    r = await call('PATCH', '/settings', { token: john, body: { darkMode: true, taskAssignments: false } });
    check('settings update', r.body.darkMode === true && r.body.taskAssignments === false && r.body.projectUpdates === true, r.body);
    r = await call('PATCH', '/settings', { token: john, body: { hacker: true } });
    check('settings rejects unknown keys', r.status === 400);
    await call('POST', '/tasks', { token: admin, body: { title: 'Muted', projectId: proj.id, assignee: 'John D.' } });
    r = await call('GET', '/notifications', { token: john });
    check('respects taskAssignments=false', !r.body.items.some((n) => n.text.includes('"Muted"')));
    r = await call('PATCH', '/auth/me', { token: admin, body: { email: 'eve@x.com' } });
    check('profile email conflict → 409', r.status === 409);
    r = await call('PATCH', '/auth/me', { token: admin, body: { email: 'admin2@groupsync.com' } });
    check('profile email update', r.body.user.email === 'admin2@groupsync.com');

    console.log('Cleanup behaviour');
    r = await call('DELETE', `/projects/${proj.id}/members/${mariaId}`, { token: admin });
    check('owner removes member', r.status === 204);
    r = await call('GET', `/tasks?projectId=${proj.id}`, { token: admin });
    check("removed member's tasks become unassigned", r.body.find((t) => t.id === t2.id).assignee === '', r.body);
    r = await call('POST', `/projects/${proj.id}/regenerate-code`, { token: admin });
    check('regenerate group code', /^GR-\d{4}$/.test(r.body.groupCode) && r.body.groupCode !== proj.groupCode);
    r = await call('POST', '/auth/join', { body: { groupCode: proj.groupCode, name: 'Late' } });
    check('old group code stops working', r.status === 404);
    r = await call('DELETE', `/projects/${proj.id}`, { token: admin });
    check('owner deletes project', r.status === 204);
    r = await call('GET', '/tasks', { token: admin });
    check('project delete cascades to tasks', r.body.length === 0);
  } catch (e) {
    failed++;
    console.error('Unexpected error:', e);
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  server.close(() => process.exit(failed ? 1 : 0));
});
