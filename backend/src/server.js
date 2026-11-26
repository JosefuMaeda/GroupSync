require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const fs = require('fs');
const path = require('path');

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}
require('./db'); 

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === 'true');


app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://unpkg.com'],
      scriptSrcAttr: ["'unsafe-inline'"], // pages use onclick="..." attributes
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
    },
  },
}));

const origins = (process.env.CORS_ORIGIN || '*').split(',').map((s) => s.trim());
app.use(cors({ origin: origins.includes('*') ? true : origins }));
app.use(express.json({ limit: '100kb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));


app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/resources', require('./routes/resources'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));


const frontendDir = path.resolve(process.env.FRONTEND_DIR || '..');
if (fs.existsSync(path.join(frontendDir, 'index.html'))) {
  const pages = new Set(fs.readdirSync(frontendDir).filter((f) => f.endsWith('.html')));
  app.use('/css', express.static(path.join(frontendDir, 'css')));
  app.use('/js', express.static(path.join(frontendDir, 'js')));
  app.get('/', (_req, res) => res.sendFile(path.join(frontendDir, 'index.html')));
  app.get('/:page', (req, res, next) => {
  const file = req.params.page.endsWith('.html') ? req.params.page : `${req.params.page}.html`;
  return pages.has(file) ? res.sendFile(path.join(frontendDir, file)) : next();
});
}


app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  if (/constraint/i.test(String(err.message)) && /sqlite/i.test(String(err.code))) {
    return res.status(409).json({ error: 'That conflicts with existing data' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log(`GroupSync API  → http://localhost:${port}/api/health`);
    if (fs.existsSync(path.join(frontendDir, 'index.html'))) console.log(`GroupSync app  → http://localhost:${port}/`);
  });
}

module.exports = app;
