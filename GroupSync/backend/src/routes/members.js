const express = require('express');
const { z } = require('zod');
const { db } = require('../db');
const { validate, loadProject, requireOwner, opt } = require('../middleware');
const { pickColor, listMembers, notify } = require('../util');

// mounted at /api/projects/:projectId/members
const router = express.Router({ mergeParams: true });
router.use(loadProject());

const ownerCount = (projectId) =>
  db.prepare("SELECT COUNT(*) AS n FROM project_members WHERE project_id = ? AND role = 'Owner'").get(projectId).n;

// GET /api/projects/:projectId/members
router.get('/', (req, res) => res.json(listMembers(req.project.id)));

const inviteSchema = z.object({
  name: z.string().trim().min(1).max(60),
  role: opt(z.enum(['Owner', 'Member'])),
  email: opt(z.email().max(120)),
});

// POST /api/projects/:projectId/members  (owner)  { name, role?, email? }
// With an email, an existing account is added; otherwise a placeholder member is created
// (matching the current "Invite" form which only asks for a name).
router.post('/', requireOwner, validate(inviteSchema), (req, res) => {
  const { name, role = 'Member', email } = req.body;
  const pid = req.project.id;

  let user = email ? db.prepare('SELECT * FROM users WHERE email = ?').get(email) : null;
  if (!user) {
    const dup = db.prepare(`SELECT 1 FROM project_members pm JOIN users u ON u.id = pm.user_id
                            WHERE pm.project_id = ? AND lower(u.name) = lower(?)`).get(pid, name);
    if (dup) return res.status(409).json({ error: `A member named "${name}" is already in this project` });
    const info = db.prepare('INSERT INTO users (name, email, color) VALUES (?,?,?)')
      .run(name, email || null, pickColor(name + Date.now()));
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  }
  const added = db.prepare('INSERT OR IGNORE INTO project_members (project_id, user_id, role) VALUES (?,?,?)')
    .run(pid, user.id, role).changes;
  if (!added) return res.status(409).json({ error: `${user.name} is already in this project` });

  notify(user.id, `You were added to "${req.project.name}"`, pid, 'projectUpdates');
  res.status(201).json(listMembers(pid).find((m) => m.id === user.id));
});

// PATCH /api/projects/:projectId/members/:userId  (owner)  { role }
router.patch('/:userId', requireOwner, validate(z.object({ role: z.enum(['Owner', 'Member']) })), (req, res) => {
  const uid = Number(req.params.userId);
  const target = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(req.project.id, uid);
  if (!target) return res.status(404).json({ error: 'Member not found' });
  if (target.role === 'Owner' && req.body.role === 'Member' && ownerCount(req.project.id) <= 1) {
    return res.status(400).json({ error: 'A project needs at least one owner' });
  }
  db.prepare('UPDATE project_members SET role = ? WHERE project_id = ? AND user_id = ?').run(req.body.role, req.project.id, uid);
  res.json(listMembers(req.project.id).find((m) => m.id === uid));
});

// DELETE /api/projects/:projectId/members/:userId  (owner removes anyone; members may remove themselves)
router.delete('/:userId', (req, res) => {
  const uid = Number(req.params.userId);
  const pid = req.project.id;
  if (req.myRole !== 'Owner' && uid !== req.user.id) {
    return res.status(403).json({ error: 'Only project owners can remove other members' });
  }
  const target = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(pid, uid);
  if (!target) return res.status(404).json({ error: 'Member not found' });
  if (target.role === 'Owner' && ownerCount(pid) <= 1) {
    return res.status(400).json({ error: 'The last owner cannot be removed. Transfer ownership or delete the project.' });
  }
  db.transaction(() => {
    db.prepare('UPDATE tasks SET assignee_id = NULL WHERE project_id = ? AND assignee_id = ?').run(pid, uid);
    db.prepare('DELETE FROM project_members WHERE project_id = ? AND user_id = ?').run(pid, uid);
  })();
  res.status(204).end();
});

module.exports = router;
