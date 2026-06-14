/**
 * ─────────────────────────────────────────────
 *  GME Backend │ src/server.js
 *  Entry point – Express app + MongoDB connection
 *  Platform: GME – Moroccan Automotive Portal
 * ─────────────────────────────────────────────
 */

// Load environment variables FIRST (before any other imports that might need them)
require('dotenv').config();

const express    = require('express');
const cors       = require('cors');
const morgan     = require('morgan');
const connectDB  = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const listRoutes = require('./routes/listRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// ── Connect to MongoDB ────────────────────────────────────────────────────
connectDB();

// ── Express app ───────────────────────────────────────────────────────────
const app = express();

// ── CORS ──────────────────────────────────────────────────────────────────
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (Postman, curl, server-to-server)
      if (!origin || origin === "null") return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error(`CORS policy: origin ${origin} not allowed.`));
    },
    methods:     ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);

// ── Body parsers ──────────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));           // For base64 images if needed
app.use(express.urlencoded({ extended: true }));

// ── HTTP request logger (dev only) ───────────────────────────────────────
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// ── Health check ──────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'GME Automotive API',
    status:  'running',
    env:     process.env.NODE_ENV || 'development',
    time:    new Date().toISOString(),
  });
});

// ── API routes ────────────────────────────────────────────────────────────
app.use('/api/auth',     authRoutes);
app.use('/api/listings', listRoutes);

// ── API root info ─────────────────────────────────────────────────────────
app.get('/api', (_req, res) => {
  res.status(200).json({
    success: true,
    name:    'GME – Moroccan Automotive Platform API',
    version: '1.0.0',
    endpoints: {
      auth: {
        login:    'POST /api/auth/login',
        me:       'GET  /api/auth/me        (isAuth)',
        register: 'POST /api/auth/register  (isAuth + isAdmin)',
      },
      listings: {
        browse:     'GET    /api/listings              (public)',
        single:     'GET    /api/listings/:id          (public)',
        create:     'POST   /api/listings              (isAuth)',
        mine:       'GET    /api/listings/my-listings  (isAuth)',
        update:     'PUT    /api/listings/:id          (isAuth – owner)',
        delete:     'DELETE /api/listings/:id          (isAuth – owner | admin)',
        adminAll:   'GET    /api/listings/admin/all    (isAuth + isAdmin)',
      },
    },
  });
});

// ── 404 handler ───────────────────────────────────────────────────────────
app.use(notFound);

// ── Global error handler ──────────────────────────────────────────────────
app.use(errorHandler);

// ── Start server ──────────────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT, 10) || 5000;

const server = app.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║     GME – Moroccan Automotive API            ║');
  console.log(`║     🚀  Running on http://localhost:${PORT}     ║`);
  console.log(`║     🌍  Environment: ${(process.env.NODE_ENV || 'development').padEnd(24)}║`);
  console.log('╚══════════════════════════════════════════════╝');
  console.log('');
});

// ── Graceful shutdown ─────────────────────────────────────────────────────
const shutdown = (signal) => {
  console.log(`\n⚠️   ${signal} received. Closing server gracefully...`);
  server.close(async () => {
    const mongoose = require('mongoose');
    await mongoose.connection.close();
    console.log('✅  MongoDB connection closed. Goodbye.\n');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

// Catch unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('❌  Unhandled Promise Rejection:', err.message);
  server.close(() => process.exit(1));
});

module.exports = app; // for testing
