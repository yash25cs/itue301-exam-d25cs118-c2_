// models/Doctor.js
// A doctor's public profile shown to patients on the booking page.
const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Doctor name is required'],
      trim: true,
    },
    specialization: {
      type: String,
      required: [true, 'Specialization is required'],
      trim: true,
    },
    consultationFee: {
      type: Number,
      required: [true, 'Consultation fee is required'],
      min: [100, 'Consultation fee must be at least 100'],
      max: [5000, 'Consultation fee cannot be more than 5000'],
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    // Links this profile to the doctor's login account (a User with role "doctor").
    // Used so a doctor can only change their own availability and appointments.
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    collection: 'doctors',
  }
);

module.exports = mongoose.model('Doctor', doctorSchema);
