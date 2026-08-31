const Collection = require('../models/Collection');
const Robot = require('../models/Robot');
const wasteClassifier = require('./wasteClassifier');

/**
 * Robot simulation service
 * ---------------------------
 * This module is the single place that moves a mission through the
 * state machine:
 *
 *   REQUESTED -> DISPATCHED -> TRAVELLING -> ARRIVED -> WAITING_FOR_IMAGE
 *   -> ANALYZING -> CLASSIFIED -> SEGREGATING -> COMPLETED
 *
 * Every transition is written to MongoDB, so the frontend never needs
 * to fake state - it just polls GET /api/collections/:id and renders
 * whatever is actually in the database.
 *
 * FUTURE HARDWARE EXTENSION:
 * The exported functions (dispatchRobot, moveRobot, arriveAtStation,
 * startSorting, stopRobot) are intentionally named after physical robot
 * commands. Today they update a timer and a database row. Later, they
 * can be replaced with real calls to a robot controller / Raspberry Pi
 * / microcontroller without changing any of the calling code in the
 * controllers.
 */

// Tracks in-flight interval timers per collection so they can be
// cancelled (e.g. if a mission is aborted) - simple in-memory map is
// fine for a single-process hackathon prototype.
const timers = new Map();

function clearMissionTimer(collectionId) {
  const existing = timers.get(String(collectionId));
  if (existing) {
    clearInterval(existing);
    timers.delete(String(collectionId));
  }
}

/** STEP 2 - Robot gets dispatched */
async function dispatchRobot(collectionId) {
  const collection = await Collection.findById(collectionId);
  if (!collection) return;

  collection.status = 'DISPATCHED';
  collection.dispatchedAt = new Date();
  await collection.save();

  await Robot.findOneAndUpdate(
    { robotId: collection.robotId },
    { status: 'BUSY', currentMission: collection._id, currentLocation: 'Main Corridor' }
  );

  setTimeout(() => moveRobot(collectionId), 1000);
}

/** STEP 3 - Robot starts moving (animated over ~8 seconds via progress 0-100) */
async function moveRobot(collectionId) {
  const collection = await Collection.findById(collectionId);
  if (!collection) return;

  collection.status = 'TRAVELLING';
  collection.progress = 0;
  await collection.save();

  const stepMs = 400;
  const totalSteps = 20;
  let step = 0;

  const interval = setInterval(async () => {
    step += 1;
    const progress = Math.min(100, Math.round((step / totalSteps) * 100));

    try {
      await Collection.findByIdAndUpdate(collectionId, { progress, status: 'TRAVELLING' });
    } catch (err) {
      // Transient DB hiccup mid-animation - safe to ignore, next tick retries.
    }

    if (step >= totalSteps) {
      clearMissionTimer(collectionId);
      arriveAtStation(collectionId);
    }
  }, stepMs);

  timers.set(String(collectionId), interval);
}

/** STEP 4 - Robot reaches the collection station */
async function arriveAtStation(collectionId) {
  const collection = await Collection.findById(collectionId);
  if (!collection) return;

  collection.status = 'ARRIVED';
  collection.progress = 100;
  collection.arrivedAt = new Date();
  await collection.save();

  await Robot.findOneAndUpdate(
    { robotId: collection.robotId },
    { currentLocation: collection.location }
  );

  // STEP 5 - brief pause, then open the waste-image upload interface.
  setTimeout(async () => {
    const current = await Collection.findById(collectionId);
    if (current && current.status === 'ARRIVED') {
      current.status = 'WAITING_FOR_IMAGE';
      await current.save();
    }
  }, 700);
}

/**
 * STEP 6 - Waste analysis.
 * Called by the /api/analyze controller once the user uploads an image.
 * Returns the classification result AND drives the state machine on to
 * SEGREGATING once classification completes.
 */
async function startAnalysis(collectionId, imageMeta) {
  const collection = await Collection.findById(collectionId);
  if (!collection) {
    const err = new Error('Collection not found.');
    err.statusCode = 404;
    throw err;
  }

  if (!['WAITING_FOR_IMAGE', 'ARRIVED'].includes(collection.status)) {
    const err = new Error(`Cannot analyze waste while mission is in ${collection.status} state.`);
    err.statusCode = 400;
    throw err;
  }

  collection.status = 'ANALYZING';
  await collection.save();

  // Simulated AI processing delay so the "Analyzing..." UI state is
  // actually visible during the demo.
  await new Promise((resolve) => setTimeout(resolve, 1500));

  const result = wasteClassifier.classifyImage(imageMeta);

  const updated = await Collection.findById(collectionId);
  if (!updated) return result;

  updated.status = 'CLASSIFIED';
  updated.wasteType = result.wasteType;
  updated.category = result.category;
  updated.confidence = result.confidence;
  updated.destinationCompartment = result.destinationCompartment;
  updated.weight = Number((Math.random() * 1.5 + 0.2).toFixed(2)); // simulated kg
  await updated.save();

  setTimeout(() => startSorting(collectionId), 900);

  return result;
}

/** STEP 10 - Segregation animation (progress 0-100 -> COMPLETED) */
async function startSorting(collectionId) {
  const collection = await Collection.findById(collectionId);
  if (!collection) return;

  collection.status = 'SEGREGATING';
  collection.progress = 0;
  await collection.save();

  const stepMs = 350;
  const totalSteps = 12;
  let step = 0;

  const interval = setInterval(async () => {
    step += 1;
    const progress = Math.min(100, Math.round((step / totalSteps) * 100));

    try {
      await Collection.findByIdAndUpdate(collectionId, { progress });
    } catch (err) {
      // ignore transient error mid-animation
    }

    if (step >= totalSteps) {
      clearMissionTimer(collectionId);
      completeMission(collectionId);
    }
  }, stepMs);

  timers.set(String(collectionId), interval);
}

/** STEP 11/12 - Final database update + robot freed up for the dashboard */
async function completeMission(collectionId) {
  const collection = await Collection.findById(collectionId);
  if (!collection) return;

  collection.status = 'COMPLETED';
  collection.progress = 100;
  collection.completedAt = new Date();
  await collection.save();

  const robot = await Robot.findOne({ robotId: collection.robotId });
  if (robot) {
    robot.status = 'ACTIVE';
    robot.currentLocation = 'Waste Disposal';
    robot.currentMission = null;
    robot.battery = Math.max(5, robot.battery - (Math.floor(Math.random() * 3) + 1));
    await robot.save();
  }
}

/** Aborts any in-flight animation timer for a mission (e.g. on failure). */
async function stopRobot(collectionId, reason) {
  clearMissionTimer(collectionId);
  if (reason) {
    await Collection.findByIdAndUpdate(collectionId, { status: 'FAILED', errorMessage: reason });
    await Robot.findOneAndUpdate(
      { currentMission: collectionId },
      { status: 'ACTIVE', currentMission: null }
    );
  }
}

module.exports = {
  dispatchRobot,
  moveRobot,
  arriveAtStation,
  startAnalysis,
  startSorting,
  completeMission,
  stopRobot
};
