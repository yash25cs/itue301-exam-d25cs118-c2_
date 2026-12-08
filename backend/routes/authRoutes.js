// routes/authRoutes.js  – mounted at /api/v1/auth
const express = require('express');
const { register, login } = require('../controllers/authController');

const router = express.Router();

router.post('/register', register); // Public – always creates a patient
router.post('/login', login); // Public – patients, doctors and admins

module.exports = router;
