// server.js - Kartz backend entry point
// Loads env (dev only), validates required vars, connects Mongo, mounts routes, serves uploads.
// Run with: node server.js (or npm start). In production set env vars in Render dashboard.

const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

// Load .env only in development - production uses Render's env dashboard
if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config();
}

const connectDB = require('./config/db');
const authRoutes = require('./routes/auth');
const artworkRoutes = require('./routes/artworks');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');
const webhookRoutes = require('./routes/webhooks');
const uploadRoutes = require('./routes/upload');
const notificationRoutes = require('./routes/notifications');

// --- env validation ---
const required = ['JWT_SECRET', 'MONGO_URI'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`FATAL: missing required env vars: ${missing.join(', ')}`);
  process.exit(1);
}
if ((process.env.JWT_SECRET || '').length < 32) {
  console.error('FATAL: JWT_SECRET must be at least 32 characters.');
  process.exit(1);
}

const app = express();

// Trust Render's proxy so express-rate-limit + req.ip work correctly
app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// --- CORS ---
// Comma-separated CORS_ORIGINS env var, with localhost defaults for dev.
const allowedOrigins = (process.env.CORS_ORIGINS ||
  'http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:5185')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true); // curl, server-to-server, webhooks
      if (allowedOrigins.includes(origin)) return cb(null, true);
      return cb(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
  })
);

// --- Rate limiting ---
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'too many auth attempts, slow down' },
});
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

// --- Webhooks FIRST so they can verify raw signature ---
app.use('/api/webhooks', webhookRoutes);

// --- Body parsers ---
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// --- Static uploads (artwork images uploaded by artists) ---
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), { maxAge: '7d' }));

// --- Health check (Render pings this) ---
app.get('/api/health', (_req, res) =>
  res.json({
    ok: true,
    service: 'kartz-backend',
    time: new Date().toISOString(),
    env: process.env.NODE_ENV || 'development',
    payment_mode: process.env.PAYMENT_MODE || 'mock',
  })
);

// --- API routes (with rate limits) ---
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api', generalLimiter);
app.use('/api/artworks', artworkRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/notifications', notificationRoutes);

// --- 404 ---
app.use('/api', (_req, res) => res.status(404).json({ error: 'not found' }));

// --- Error handler ---
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error('[server error]', err.message);
  res.status(status).json({ error: err.publicMessage || err.message || 'server error' });
});

// --- Boot ---
const PORT = process.env.PORT || 8080;

(async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`[kartz] listening on port ${PORT} (env=${process.env.NODE_ENV || 'development'})`);
    });
  } catch (err) {
    console.error('[kartz] failed to start:', err.message);
    process.exit(1);
  }
})();