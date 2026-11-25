const express = require('express');
const { z } = require('zod');
const { db } = require('../db');
const { requireAuth, validate, opt } = require('../middleware');
const { projectOut, taskOut, TASK_SELECT, listMembers, userOut, normalizeStatus } = require('../util');

const router = express.Router();
router.use(requireAuth);

// GET /api/dashboard?projectId=&status=
// One call for the dashboard page: greeting user, featured project, task preview (5), team members, totals.
router.get('/', validate(z.object({ projectId: opt(z.coerce.number().int()), status: opt(z.string()) }), 'query'), (req, res) => {
  const projects = db.prepare(`
    SELECT p.*, pm.role AS my_role, cu.name AS created_by_name
    FROM projects p JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
    LEFT JOIN users cu ON cu.id = p.created_by ORDER BY p.created_at, p.id`).all(req.user.id);

  const featured = projects.find((p) => p.id === req.query.projectId) || projects[0] || null;
  let tasks = [];
  if (projects.length) {
    const ids = projects.map((p) => p.id);
    const where = [`t.project_id IN (${ids.map(() => '?').join(',')})`];
    const params = [...ids];
    if (req.query.status && req.query.status !== 'All') { where.push('t.status = ?'); params.push(normalizeStatus(req.query.status)); }
    tasks = db.prepare(`${TASK_SELECT} WHERE ${where.join(' AND ')} ORDER BY t.created_at DESC, t.id DESC LIMIT 5`).all(...params).map(taskOut);
  }
  const totals = db.prepare(`
    SELECT COUNT(*) AS total, COALESCE(SUM(status = 'Completed'), 0) AS completed,
           COALESCE(SUM(assignee_id = ?), 0) AS mine
    FROM tasks WHERE project_id IN (SELECT project_id FROM project_members WHERE user_id = ?)`).get(req.user.id, req.user.id);

  res.json({
    user: userOut(req.user),
    projectsCount: projects.length,
    featuredProject: featured ? projectOut(featured, { role: featured.my_role }) : null,
    tasks,
    members: featured ? listMembers(featured.id) : [],
    totals: { tasks: totals.total, completed: totals.completed, assignedToMe: totals.mine },
  });
});

module.exports = router;
