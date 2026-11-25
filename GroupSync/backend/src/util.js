const { db } = require('./db');

const COLORS = ['#2563EB', '#0EA5E9', '#6366F1', '#14B8A6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444'];
const pickColor = (seed) =>
  COLORS[Math.abs([...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) % COLORS.length];

const initials = (name) =>
  String(name).trim().split(/\s+/).map((p) => p[0]).join('').toUpperCase().slice(0, 2) || '?';


const parseDbDate = (s) => new Date(String(s).replace(' ', 'T') + 'Z');
const fmtDate = (s) =>
  s ? parseDbDate(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '';

function timeAgo(s) {
  const secs = Math.max(0, Math.floor((Date.now() - parseDbDate(s).getTime()) / 1000));
  if (secs < 60) return 'Just now';
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const days = Math.floor(hrs / 24);
  return days === 1 ? 'Yesterday' : `${days} days ago`;
}


const STATUS_TO_COLUMN = { Pending: 'To Do', 'In Progress': 'Doing', Completed: 'Done' };
const COLUMN_TO_STATUS = { 'To Do': 'Pending', Doing: 'In Progress', Done: 'Completed' };
const normalizeStatus = (s) => (s === 'Done' ? 'Completed' : s); 


function projectProgress(projectId) {
  const r = db.prepare("SELECT COUNT(*) AS total, SUM(status = 'Completed') AS done FROM tasks WHERE project_id = ?").get(projectId);
  return r.total ? Math.round(((r.done || 0) / r.total) * 100) : 0;
}


function withShare(members) {
  const total = members.reduce((s, m) => s + (m.completed || 0), 0);
  return members.map((m) => ({ ...m, share: total ? Math.round(((m.completed || 0) / total) * 100) : 0 }));
}

function generateGroupCode(name) {
  const prefix = (String(name).replace(/[^a-z]/gi, '').slice(0, 2) || 'GS').toUpperCase();
  for (let i = 0; i < 50; i++) {
    const code = `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!db.prepare('SELECT 1 FROM projects WHERE group_code = ?').get(code)) return code;
  }
  throw new Error('Could not generate a unique group code');
}

const DEFAULT_SETTINGS = {
  darkMode: false,
  deadlineReminders: true,
  taskAssignments: true,
  projectUpdates: true,
  accountVisibility: true,
  projectVisibility: true,
};
const readSettings = (raw) => {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(raw || '{}') }; } catch { return { ...DEFAULT_SETTINGS }; }
};

function notify(userId, text, projectId = null, settingKey = null) {
  if (settingKey) {
    const u = db.prepare('SELECT settings FROM users WHERE id = ?').get(userId);
    if (!u || readSettings(u.settings)[settingKey] === false) return;
  }
  db.prepare('INSERT INTO notifications (user_id, project_id, text) VALUES (?,?,?)').run(userId, projectId, text);
}

function notifyProject(projectId, text, exceptUserId, settingKey) {
  const rows = db.prepare('SELECT user_id FROM project_members WHERE project_id = ?').all(projectId);
  for (const r of rows) if (r.user_id !== exceptUserId) notify(r.user_id, text, projectId, settingKey);
}

const userOut = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email || '',
  initials: initials(u.name),
  color: u.color,
});

const projectOut = (p, extra = {}) => ({
  id: p.id,
  name: p.name,
  subtitle: p.subtitle,
  description: p.description,
  deadline: p.deadline,
  status: p.status,
  color: p.color,
  icon: p.icon,
  groupCode: p.group_code,
  createdBy: p.created_by_name || '',
  membersCount: db.prepare('SELECT COUNT(*) AS n FROM project_members WHERE project_id = ?').get(p.id).n,
  progress: projectProgress(p.id),
  ...extra,
});

const taskOut = (t) => ({
  id: t.id,
  title: t.title,
  projectId: t.project_id,
  project: t.project_name,
  assigneeId: t.assignee_id,
  assignee: t.assignee_name || '',
  priority: t.priority,
  dueDate: t.due_date,
  status: t.status,
  boardColumn: t.board_column,
  createdAt: t.created_at,
  completedAt: t.completed_at,
});

const TASK_SELECT = `
  SELECT t.*, p.name AS project_name, u.name AS assignee_name
  FROM tasks t
  JOIN projects p ON p.id = t.project_id
  LEFT JOIN users u ON u.id = t.assignee_id`;

const getTask = (id) => db.prepare(`${TASK_SELECT} WHERE t.id = ?`).get(id);

function listMembers(projectId) {
  const rows = db.prepare(`
    SELECT u.id, u.name, u.email, u.color, pm.role, pm.joined_at,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = pm.project_id AND t.assignee_id = u.id) AS assigned,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = pm.project_id AND t.assignee_id = u.id AND t.status = 'Completed') AS completed
    FROM project_members pm JOIN users u ON u.id = pm.user_id
    WHERE pm.project_id = ?
    ORDER BY (pm.role = 'Owner') DESC, pm.joined_at, u.id`).all(projectId);
  return withShare(rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email || '',
    initials: initials(r.name),
    color: r.color,
    role: r.role,
    assigned: r.assigned,
    completed: r.completed,
    joined: fmtDate(r.joined_at),
    joinedAt: r.joined_at,
  })));
}

const resourceOut = (r) => ({
  id: r.id,
  projectId: r.project_id,
  title: r.title,
  type: r.type,
  category: r.category,
  url: r.url,
  meta: r.type === 'LINK' ? `LINK • ${r.url.replace(/^https?:\/\//, '')}` : `${r.type} • ${r.url}`,
  uploadedBy: r.uploaded_by_name || '',
  createdAt: r.created_at,
});

module.exports = {
  pickColor, initials, fmtDate, timeAgo, parseDbDate,
  STATUS_TO_COLUMN, COLUMN_TO_STATUS, normalizeStatus,
  projectProgress, withShare, generateGroupCode,
  DEFAULT_SETTINGS, readSettings, notify, notifyProject,
  userOut, projectOut, taskOut, TASK_SELECT, getTask, listMembers, resourceOut,
};
