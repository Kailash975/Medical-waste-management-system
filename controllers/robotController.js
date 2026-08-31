const Robot = require('../models/Robot');

/** GET /api/robot - list all robots in the fleet */
async function getRobots(req, res) {
  try {
    const robots = await Robot.find().sort({ robotId: 1 });
    return res.status(200).json({ robots });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Unable to load robot status.' });
  }
}

/** PUT /api/robot/:id - update a robot record (id = robotId, e.g. "R01") */
async function updateRobot(req, res) {
  try {
    const allowedFields = ['status', 'battery', 'currentLocation', 'currentMission'];
    const updates = {};
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const robot = await Robot.findOneAndUpdate({ robotId: req.params.id }, updates, {
      new: true,
      runValidators: true
    });

    if (!robot) {
      return res.status(404).json({ error: 'Robot not found.' });
    }

    return res.status(200).json({ robot });
  } catch (err) {
    console.error(err);
    return res.status(400).json({ error: 'Invalid update request.' });
  }
}

module.exports = { getRobots, updateRobot };
