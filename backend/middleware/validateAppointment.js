// middleware/validateAppointment.js
// Checks the booking request body BEFORE any database work is done.
// Bad input is rejected early with HTTP 400 and a list of problems.
const mongoose = require('mongoose');
const { TIME_SLOTS, VISIT_TYPES } = require('../utils/constants');

// Turns any date input into midnight UTC of that calendar day,
// e.g. "2026-12-15" -> 2026-12-15T00:00:00.000Z.
// Storing every appointment at midnight UTC means the same day always gives the
// same Date value, so double-booking checks compare like with like.
function toUtcMidnight(value) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

function validateAppointment(req, res, next) {
  const { doctorId, date, timeSlot, visitType } = req.body || {};
  const errors = [];

  // 1. doctorId must look like a MongoDB ObjectId (24 hex characters).
  if (!doctorId || !mongoose.Types.ObjectId.isValid(doctorId)) {
    errors.push('doctorId must be a valid MongoDB ObjectId');
  }

  // 2. date must be a real date and not in the past.
  let appointmentDate = null;
  if (!date) {
    errors.push('date is required (format YYYY-MM-DD)');
  } else {
    appointmentDate = toUtcMidnight(date);
    if (!appointmentDate) {
      errors.push('date is not a valid date (use format YYYY-MM-DD)');
    } else {
      const todayUtcMidnight = toUtcMidnight(new Date());
      if (appointmentDate < todayUtcMidnight) {
        errors.push('date cannot be in the past');
      }
    }
  }

  // 3. timeSlot must be one of the fixed clinic slots.
  if (!TIME_SLOTS.includes(timeSlot)) {
    errors.push('timeSlot must be one of: ' + TIME_SLOTS.join(', '));
  }

  // 4. visitType is optional (defaults to in-person) but must be valid if sent.
  if (visitType !== undefined && !VISIT_TYPES.includes(visitType)) {
    errors.push('visitType must be either "in-person" or "video"');
  }

  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Invalid appointment details', errors });
  }

  // Pass the cleaned values on to the controller.
  req.body.date = appointmentDate;
  req.body.visitType = visitType || 'in-person';
  next();
}

module.exports = validateAppointment;
