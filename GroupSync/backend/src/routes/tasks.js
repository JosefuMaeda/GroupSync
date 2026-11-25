const express = require('express');
const { z } = require('zod');
const { db } = require('../db');
const { requireAuth, validate, opt } = require('../middleware');
const {
  STATUS_TO_COLUMN, COLUMN_TO_STATUS, normalizeStatus,
  taskOut, TASK_SELECT, getTask, notify, notifyProject,
} = require('../util');

const router = express.Router();
router.use(requireAuth);

const PRIORITIES = ['Low', 'Medium', 'High'];
// "Done" is accepted as an alias for "Completed" (the UI uses both words)
const statusEnum = z.enum(['Pending', 'In Progress', 'Completed', 'Done']).transform(normalizeStatus);
const columnEnum = z.enum(['To Do', 'Doing', 'Done']);

const myProjectIds = (userId) =>
  db.prepare('SELECT project_id FROM project_members WHERE user_id = ?').all(userId).map((r) => r.project_id);

function membershipOf(userId, projectId) {
  return db.prepare('SELECT role FROM project_members WHERE user_id = ? AND project_id = ?').get(userId, projectId);
}

// Loads :id and makes sure the user is a member of its project.
function loadTask(req, res, next) {
  const task = getTask(Number(req.params.id));
  const m = task && membershipOf(req.user.id, task.project_id);
  if (!m) return res.status(404).json({ error: 'Task not found' });
  req.task = task;
  req.myRole = m.role;
  next();
}

// Resolve an assignee by id or by name among the project's members.
// Returns { provided, id } or { error }.
function resolveAssignee(projectId, { assignee, assigneeId }) {
  if (assigneeId === null || assignee === null || assignee === '') return { provided: true, id: null };
  if (assigneeId === undefined && assignee === undefined) return { provided: false };
  const row = assigneeId !== undefined
    ? db.prepare('SELECT u.id FROM project_members pm JOIN users u ON u.id = pm.user_id WHERE pm.project_id = ? AND u.id = ?').get(projectId, assigneeId)
    : db.prepare('SELECT u.id FROM project_members pm JOIN users u ON u.id = pm.user_id WHERE pm.project_id = ? AND lower(u.name) = lower(?)').get(projectId, assignee);
  if (!row) return { error: 'Assignee must be a member of this project' };
  return { provided: true, id: row.id };
}

const listQuery = z.object({
  projectId: opt(z.coerce.number().int()),
  project: opt(z.string()),
  status: opt(z.string()),
  priority: opt(z.string()),
  assigneeId: opt(z.coerce.number().int()),
  assignee: opt(z.string()),
  q: opt(z.string()),
  limit: opt(z.coerce.number().int().min(1).max(500)),
});

// GET /api/tasks?projectId=&project=&status=&priority=&assignee=&q=&limit=
// Everything is scoped to projects the user belongs to. "All" is treated as "no filter".
router.get('/', validate(listQuery, 'query'), (req, res) => {
  const f = req.query;
  const ids = myProjectIds(req.user.id);
  if (!ids.length) return res.json([]);

  const where = [`t.project_id IN (${ids.map(() => '?').join(',')})`];
  const params = [...ids];
  const all = (v) => v === undefined || v === 'All';

  if (f.projectId !== undefined) { where.push('t.project_id = ?'); params.push(f.projectId); }
  if (!all(f.project)) { where.push('lower(p.name) = lower(?)'); params.push(f.project); }
  if (!all(f.status)) { where.push('t.status = ?'); params.push(normalizeStatus(f.status)); }
  if (!all(f.priority)) { where.push('t.priority = ?'); params.push(f.priority); }
  if (f.assigneeId !== undefined) { where.push('t.assignee_id = ?'); params.push(f.assigneeId); }
  if (!all(f.assignee)) { where.push('lower(u.name) = lower(?)'); params.push(f.assignee); }
  if (f.q) {
    where.push("(t.title LIKE ? ESCAPE '\\' OR u.name LIKE ? ESCAPE '\\')");
    const like = `%${f.q.replace(/[\\%_]/g, '\\$&')}%`;
    params.push(like, like);
  }
  const limit = f.limit ? ` LIMIT ${f.limit}` : '';
  const rows = db.prepare(`${TASK_SELECT} WHERE ${where.join(' AND ')} ORDER BY t.created_at DESC, t.id DESC${limit}`).all(...params);
  res.json(rows.map(taskOut));
});

const createSchema = z.object({
  title: z.string().trim().min(1).max(160),
  projectId: opt(z.coerce.number().int()),
  project: opt(z.string().trim()),
  assignee: opt(z.string().trim()),
  assigneeId: opt(z.coerce.number().int()),
  priority: opt(z.enum(PRIORITIES)),
  dueDate: opt(z.string().trim().max(40)),
  status: opt(statusEnum),
  boardColumn: opt(columnEnum),
});

// POST /api/tasks   (tasks page "Add Task" + project-details "Add card")
router.post('/', validate(createSchema), (req, res) => {
  const b = req.body;
  let projectId = b.projectId;
  if (projectId === undefined && b.project) {
    const p = db.prepare(`SELECT p.id FROM projects p JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
                          WHERE lower(p.name) = lower(?) ORDER BY p.id`).get(req.user.id, b.project);
    projectId = p?.id;
  }
  if (projectId === undefined) return res.status(400).json({ error: 'projectId or project name is required' });
  if (!membershipOf(req.user.id, projectId)) return res.status(404).json({ error: 'Project not found' });

  const a = resolveAssignee(projectId, b);
  if (a.error) return res.status(400).json({ error: a.error });

  const status = b.status ?? (b.boardColumn ? COLUMN_TO_STATUS[b.boardColumn] : 'Pending');
  const info = db.prepare(`
    INSERT INTO tasks (project_id, title, assignee_id, priority, due_date, status, board_column, created_by, completed_at)
    VALUES (?,?,?,?,?,?,?,?, CASE WHEN ? = 'Completed' THEN datetime('now') END)`)
    .run(projectId, b.title, a.id ?? null, b.priority ?? 'Medium', b.dueDate ?? '',
      status, STATUS_TO_COLUMN[status], req.user.id, status);

  const task = getTask(info.lastInsertRowid);
  if (task.assignee_id && task.assignee_id !== req.user.id) {
    notify(task.assignee_id, `${req.user.name} assigned you "${task.title}" (${task.project_name})`, projectId, 'taskAssignments');
  }
  res.status(201).json(taskOut(task));
});

router.get('/:id', loadTask, (req, res) => res.json(taskOut(req.task)));

const updateSchema = z.object({
  title: opt(z.string().trim().min(1).max(160)),
  assignee: z.string().trim().nullable().optional(),
  assigneeId: z.coerce.number().int().nullable().optional(),
  priority: opt(z.enum(PRIORITIES)),
  dueDate: z.string().trim().max(40).optional(),
  status: opt(statusEnum),
  boardColumn: opt(columnEnum),
});

// Shared by PATCH / cycle / move: applies a status (column is derived) and notifies on completion.
function applyStatus(task, status, actor) {
  db.prepare(`UPDATE tasks SET status = ?, board_column = ?,
              completed_at = CASE WHEN ? = 'Completed' THEN COALESCE(completed_at, datetime('now')) ELSE NULL END
              WHERE id = ?`).run(status, STATUS_TO_COLUMN[status], status, task.id);
  if (status === 'Completed' && task.status !== 'Completed') {
    notifyProject(task.project_id, `${actor.name} completed "${task.title}"`, actor.id, 'projectUpdates');
  }
}

// PATCH /api/tasks/:id
router.patch('/:id', loadTask, validate(updateSchema), (req, res) => {
  const b = req.body;
  const t = req.task;
  const a = resolveAssignee(t.project_id, b);
  if (a.error) return res.status(400).json({ error: a.error });

  db.prepare(`UPDATE tasks SET title = COALESCE(?, title), priority = COALESCE(?, priority),
              due_date = COALESCE(?, due_date) WHERE id = ?`).run(b.title ?? null, b.priority ?? null, b.dueDate ?? null, t.id);
  if (a.provided) {
    db.prepare('UPDATE tasks SET assignee_id = ? WHERE id = ?').run(a.id, t.id);
    if (a.id && a.id !== t.assignee_id && a.id !== req.user.id) {
      notify(a.id, `${req.user.name} assigned you "${b.title ?? t.title}" (${t.project_name})`, t.project_id, 'taskAssignments');
    }
  }
  const status = b.status ?? (b.boardColumn ? COLUMN_TO_STATUS[b.boardColumn] : null);
  if (status) applyStatus(t, status, req.user);
  res.json(taskOut(getTask(t.id)));
});

// POST /api/tasks/:id/cycle   Pending -> In Progress -> Completed -> Pending (the badge click on the tasks page)
router.post('/:id/cycle', loadTask, (req, res) => {
  const order = ['Pending', 'In Progress', 'Completed'];
  const next = order[(order.indexOf(req.task.status) + 1) % order.length];
  applyStatus(req.task, next, req.user);
  res.json(taskOut(getTask(req.task.id)));
});

// POST /api/tasks/:id/move  { column }   (kanban "← To Do / Doing →" buttons)
router.post('/:id/move', loadTask, validate(z.object({ column: columnEnum })), (req, res) => {
  applyStatus(req.task, COLUMN_TO_STATUS[req.body.column], req.user);
  res.json(taskOut(getTask(req.task.id)));
});

// DELETE /api/tasks/:id   (project owners, or whoever created the task)
router.delete('/:id', loadTask, (req, res) => {
  if (req.myRole !== 'Owner' && req.task.created_by !== req.user.id) {
    return res.status(403).json({ error: 'Only the task creator or a project owner can delete this task' });
  }
  db.prepare('DELETE FROM tasks WHERE id = ?').run(req.task.id);
  res.status(204).end();
});

module.exports = router;
