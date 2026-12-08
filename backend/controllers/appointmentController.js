// controllers/appointmentController.js
// Booking, listing, cancelling and status updates for appointments.
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const { APPOINTMENT_STATUSES, NEXT_STATUS, VIDEO_FEE_RATE } = require('../utils/constants');
const { appointmentEvents, APPOINTMENT_BOOKED } = require('../events/appointmentEvents');

// Creates a readable, unique appointment number that always starts with "MS".
// Example: MSMIK4Z8QF7A2
//  - Date.now() in base 36 changes every millisecond
//  - 3 random characters avoid clashes when two bookings happen in the same millisecond
// The unique index on appointmentNo is the final guarantee against duplicates.
function generateAppointmentNo() {
  const timePart = Date.now().toString(36).toUpperCase();
  const randomPart = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `MS${timePart}${randomPart}`;
}

// The server decides the fee – the client's "fee" field is ignored completely.
function calculateFee(consultationFee, visitType) {
  if (visitType === 'video') {
    return Math.round(consultationFee * VIDEO_FEE_RATE); // 80%, nearest rupee
  }
  return consultationFee;
}

// 2026-12-15T00:00:00Z -> "15/12/2026"
function formatDate(date) {
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getUTCFullYear()}`;
}

// POST /api/v1/appointments  (Patient)
// validateAppointment has already checked the body and turned date into midnight UTC.
async function createAppointment(req, res, next) {
  try {
    const { doctorId, date, timeSlot, visitType } = req.body;

    // 1. The doctor must exist and be available.
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }
    if (!doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: `${doctor.name} is currently not accepting appointments`,
      });
    }

    // 2. The slot must be free. Cancelled appointments do not block the slot.
    const existingBooking = await Appointment.findOne({
      doctorId,
      date,
      timeSlot,
      status: { $ne: 'cancelled' },
    });
    if (existingBooking) {
      return res.status(409).json({
        success: false,
        message: `${doctor.name} is already booked on ${formatDate(date)} at ${timeSlot}. Please choose another slot.`,
      });
    }

    // 3. Save. If two requests passed step 2 at the same instant, the partial
    //    unique index makes MongoDB reject the second insert (11000 -> 409 in errorHandler).
    const appointment = await Appointment.create({
      appointmentNo: generateAppointmentNo(),
      patientId: req.user.id,
      doctorId,
      date,
      timeSlot,
      visitType,
      fee: calculateFee(doctor.consultationFee, visitType),
      status: 'booked',
    });

    // 4. Fire-and-forget: tell listeners a booking happened. The SMS reminder
    //    listener runs asynchronously; we do NOT await it, so the response below
    //    is sent immediately and the reminder finishes ~2 seconds later.
    appointmentEvents.emit(APPOINTMENT_BOOKED, {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: formatDate(date),
      timeSlot,
    });

    await appointment.populate('doctorId', 'name specialization');

    res.status(201).json({
      success: true,
      message: `Appointment booked successfully. Your appointment number is ${appointment.appointmentNo}`,
      data: appointment,
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/v1/appointments/my  (Patient)
// Only the logged-in patient's appointments, newest date first, with doctor details.
async function getMyAppointments(req, res, next) {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, timeSlot: -1 })
      .populate('doctorId', 'name specialization');

    res.status(200).json({ success: true, count: appointments.length, data: appointments });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/v1/appointments/:id/cancel  (Owner – the patient who booked it)
async function cancelAppointment(req, res, next) {
  try {
    const appointment = await Appointment.findById(req.params.id); // bad id -> CastError -> 400
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    // Ownership check: compare the stored patientId with the id inside the JWT.
    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'You can only cancel your own appointments' });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Only booked appointments can be cancelled. Current status: ${appointment.status}`,
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');

    res.status(200).json({ success: true, message: 'Appointment cancelled', data: appointment });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/v1/appointments/:id/status  (Doctor)
// Body: { "status": "checked-in" | "in-consultation" | "completed" }
// Only one step forward is allowed: booked -> checked-in -> in-consultation -> completed
async function updateAppointmentStatus(req, res, next) {
  try {
    const { status } = req.body || {};

    if (!APPOINTMENT_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'status must be one of: ' + APPOINTMENT_STATUSES.join(', '),
      });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    // A doctor may only update appointments booked with them.
    const doctorProfile = await Doctor.findOne({ userId: req.user.id });
    if (!doctorProfile || appointment.doctorId.toString() !== doctorProfile._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only update your own appointments' });
    }

    const allowedNextStatus = NEXT_STATUS[appointment.status]; // undefined for completed/cancelled
    if (status !== allowedNextStatus) {
      return res.status(400).json({
        success: false,
        message: allowedNextStatus
          ? `Invalid status change: ${appointment.status} -> ${status}. The next allowed status is "${allowedNextStatus}".`
          : `Invalid status change: a ${appointment.status} appointment cannot be changed.`,
      });
    }

    appointment.status = status;
    await appointment.save();
    await appointment.populate('patientId', 'name email phone');

    res.status(200).json({ success: true, message: `Status updated to ${status}`, data: appointment });
  } catch (error) {
    next(error);
  }
}

// GET /api/v1/appointments/doctor  (Doctor) – extra endpoint used by the Doctor Panel
async function getDoctorAppointments(req, res, next) {
  try {
    const doctorProfile = await Doctor.findOne({ userId: req.user.id });
    if (!doctorProfile) {
      return res.status(404).json({ success: false, message: 'No doctor profile is linked to this account' });
    }

    const appointments = await Appointment.find({ doctorId: doctorProfile._id })
      .sort({ date: 1, timeSlot: 1 })
      .populate('patientId', 'name email phone');

    res.status(200).json({ success: true, count: appointments.length, data: appointments });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createAppointment,
  getMyAppointments,
  cancelAppointment,
  updateAppointmentStatus,
  getDoctorAppointments,
};
