// utils/constants.js
// Values shared by the models, middleware and controllers.
// Keeping them in one place means the schema enum and the validator never disagree.

// The only time slots a patient may book.
const TIME_SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];

const VISIT_TYPES = ['in-person', 'video'];

const APPOINTMENT_STATUSES = ['booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'];

// Allowed forward-only status progression used by the doctor.
// Each key maps to the ONE status that may come next.
// booked -> checked-in -> in-consultation -> completed
const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

// Video consultations cost 80% of the doctor's normal fee.
const VIDEO_FEE_RATE = 0.8;

module.exports = {
  TIME_SLOTS,
  VISIT_TYPES,
  APPOINTMENT_STATUSES,
  NEXT_STATUS,
  VIDEO_FEE_RATE,
};
