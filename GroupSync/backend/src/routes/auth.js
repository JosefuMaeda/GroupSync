const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { db } = require('../db');
const { signToken, requireAuth, optionalAuth, validate, rateLimit, opt } = require('../middleware');
const { pickColor, userOut, projectOut, notify, readSettings } = require('../util');

const router = express.Router();
router.use(rateLimit({ max: 30 }));

const passwordRequired = () => process.env.REQUIRE_PASSWORD === 'true';

const loginSchema = z.object({
  name: z.string().trim().min(1).max(60),
  email: z.email().max(120),
  password: opt(z.string().min(6).max(100)),
});

// POST /api/auth/login  { name, email, password? }
// Matches the current login form (name + email). Creates the account on first use.
router.post('/login', validate(loginSchema), (req, res) => {
  const { name, email, password } = req.body;
  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

  if (user) {
    if (user.password_hash) {
      if (!password || !bcrypt.compareSync(password, user.password_hash)) {
        return res.status(401).json({ error: 'Incorrect password' });
      }
    } else if (passwordRequired()) {
      return res.status(401).json({ error: 'This account has no password; ask an admin to reset it' });
    }
  } else {
    if (passwordRequired() && !password) return res.status(400).json({ error: 'Password is required' });
    const info = db.prepare('INSERT INTO users (name, email, password_hash, color) VALUES (?,?,?,?)')
      .run(name, email, password ? bcrypt.hashSync(password, 10) : null, pickColor(email));
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  }
  res.json({ token: signToken(user), user: userOut(user) });
});

const joinSchema = z.object({
  groupCode: z.string().trim().min(1).max(20),
  name: opt(z.string().trim().min(1).max(60)),
  email: opt(z.email().max(120)),
});

// POST /api/auth/join  { groupCode, name } -> joins a project by its group code.
// Works signed-in (adds you to the project) or signed-out (creates a guest account from `name`).
router.post('/join', optionalAuth, validate(joinSchema), (req, res) => {
  const { groupCode, name, email } = req.body;
  const project = db.prepare('SELECT * FROM projects WHERE group_code = ?').get(groupCode);
  if (!project) return res.status(404).json({ error: 'Invalid group code' });

  let user = req.user;
  if (!user) {
    if (!name) return res.status(400).json({ error: 'Name is required' });
    if (email) user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (user && user.password_hash) {
      return res.status(401).json({ error: 'That email has a password. Please log in first.' });
    }
    if (!user) {
      const info = db.prepare('INSERT INTO users (name, email, color) VALUES (?,?,?)')
        .run(name, email || null, pickColor(name + Date.now()));
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    }
  }

  const added = db.prepare("INSERT OR IGNORE INTO project_members (project_id, user_id, role) VALUES (?,?,'Member')")
    .run(project.id, user.id).changes;
  if (added) {
    const owners = db.prepare("SELECT user_id FROM project_members WHERE project_id = ? AND role = 'Owner'").all(project.id);
    for (const o of owners) notify(o.user_id, `${user.name} joined "${project.name}"`, project.id, 'projectUpdates');
  }
  const created = db.prepare('SELECT u.name FROM users u WHERE u.id = ?').get(project.created_by);
  res.status(added ? 201 : 200).json({
    token: signToken(user),
    user: userOut(user),
    project: projectOut({ ...project, created_by_name: created?.name }, { role: 'Member' }),
  });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: userOut(req.user), settings: readSettings(req.user.settings) });
});

const meSchema = z.object({
  name: opt(z.string().trim().min(1).max(60)),
  email: opt(z.email().max(120)),
});

// PATCH /api/auth/me  { name?, email? }   (settings page "Save Profile")
router.patch('/me', requireAuth, validate(meSchema), (req, res) => {
  const { name, email } = req.body;
  if (email) {
    const taken = db.prepare('SELECT id FROM users WHERE email = ? AND id <> ?').get(email, req.user.id);
    if (taken) return res.status(409).json({ error: 'That email is already in use' });
  }
  db.prepare('UPDATE users SET name = COALESCE(?, name), email = COALESCE(?, email) WHERE id = ?')
    .run(name ?? null, email ?? null, req.user.id);
  res.json({ user: userOut(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
});

// POST /api/auth/password  { password, currentPassword? }
router.post('/password', requireAuth, validate(z.object({
  password: z.string().min(6).max(100),
  currentPassword: opt(z.string()),
})), (req, res) => {
  const { password, currentPassword } = req.body;
  if (req.user.password_hash && !bcrypt.compareSync(currentPassword || '', req.user.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(password, 10), req.user.id);
  res.json({ ok: true });
});

module.exports = router;
