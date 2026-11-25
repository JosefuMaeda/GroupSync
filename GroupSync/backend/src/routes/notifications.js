const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../middleware');
const { timeAgo } = require('../util');

const router = express.Router();
router.use(requireAuth);

// GET /api/notifications  -> newest first, with the same { id, text, time } shape the bell dropdown uses
router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30').all(req.user.id);
  res.json({
    unread: db.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0').get(req.user.id).n,
    items: rows.map((n) => ({ id: n.id, text: n.text, time: timeAgo(n.created_at), createdAt: n.created_at, read: !!n.is_read })),
  });
});

router.post('/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

router.patch('/:id/read', (req, res) => {
  const r = db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user.id);
  if (!r.changes) return res.status(404).json({ error: 'Notification not found' });
  res.json({ ok: true });
});

router.delete('/', (req, res) => {
  db.prepare('DELETE FROM notifications WHERE user_id = ?').run(req.user.id);
  res.status(204).end();
});

module.exports = router;
