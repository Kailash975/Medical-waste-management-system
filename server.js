require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');

const Robot = require('./models/Robot');
const collectionRoutes = require('./routes/collectionRoutes');
const robotRoutes = require('./routes/robotRoutes');
const analysisRoutes = require('./routes/analysisRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/medical_waste_system';

// Waste-image uploads are sent as base64 JSON, so allow a generous body size.
app.use(express.json({ limit: '12mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// --- REST API routes ---
app.use('/api/collections', collectionRoutes);
app.use('/api/robot', robotRoutes);
app.use('/api/analyze', analysisRoutes);
app.use('/api', dashboardRoutes); // exposes GET /api/dashboard and GET /api/analytics

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', dbConnected: mongoose.connection.readyState === 1 });
});

// Friendly root -> dashboard.
app.get('/', (req, res) => res.redirect('/dashboard.html'));

// Unknown API route.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

// Centralized error handler - never fail silently.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error.' });
});

async function seedRobotFleet() {
  const existing = await Robot.countDocuments();
  if (existing === 0) {
    await Robot.create({
      robotId: 'R01',
      status: 'ACTIVE',
      battery: 92,
      currentLocation: 'Entrance',
      currentMission: null
    });
    console.log('Seeded default robot R01.');
  }
}

async function start() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log(`Connected to MongoDB at ${MONGODB_URI}`);

    await seedRobotFleet();

    app.listen(PORT, () => {
      console.log('\nSmart Medical-Waste Collection & Segregation System');
      console.log(`Server running at http://localhost:${PORT}`);
      console.log(`Open http://localhost:${PORT}/ to begin.\n`);
    });
  } catch (err) {
    console.error('Database connection failed:', err.message);
    console.error('Check that MongoDB is running and MONGODB_URI in your .env file is correct.');
    process.exit(1);
  }
}

start();
