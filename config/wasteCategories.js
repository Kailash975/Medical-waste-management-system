/**
 * Waste classification rules
 * ----------------------------
 * PLACEHOLDER CONFIGURATION - FOR HACKATHON PROTOTYPE DEMO PURPOSES ONLY.
 *
 * These waste-type -> segregation-category mappings are illustrative and
 * have NOT been validated against any official biomedical-waste
 * regulation or a specific hospital's SOP. Before any real deployment,
 * this table must be reviewed and set by a qualified biomedical-waste
 * officer against the applicable regulations and hospital policy.
 *
 * The rest of the system only reads from this file, so updating the
 * rules here (or swapping this file out) is enough to change behaviour
 * everywhere - no other code needs to change.
 */
module.exports = {
  Sharps: {
    category: 'White',
    bin: 'White compartment',
    colorHex: '#F2F1EA'
  },
  'Contaminated Plastic': {
    category: 'Red',
    bin: 'Red compartment',
    colorHex: '#D64545'
  },
  'Anatomical Waste': {
    category: 'Yellow',
    bin: 'Yellow compartment',
    colorHex: '#D9A62A'
  },
  Glassware: {
    category: 'Blue',
    bin: 'Blue compartment',
    colorHex: '#3C7DD9'
  }
};
