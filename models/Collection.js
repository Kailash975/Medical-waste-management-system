const mongoose = require('mongoose');

// The full robot mission state machine, in order.
const STATUS_VALUES = [
  'REQUESTED',
  'DISPATCHED',
  'TRAVELLING',
  'ARRIVED',
  'WAITING_FOR_IMAGE',
  'ANALYZING',
  'CLASSIFIED',
  'SEGREGATING',
  'COMPLETED',
  'FAILED'
];

/**
 * Collection model
 * -----------------
 * One document = one waste-collection mission end-to-end: request,
 * robot dispatch/travel, on-site waste classification, segregation,
 * and completion. This is the system's digital traceability record.
 */
const collectionSchema = new mongoose.Schema(
  {
    missionCode: {
      type: String,
      unique: true
    },
    location: {
      type: String,
      required: true
    },
    station: {
      type: String,
      required: true
    },
    robotId: {
      type: String,
      required: true
    },
    status: {
      type: String,
      enum: STATUS_VALUES,
      default: 'REQUESTED'
    },
    // 0-100. Drives the robot's on-screen position while TRAVELLING and
    // the sorting-mechanism animation while SEGREGATING.
    progress: {
      type: Number,
      default: 0
    },
    wasteType: {
      type: String,
      default: null
    },
    category: {
      type: String,
      default: null
    },
    confidence: {
      type: Number,
      default: null
    },
    destinationCompartment: {
      type: String,
      default: null
    },
    weight: {
      type: Number,
      default: null
    },
    errorMessage: {
      type: String,
      default: null
    },
    requestedAt: {
      type: Date,
      default: Date.now
    },
    dispatchedAt: Date,
    arrivedAt: Date,
    completedAt: Date
  },
  { timestamps: true }
);

// Assign a short human-friendly mission code (M001, M002, ...) before saving.
collectionSchema.pre('save', async function assignMissionCode(next) {
  if (this.isNew && !this.missionCode) {
    const count = await this.constructor.countDocuments();
    this.missionCode = `M${String(count + 1).padStart(3, '0')}`;
  }
  next();
});

collectionSchema.statics.STATUS_VALUES = STATUS_VALUES;

module.exports = mongoose.model('Collection', collectionSchema);
