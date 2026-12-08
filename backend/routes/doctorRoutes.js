// routes/doctorRoutes.js  – mounted at /api/v1/doctors
const express = require('express');
const { getDoctors, getMyDoctorProfile, updateDoctor } = require('../controllers/doctorController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

const router = express.Router();

// Public: list of doctors (served from cache when possible)
router.get('/', getDoctors);

// Extra (Doctor): the logged-in doctor's own profile. Declared before "/:id" routes.
router.get('/me', authGuard, authorize('doctor'), getMyDoctorProfile);

// Doctor: update availability. authGuard -> 401 if no/invalid token, authorize -> 403 if not a doctor.
router.patch('/:id', authGuard, authorize('doctor'), updateDoctor);

module.exports = router;
