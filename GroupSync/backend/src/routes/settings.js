const express = require('express');
const { z } = require('zod');
const { db } = require('../db');
const { requireAuth, validate } = require('../middleware');
const { DEFAULT_SETTINGS, readSettings } = require('../util');

const router = express.Router();
router.use(requireAuth);

// GET /api/settings -> { darkMode, deadlineReminders, taskAssignments, projectUpdates, accountVisibility, projectVisibility }
router.get('/', (req, res) => res.json(readSettings(req.user.settings)));

const shape = Object.fromEntries(Object.keys(DEFAULT_SETTINGS).map((k) => [k, z.boolean().optional()]));

// PATCH /api/settings  { darkMode?: boolean, ... }  (unknown keys are rejected)
router.patch('/', validate(z.object(shape).strict()), (req, res) => {
  const next = { ...readSettings(req.user.settings), ...req.body };
  db.prepare('UPDATE users SET settings = ? WHERE id = ?').run(JSON.stringify(next), req.user.id);
  res.json(next);
});

module.exports = router;
