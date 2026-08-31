const mongoose = require('mongoose');

/**
 * Robot model
 * ------------
 * Represents the (currently simulated) autonomous collection robot.
 * Kept deliberately simple so a real hardware-backed robot record can
 * slot into the same shape later - see services/robotSimulation.js for
 * the abstracted command functions (dispatchRobot, moveRobot, etc.)
 * that would eventually talk to real hardware instead of a timer.
 */
const robotSchema = new mongoose.Schema(
  {
    robotId: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'BUSY', 'CHARGING', 'OFFLINE'],
      default: 'ACTIVE'
    },
    battery: {
      type: Number,
      default: 100,
      min: 0,
      max: 100
    },
    currentLocation: {
      type: String,
      default: 'Entrance'
    },
    currentMission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Collection',
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Robot', robotSchema);
