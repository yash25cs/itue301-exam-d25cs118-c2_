// controllers/doctorController.js
// Doctor list (cached) and doctor availability updates.
const Doctor = require('../models/Doctor');
const { cache, DOCTORS_CACHE_KEY } = require('../utils/cache');

// GET /api/v1/doctors  (Public)
// 1. Look in the cache first.  Found -> X-Cache: HIT  (no database query at all)
// 2. Otherwise query MongoDB, store the result for 60 s -> X-Cache: MISS
async function getDoctors(req, res, next) {
  try {
    const cachedDoctors = cache.get(DOCTORS_CACHE_KEY);

    if (cachedDoctors) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({ success: true, count: cachedDoctors.length, data: cachedDoctors });
    }

    // .lean() returns plain JavaScript objects, which are faster and safe to cache.
    const doctors = await Doctor.find()
      .select('name specialization consultationFee isAvailable')
      .sort({ name: 1 })
      .lean();

    cache.set(DOCTORS_CACHE_KEY, doctors); // TTL 60 s comes from utils/cache.js

    res.set('X-Cache', 'MISS');
    res.status(200).json({ success: true, count: doctors.length, data: doctors });
  } catch (error) {
    next(error);
  }
}

// GET /api/v1/doctors/me  (Doctor) – extra endpoint used by the Doctor Panel
// Returns the Doctor profile linked to the logged-in doctor account.
async function getMyDoctorProfile(req, res, next) {
  try {
    const doctor = await Doctor.findOne({ userId: req.user.id });
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'No doctor profile is linked to this account' });
    }
    res.status(200).json({ success: true, data: doctor });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/v1/doctors/:id  (Doctor)
// Body: { "isAvailable": true | false }   (optionally "consultationFee": number)
async function updateDoctor(req, res, next) {
  try {
    const { isAvailable, consultationFee } = req.body || {};

    if (isAvailable === undefined && consultationFee === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Send isAvailable (true/false) and/or consultationFee to update',
      });
    }
    if (isAvailable !== undefined && typeof isAvailable !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isAvailable must be true or false' });
    }

    const doctor = await Doctor.findById(req.params.id); // invalid id -> CastError -> 400
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    // A doctor may only change their OWN profile.
    if (doctor.userId && doctor.userId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'You can only update your own doctor profile' });
    }

    if (isAvailable !== undefined) doctor.isAvailable = isAvailable;
    if (consultationFee !== undefined) doctor.consultationFee = consultationFee;

    await doctor.save(); // runs schema validators (fee must be 100–5000)

    // The cached doctor list is now out of date, so remove it.
    // The next GET /doctors will be a MISS and read the fresh data from MongoDB.
    cache.del(DOCTORS_CACHE_KEY);

    res.status(200).json({ success: true, message: 'Doctor profile updated', data: doctor });
  } catch (error) {
    next(error);
  }
}

module.exports = { getDoctors, getMyDoctorProfile, updateDoctor };
