// models/Appointment.js
// One booking of a patient with a doctor for a date and time slot.
const mongoose = require('mongoose');
const { TIME_SLOTS, VISIT_TYPES, APPOINTMENT_STATUSES } = require('../utils/constants');

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNo: {
      type: String,
      required: [true, 'Appointment number is required'],
      unique: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Patient is required'],
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: [true, 'Doctor is required'],
    },
    date: {
      type: Date, // always stored as midnight UTC, e.g. 2026-12-15T00:00:00.000Z
      required: [true, 'Appointment date is required'],
    },
    timeSlot: {
      type: String,
      required: [true, 'Time slot is required'],
      enum: {
        values: TIME_SLOTS,
        message: 'Time slot must be one of: ' + TIME_SLOTS.join(', '),
      },
    },
    visitType: {
      type: String,
      enum: {
        values: VISIT_TYPES,
        message: 'Visit type must be in-person or video',
      },
      default: 'in-person',
    },
    fee: {
      type: Number,
      min: [0, 'Fee cannot be negative'],
    },
    status: {
      type: String,
      enum: {
        values: APPOINTMENT_STATUSES,
        message: 'Invalid appointment status',
      },
      default: 'booked',
    },
  },
  {
    timestamps: true,
    collection: 'appointments',
  }
);

// Compound index 1: doctorId + date + timeSlot.
// It makes "is this doctor free at this time?" lookups fast, and it is UNIQUE for
// every appointment that is not cancelled. So even if two requests arrive at the
// same moment, MongoDB itself refuses the second one (duplicate key 11000 -> HTTP 409).
// Cancelled appointments are left out of the unique rule, so a cancelled slot can be booked again.
appointmentSchema.index(
  { doctorId: 1, date: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['booked', 'checked-in', 'in-consultation', 'completed'] },
    },
  }
);

// Compound index 2: patientId + date (newest first).
// Speeds up GET /appointments/my which filters by patient and sorts by date descending.
appointmentSchema.index({ patientId: 1, date: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
