const jwt = require('jsonwebtoken');
const { z } = require('zod');
const { db } = require('./db');

const secret = () => process.env.JWT_SECRET || 'dev-only-secret-change-me';

const signToken = (user) => jwt.sign({ sub: user.id }, secret(), { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

function userFromRequest(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const { sub } = jwt.verify(header.slice(7), secret());
    return db.prepare('SELECT * FROM users WHERE id = ?').get(sub) || null;
  } catch {
    return null;
  }
}

function requireAuth(req, res, next) {
  const user = userFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  req.user = user;
  next();
}

function optionalAuth(req, _res, next) {
  req.user = userFromRequest(req);
  next();
}


const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    return res.status(400).json({
      error: 'Validation failed',
      details: result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
  }
  if (source === 'query') Object.defineProperty(req, 'query', { value: result.data, writable: true });
  else req[source] = result.data;
  next();
};


function loadProject(param = 'projectId') {
  return (req, res, next) => {
    const id = Number(req.params[param]);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid project id' });
    const row = db.prepare(`
      SELECT p.*, pm.role AS my_role, cu.name AS created_by_name
      FROM projects p
      JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
      LEFT JOIN users cu ON cu.id = p.created_by
      WHERE p.id = ?`).get(req.user.id, id);
    if (!row) return res.status(404).json({ error: 'Project not found' });
    req.project = row;
    req.myRole = row.my_role;
    next();
  };
}

const requireOwner = (req, res, next) =>
  req.myRole === 'Owner' ? next() : res.status(403).json({ error: 'Only project owners can do this' });


function rateLimit({ windowMs = 60_000, max = 20 } = {}) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    const rec = hits.get(key) && hits.get(key).reset > now ? hits.get(key) : { count: 0, reset: now + windowMs };
    rec.count++;
    hits.set(key, rec);
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
    if (rec.count > max) return res.status(429).json({ error: 'Too many requests, please try again shortly' });
    next();
  };
}


const opt = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

module.exports = { signToken, requireAuth, optionalAuth, validate, loadProject, requireOwner, rateLimit, opt };
