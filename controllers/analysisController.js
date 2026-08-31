const robotSimulation = require('../services/robotSimulation');

/**
 * POST /api/analyze
 * STEP 6 of the demo workflow. Body: { collectionId, image (base64 data
 * URL), filename }. The uploaded image represents the frame the robot's
 * future onboard camera will eventually capture - no physical camera is
 * required for this prototype.
 */
async function analyzeWaste(req, res) {
  try {
    const { collectionId, image, filename } = req.body;

    if (!collectionId) {
      return res.status(400).json({ error: 'Missing collectionId.' });
    }

    if (!image) {
      return res.status(400).json({ error: 'Please upload a waste image.' });
    }

    const result = await robotSimulation.startAnalysis(collectionId, {
      dataUrl: image,
      filename
    });

    return res.status(200).json({
      message: 'Waste classified successfully.',
      ...result
    });
  } catch (err) {
    console.error(err);
    const statusCode = err.statusCode || 500;
    const message = statusCode === 500 ? 'Unable to classify waste. Please retry.' : err.message;
    return res.status(statusCode).json({ error: message });
  }
}

module.exports = { analyzeWaste };
