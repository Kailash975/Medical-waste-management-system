const express = require('express');
const router = express.Router();
const { analyzeWaste } = require('../controllers/analysisController');

router.post('/', analyzeWaste);

module.exports = router;
