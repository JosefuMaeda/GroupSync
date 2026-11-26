const express = require('express');
const { z } = require('zod');
const { db } = require('../db');
const { requireAuth, validate, loadProject, requireOwner, opt } = require('../middleware');
const {
  projectOut, taskOut, TASK_SELECT, listMembers, generateGroupCode, projectProgress,
} = require('../util');

const router = express.Router();
router.use(requireAuth);

const STATUSES = ['Planning', 'In Progress', 'On Hold', 'Completed'];
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex color like #2563EB');

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  subtitle: opt(z.string().trim().max(120)),
  description: opt(z.string().trim().max(1000)),
  deadline: opt(z.string().trim().max(40)),
  status: opt(z.enum(STATUSES)),
  color: opt(hex),
  icon: opt(z.string().trim().regex(/^[a-z0-9-]{1,40}$/)),
});
const updateSchema = createSchema.partial();

const MY_PROJECTS = `
  SELECT p.*, pm.role AS my_role, cu.name AS created_by_name
  FROM projects p
  JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
  LEFT JOIN users cu ON cu.id = p.created_by`;

// GET /api/projects?q=   -> projects the current user belongs to
router.get('/', (req, res) => {
  const q = String(req.query.q || '').toLowerCase();
  const rows = db.prepare(`${MY_PROJECTS} ORDER BY p.created_at, p.id`).all(req.user.id)
    .filter((p) => !q || p.name.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q));
  res.json(rows.map((p) => projectOut(p, { role: p.my_role })));
});

// POST /api/projects  -> creator becomes Owner, gets a unique group code
router.post('/', validate(createSchema), (req, res) => {
  const b = req.body;
  const create = db.transaction(() => {
    const info = db.prepare(`
      INSERT INTO projects (name, subtitle, description, deadline, status, color, icon, group_code, created_by)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(
      b.name, b.subtitle ?? '', b.description ?? 'Collaborative student project workspace.',
      b.deadline ?? '', b.status ?? 'In Progress', b.color ?? '#2563EB', b.icon ?? 'folder',
      generateGroupCode(b.name), req.user.id);
    db.prepare("INSERT INTO project_members (project_id, user_id, role) VALUES (?,?, 'Owner')")
      .run(info.lastInsertRowid, req.user.id);
    return info.lastInsertRowid;
  });
  const id = create();
  const row = db.prepare(`${MY_PROJECTS} WHERE p.id = ?`).get(req.user.id, id);
  res.status(201).json(projectOut(row, { role: 'Owner' }));
});

// GET /api/projects/:projectId  -> project + members + tasks + kanban board (project-details page)
router.get('/:projectId', loadProject(), (req, res) => {
  const tasks = db.prepare(`${TASK_SELECT} WHERE t.project_id = ? ORDER BY t.id`).all(req.project.id).map(taskOut);
  const board = {
    'To Do': tasks.filter((t) => t.boardColumn === 'To Do'),
    Doing: tasks.filter((t) => t.boardColumn === 'Doing'),
    Done: tasks.filter((t) => t.boardColumn === 'Done'),
  };
  res.json({
    project: projectOut(req.project, { role: req.myRole }),
    members: listMembers(req.project.id),
    tasks,
    board,
    counts: { 'To Do': board['To Do'].length, Doing: board.Doing.length, Done: board.Done.length },
  });
});

// GET /api/projects/:projectId/progress
router.get('/:projectId/progress', loadProject(), (req, res) => {
  const r = db.prepare("SELECT COUNT(*) AS total, SUM(status = 'Completed') AS done FROM tasks WHERE project_id = ?").get(req.project.id);
  res.json({ progress: projectProgress(req.project.id), total: r.total, done: r.done || 0 });
});

// PATCH /api/projects/:projectId  (owner)
router.patch('/:projectId', loadProject(), requireOwner, validate(updateSchema), (req, res) => {
  const b = req.body;
  const cols = ['name', 'subtitle', 'description', 'deadline', 'status', 'color', 'icon'].filter((c) => b[c] !== undefined);
  if (cols.length) {
    db.prepare(`UPDATE projects SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`)
      .run(...cols.map((c) => b[c]), req.project.id);
  }
  const row = db.prepare(`${MY_PROJECTS} WHERE p.id = ?`).get(req.user.id, req.project.id);
  res.json(projectOut(row, { role: req.myRole }));
});

// POST /api/projects/:projectId/regenerate-code  (owner) -> invalidates the old group code
router.post('/:projectId/regenerate-code', loadProject(), requireOwner, (req, res) => {
  const code = generateGroupCode(req.project.name);
  db.prepare('UPDATE projects SET group_code = ? WHERE id = ?').run(code, req.project.id);
  res.json({ groupCode: code });
});

// DELETE /api/projects/:projectId  (owner) -> cascades to tasks, resources, memberships
router.delete('/:projectId', loadProject(), requireOwner, (req, res) => {
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.project.id);
  res.status(204).end();
});

router.use('/:projectId/members', require('./members'));

module.exports = router;
