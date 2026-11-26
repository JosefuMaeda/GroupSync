require('dotenv').config({ quiet: true });
const { db } = require('./db');
const { pickColor, STATUS_TO_COLUMN, normalizeStatus } = require('./util');

const force = process.argv.includes('--force');
if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n && !force) {
  console.log('Database already has data. Re-run with --force to wipe and reseed.');
  process.exit(0);
}

db.transaction(() => {
  for (const t of ['notifications', 'resources', 'tasks', 'project_members', 'projects', 'users']) db.exec(`DELETE FROM ${t}`);
  db.exec("DELETE FROM sqlite_sequence");

  const user = (name, email, color) =>
    db.prepare('INSERT INTO users (name, email, color) VALUES (?,?,?)').run(name, email, color || pickColor(email)).lastInsertRowid;
  const U = {
    Admin: user('Admin', 'admin@groupsync.com', '#2563EB'),
    John: user('John D.', 'john@groupsync.com', '#0EA5E9'),
    Maria: user('Maria J.', 'maria@groupsync.com', '#6366F1'),
    Ralph: user('Ralph L.', 'ralph@groupsync.com', '#14B8A6'),
  };

  const project = (p, owner, members) => {
    const id = db.prepare(`INSERT INTO projects (name, subtitle, description, deadline, status, color, icon, group_code, created_by)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(p.name, p.subtitle, p.description, p.deadline, 'In Progress', p.color, p.icon, p.code, owner).lastInsertRowid;
    for (const m of members) {
      db.prepare('INSERT INTO project_members (project_id, user_id, role) VALUES (?,?,?)').run(id, m, m === owner ? 'Owner' : 'Member');
    }
    return id;
  };
  const all = Object.values(U);
  const P1 = project({ name: 'GroupSync', subtitle: 'Web Development System', description: 'A platform to help groups monitor tasks, deadlines, and progress in one place.', deadline: 'Dec 1, 2026', color: '#2563EB', icon: 'code-2', code: 'GS-3103' }, U.Admin, all);
  project({ name: 'StudySync', subtitle: 'Academic Study Planner', description: 'Collaborative study schedule and reviewer tracker for finals week.', deadline: 'Dec 15, 2026', color: '#8B5CF6', icon: 'bar-chart-2', code: 'SS-2026' }, U.Admin, all);
  project({ name: 'Food Roulette', subtitle: 'Food Decision App', description: 'Interactive group meal picker for indecisive student teams.', deadline: 'Dec 20, 2026', color: '#10B981', icon: 'shopping-cart', code: 'FR-8841' }, U.John, all);
  project({ name: 'TeamConnect', subtitle: 'Group Collaboration Tool', description: 'Real-time student check-ins and sprint planning companion.', deadline: 'Dec 30, 2026', color: '#F59E0B', icon: 'users', code: 'TC-4490' }, U.Maria, all);

  const tasks = [
    ['Design the dashboard UI', 'Admin', 'High', 'Nov 20', 'In Progress'],
    ['Set up database', 'John', 'Medium', 'Nov 22', 'Completed'],
    ['Write documentation', 'Maria', 'Low', 'Nov 25', 'Pending'],
    ['Test features', 'Ralph', 'Medium', 'Nov 24', 'Done'],
    ['Prepare presentation', 'Admin', 'High', 'Dec 1', 'Pending'],
    ['Project proposal', 'John', 'High', 'Nov 12', 'Completed'],
    ['Research features', 'Maria', 'Medium', 'Nov 14', 'Completed'],
  ];
 
  [...tasks].reverse().forEach(([title, who, priority, due, rawStatus]) => {
    const status = normalizeStatus(rawStatus);
    db.prepare(`INSERT INTO tasks (project_id, title, assignee_id, priority, due_date, status, board_column, created_by, completed_at)
      VALUES (?,?,?,?,?,?,?,?, CASE WHEN ? = 'Completed' THEN datetime('now') END)`)
      .run(P1, title, U[who], priority, due, status, STATUS_TO_COLUMN[status], U.Admin, status);
  });

  [
    ['Project Proposal', 'PDF', 'Documents', '245 KB'],
    ['UI Mockup', 'PNG', 'Files', '1.2 MB'],
    ['Project Plan', 'XLSX', 'Documents', '128 KB'],
    ['Figma Design', 'LINK', 'Links', 'https://figma.com'],
  ].forEach(([title, type, category, url]) =>
    db.prepare('INSERT INTO resources (project_id, title, type, category, url, uploaded_by) VALUES (?,?,?,?,?,?)')
      .run(P1, title, type, category, url, U.Admin));

  for (const text of ['Finalize UI Design is marked Due Soon (Nov 20)', 'John D. completed "Set up database"', 'Finish API Integration due in 5 days']) {
    db.prepare('INSERT INTO notifications (user_id, project_id, text) VALUES (?,?,?)').run(U.Admin, P1, text);
  }
})();

console.log('Seeded demo data. Log in as admin@groupsync.com (name: Admin) or join with group code GS-3103.');
