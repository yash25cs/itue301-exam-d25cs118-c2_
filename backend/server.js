// server.js – entry point of the MediSlot API (run with: npm start)
require('dotenv').config({ quiet: true }); // loads PORT, MONGO_URI and JWT_SECRET from .env into process.env

const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const requestLogger = require('./middleware/requestLogger');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { registerReminderListener } = require('./listeners/reminderListener');
const authRoutes = require('./routes/authRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// ---------- Middleware pipeline (runs top to bottom for every request) ----------

// 1. Log every request (method, path, status, duration) – applied globally.
app.use(requestLogger);

// 2. Allow the React app (different port/origin) to call this API.
//    exposedHeaders lets browser JavaScript read our custom X-Cache header.
app.use(cors({ exposedHeaders: ['X-Cache'] }));

// 3. Parse JSON request bodies into req.body.
app.use(express.json());

// ---------- Routes (versioned under /api/v1) ----------
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({ success: true, message: 'MediSlot API is running' });
});
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/doctors', doctorRoutes);
app.use('/api/v1/appointments', appointmentRoutes);

// ---------- Must be LAST: 404 handler, then global error handler ----------
app.use(notFound);
app.use(errorHandler);

async function startServer() {
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is missing. Copy .env.example to .env and set a secret.');
    process.exit(1);
  }

  await connectDB();

  // Register event listeners exactly ONCE, at startup – never inside a request handler.
  registerReminderListener();

  app.listen(PORT, () => {
    console.log(`MediSlot API listening on http://localhost:${PORT}/api/v1`);
  });
}

startServer();
