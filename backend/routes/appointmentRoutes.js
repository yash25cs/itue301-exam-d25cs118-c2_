// routes/appointmentRoutes.js  – mounted at /api/v1/appointments
const express = require('express');
const {
  createAppointment,
  getMyAppointments,
  cancelAppointment,
  updateAppointmentStatus,
  getDoctorAppointments,
} = require('../controllers/appointmentController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');

const router = express.Router();

// Patient: book. Order matters: who are you? -> are you a patient? -> is the body valid? -> save
router.post('/', authGuard, authorize('patient'), validateAppointment, createAppointment);

// Patient: my appointments
router.get('/my', authGuard, authorize('patient'), getMyAppointments);

// Extra (Doctor): appointments booked with the logged-in doctor (used by the Doctor Panel)
router.get('/doctor', authGuard, authorize('doctor'), getDoctorAppointments);

// Owner: cancel. Any logged-in user may call it; the controller checks ownership.
router.patch('/:id/cancel', authGuard, cancelAppointment);

// Doctor: move the appointment one step forward in its status flow
router.patch('/:id/status', authGuard, authorize('doctor'), updateAppointmentStatus);

module.exports = router;
