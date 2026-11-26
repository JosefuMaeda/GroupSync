const express = require('express');
const { z } = require('zod');
const { db } = require('../db');
const { requireAuth, validate, opt } = require('../middleware');
const { resourceOut } = require('../util');

const router = express.Router();
router.use(requireAuth);

const SELECT = `
  SELECT r.*, u.name AS uploaded_by_name
  FROM resources r
  JOIN project_members pm ON pm.project_id = r.project_id AND pm.user_id = ?
  LEFT JOIN users u ON u.id = r.uploaded_by`;

const listQuery = z.object({
  projectId: opt(z.coerce.number().int()),
  category: opt(z.string()),
  q: opt(z.string()),
});

// GET /api/resources?projectId=&category=Documents|Files|Links&q=
router.get('/', validate(listQuery, 'query'), (req, res) => {
  const { projectId, category, q } = req.query;
  const where = [];
  const params = [req.user.id];
  if (projectId !== undefined) { where.push('r.project_id = ?'); params.push(projectId); }
  if (category && category !== 'All') { where.push('r.category = ?'); params.push(category); }
  if (q) {
    where.push("(r.title LIKE ? ESCAPE '\\' OR r.type LIKE ? ESCAPE '\\')");
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    params.push(like, like);
  }
  const rows = db.prepare(`${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY r.id`).all(...params);
  res.json(rows.map(resourceOut));
});

const createSchema = z.object({
  title: z.string().trim().min(1).max(120),
  type: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,8}$/, 'e.g. PDF, PNG, XLSX, LINK'),
  category: opt(z.enum(['Documents', 'Files', 'Links'])),
  url: z.string().trim().min(1).max(500),
  projectId: opt(z.coerce.number().int()),
});

// POST /api/resources   (resources page "Upload")
// `url` is a link for LINK resources, otherwise a note such as "340 KB" (actual file upload is not implemented).
router.post('/', validate(createSchema), (req, res) => {
  const b = req.body;
  if (b.type === 'LINK' && !/^https?:\/\/\S+$/i.test(b.url)) {
    return res.status(400).json({ error: 'Validation failed', details: [{ field: 'url', message: 'LINK resources need an http(s) URL' }] });
  }
  let projectId = b.projectId;
  if (projectId === undefined) {
    projectId = db.prepare('SELECT project_id FROM project_members WHERE user_id = ? ORDER BY joined_at, project_id').get(req.user.id)?.project_id;
    if (projectId === undefined) return res.status(400).json({ error: 'Join or create a project first' });
  } else if (!db.prepare('SELECT 1 FROM project_members WHERE user_id = ? AND project_id = ?').get(req.user.id, projectId)) {
    return res.status(404).json({ error: 'Project not found' });
  }
  const category = b.category ?? (b.type === 'LINK' ? 'Links' : ['PDF', 'DOC', 'DOCX', 'XLSX'].includes(b.type) ? 'Documents' : 'Files');
  const info = db.prepare('INSERT INTO resources (project_id, title, type, category, url, uploaded_by) VALUES (?,?,?,?,?,?)')
    .run(projectId, b.title, b.type, category, b.url, req.user.id);
  const row = db.prepare(`${SELECT} WHERE r.id = ?`).get(req.user.id, info.lastInsertRowid);
  res.status(201).json(resourceOut(row));
});

// DELETE /api/resources/:id   (uploader or project owner)
router.delete('/:id', (req, res) => {
  const row = db.prepare(`SELECT r.*, pm.role FROM resources r
                          JOIN project_members pm ON pm.project_id = r.project_id AND pm.user_id = ?
                          WHERE r.id = ?`).get(req.user.id, Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Resource not found' });
  if (row.role !== 'Owner' && row.uploaded_by !== req.user.id) {
    return res.status(403).json({ error: 'Only the uploader or a project owner can delete this resource' });
  }
  db.prepare('DELETE FROM resources WHERE id = ?').run(row.id);
  res.status(204).end();
});

module.exports = router;
