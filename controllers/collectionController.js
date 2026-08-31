const Collection = require('../models/Collection');
const Robot = require('../models/Robot');
const robotSimulation = require('../services/robotSimulation');

/**
 * POST /api/collections
 * STEP 1 of the demo workflow: hospital staff requests a collection.
 * Validates input, finds a free robot, creates the mission record, and
 * kicks off the robot simulation (dispatch -> travel -> arrive -> ...).
 */
async function createCollection(req, res) {
  try {
    const { location, station } = req.body;

    if (!location || !station) {
      return res.status(400).json({ error: 'Both "location" and "station" are required.' });
    }

    // Atomically claim a free robot so two near-simultaneous requests
    // can't both grab the same one.
    const claimedRobot = await Robot.findOneAndUpdate(
      { currentMission: null, status: { $ne: 'OFFLINE' } },
      { status: 'BUSY' },
      { new: true }
    );

    if (!claimedRobot) {
      return res.status(400).json({
        error: 'Unable to dispatch robot. All robots are currently busy or offline. Please try again shortly.'
      });
    }

    const collection = await Collection.create({
      location,
      station,
      robotId: claimedRobot.robotId,
      status: 'REQUESTED'
    });

    claimedRobot.currentMission = collection._id;
    await claimedRobot.save();

    // Fire-and-forget: the simulation drives itself forward from here via
    // internal timers, writing every transition back to MongoDB.
    robotSimulation.dispatchRobot(collection._id).catch((err) => {
      console.error('Robot simulation error:', err.message);
    });

    return res.status(201).json({
      message: 'Collection request accepted. Robot dispatched.',
      collection
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Unable to dispatch robot. Please try again.' });
  }
}

/** GET /api/collections - list collections, most recent first */
async function getCollections(req, res) {
  try {
    const { status, limit } = req.query;
    const filter = status ? { status } : {};

    const collections = await Collection.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit ? Number(limit) : 100);

    return res.status(200).json({ collections });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Unable to load collections.' });
  }
}

/** GET /api/collections/:id - single mission (used by the robot-mission page poller) */
async function getCollectionById(req, res) {
  try {
    const collection = await Collection.findById(req.params.id);
    if (!collection) {
      return res.status(404).json({ error: 'Collection not found.' });
    }

    const robot = await Robot.findOne({ robotId: collection.robotId });

    return res.status(200).json({ collection, robot });
  } catch (err) {
    console.error(err);
    return res.status(404).json({ error: 'Collection not found.' });
  }
}

/** PUT /api/collections/:id - generic update (used internally, exposed as REST per spec) */
async function updateCollection(req, res) {
  try {
    const allowedFields = [
      'status',
      'wasteType',
      'category',
      'confidence',
      'destinationCompartment',
      'weight',
      'progress',
      'completedAt'
    ];

    const updates = {};
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const collection = await Collection.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true
    });

    if (!collection) {
      return res.status(404).json({ error: 'Collection not found.' });
    }

    return res.status(200).json({ collection });
  } catch (err) {
    console.error(err);
    return res.status(400).json({ error: 'Invalid update request.' });
  }
}

module.exports = {
  createCollection,
  getCollections,
  getCollectionById,
  updateCollection
};
