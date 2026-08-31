const express = require('express');
const router = express.Router();
const { getRobots, updateRobot } = require('../controllers/robotController');

router.get('/', getRobots);
router.put('/:id', updateRobot);

module.exports = router;
