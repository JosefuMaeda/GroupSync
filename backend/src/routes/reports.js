const express = require('express');
const { z } = require('zod');
const { db } = require('../db');
const { requireAuth, validate, opt } = require('../middleware');
const { TASK_SELECT, projectProgress, withShare, initials, parseDbDate } = require('../util');

const router = express.Router();
router.use(requireAuth);

const WINDOWS = { week: 7, month: 30, all: null };
const querySchema = z.object({
  projectId: opt(z.coerce.number().int()),
  timeframe: opt(z.enum(['week', 'month', 'all'])),
});

// GET /api/reports?projectId=&timeframe=week|month|all   (default: month)
// A task is "in the timeframe" if it was created or completed inside the window.
router.get('/', validate(querySchema, 'query'), (req, res) => {
  const timeframe = req.query.timeframe || 'month';
  const days = WINDOWS[timeframe];
  const since = days ? Date.now() - days * 86_400_000 : null;

  const projects = db.prepare(`SELECT p.id, p.name FROM projects p
    JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
    ${req.query.projectId !== undefined ? 'WHERE p.id = ?' : ''} ORDER BY p.id`)
    .all(...[req.user.id, ...(req.query.projectId !== undefined ? [req.query.projectId] : [])]);
  if (req.query.projectId !== undefined && !projects.length) return res.status(404).json({ error: 'Project not found' });

  let tasks = [];
  if (projects.length) {
    tasks = db.prepare(`${TASK_SELECT} WHERE t.project_id IN (${projects.map(() => '?').join(',')})`)
      .all(...projects.map((p) => p.id));
    if (since) {
      tasks = tasks.filter((t) => parseDbDate(t.created_at) >= since || (t.completed_at && parseDbDate(t.completed_at) >= since));
    }
  }

  const completed = tasks.filter((t) => t.status === 'Completed').length;
  const count = (key, val) => tasks.filter((t) => t[key] === val).length;

  const byMember = new Map();
  for (const t of tasks) {
    if (!t.assignee_id) continue;
    const m = byMember.get(t.assignee_id) || { id: t.assignee_id, name: t.assignee_name, initials: initials(t.assignee_name), assigned: 0, completed: 0 };
    m.assigned++;
    if (t.status === 'Completed') m.completed++;
    byMember.set(t.assignee_id, m);
  }

  res.json({
    timeframe,
    progress: tasks.length ? Math.round((completed / tasks.length) * 100) : 0, // done / all
    total: tasks.length,
    completed,
    pending: tasks.length - completed,
    byStatus: { Pending: count('status', 'Pending'), 'In Progress': count('status', 'In Progress'), Completed: completed },
    byPriority: { High: count('priority', 'High'), Medium: count('priority', 'Medium'), Low: count('priority', 'Low') },
    memberContribution: withShare([...byMember.values()]).sort((a, b) => b.completed - a.completed),
    projects: projects.map((p) => ({ id: p.id, name: p.name, progress: projectProgress(p.id) })),
  });
});

module.exports = router;
