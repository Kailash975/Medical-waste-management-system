const WASTE_RULES = require('../config/wasteCategories');

/**
 * Waste classifier service
 * --------------------------
 * IMPORTANT: This is a MOCK/SIMULATION module, not a trained ML model.
 * It exists so the end-to-end workflow (upload -> "AI analysis" ->
 * classification -> segregation) is fully demonstrable during the
 * 5-day hackathon without a real computer-vision model in the loop.
 *
 * How to plug in a real model later:
 *   Replace the body of `classifyImage()` with a call to a real
 *   vision model/API (e.g. send `imageMeta.dataUrl` to a hosted
 *   classifier), and return the same
 *   { wasteType, category, destinationCompartment, confidence } shape.
 *   Nothing else in the codebase needs to change.
 */

// Small deterministic string hash so the same uploaded filename tends to
// produce the same mock result during a demo, while different uploads
// still vary. This is NOT cryptographic - just a demo convenience.
function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function classifyImage(imageMeta = {}) {
  const wasteTypes = Object.keys(WASTE_RULES);
  const seedSource = imageMeta.filename || imageMeta.dataUrl?.slice(0, 64) || String(Date.now());
  const seed = hashString(seedSource);

  const wasteType = wasteTypes[seed % wasteTypes.length];
  const rule = WASTE_RULES[wasteType];

  // Mock confidence in a plausible "AI classifier" range.
  const confidence = 88 + (seed % 10); // 88-97

  return {
    wasteType,
    category: rule.category,
    destinationCompartment: rule.bin,
    confidence
  };
}

module.exports = {
  classifyImage,
  WASTE_RULES
};
