// seed.js – fills the database with sample data for development (run with: npm run seed)
// WARNING: it deletes all existing users, doctors and appointments first.
require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('./models/User');
const Doctor = require('./models/Doctor');
const Appointment = require('./models/Appointment');
const { VIDEO_FEE_RATE } = require('./utils/constants');

// Development-only passwords. They are hashed with bcrypt before being saved.
const DOCTOR_PASSWORD = 'Doctor@123';
const PATIENT_PASSWORD = 'Patient@123';

// "key" is only used inside this file to link appointments to doctors and patients.
const doctorSeedData = [
  { key: 'asha', name: 'Dr. Asha Mehta', email: 'asha.mehta@medislot.com', phone: '9876500001', specialization: 'Cardiologist', consultationFee: 800, isAvailable: true },
  { key: 'rohan', name: 'Dr. Rohan Patel', email: 'rohan.patel@medislot.com', phone: '9876500002', specialization: 'Dermatologist', consultationFee: 500, isAvailable: true },
  { key: 'neha', name: 'Dr. Neha Shah', email: 'neha.shah@medislot.com', phone: '9876500003', specialization: 'Pediatrician', consultationFee: 650, isAvailable: true },
  // This doctor is UNAVAILABLE so we can test that bookings are rejected.
  { key: 'vikram', name: 'Dr. Vikram Desai', email: 'vikram.desai@medislot.com', phone: '9876500004', specialization: 'Orthopedic Surgeon', consultationFee: 1200, isAvailable: false },
  { key: 'priya', name: 'Dr. Priya Iyer', email: 'priya.iyer@medislot.com', phone: '9876500005', specialization: 'ENT Specialist', consultationFee: 600, isAvailable: true },
  { key: 'arjun', name: 'Dr. Arjun Nair', email: 'arjun.nair@medislot.com', phone: '9876500006', specialization: 'General Physician', consultationFee: 400, isAvailable: true },
  { key: 'meera', name: 'Dr. Meera Kulkarni', email: 'meera.kulkarni@medislot.com', phone: '9876500007', specialization: 'Gynecologist', consultationFee: 900, isAvailable: true },
  { key: 'sameer', name: 'Dr. Sameer Khan', email: 'sameer.khan@medislot.com', phone: '9876500008', specialization: 'Neurologist', consultationFee: 1500, isAvailable: true },
];

const patientSeedData = [
  { key: 'riya', name: 'Riya Sharma', email: 'patient@medislot.com', phone: '9123400001' },
  { key: 'karan', name: 'Karan Joshi', email: 'patient2@medislot.com', phone: '9123400002' },
  { key: 'aarav', name: 'Aarav Gupta', email: 'aarav.gupta@example.com', phone: '9123400003' },
  { key: 'sneha', name: 'Sneha Pillai', email: 'sneha.pillai@example.com', phone: '9123400004' },
  { key: 'mohit', name: 'Mohit Verma', email: 'mohit.verma@example.com', phone: '9123400005' },
  { key: 'pooja', name: 'Pooja Trivedi', email: 'pooja.trivedi@example.com', phone: '9123400006' },
  { key: 'ishaan', name: 'Ishaan Bhatt', email: 'ishaan.bhatt@example.com', phone: '9123400007' },
  { key: 'ananya', name: 'Ananya Rao', email: 'ananya.rao@example.com', phone: '9123400008' },
];

// Sample appointments. "day" is counted from the day the seed is run:
// negative = past, 0 = today, positive = upcoming. Status follows the real flow:
// past visits are completed or cancelled, today's are in progress, upcoming ones are booked.
// Upcoming dates stay within 14 days so they never clash with the smoke test (30+ days ahead).
// [patient, doctor, day, timeSlot, visitType, status]
const appointmentSeedData = [
  // Riya (patient@medislot.com) – a full history for the "My appointments" page
  ['riya', 'asha', -21, '10:00', 'in-person', 'completed'],
  ['riya', 'rohan', -14, '11:30', 'video', 'completed'],
  ['riya', 'arjun', -9, '09:30', 'in-person', 'cancelled'],
  ['riya', 'vikram', -6, '12:00', 'in-person', 'completed'],
  ['riya', 'asha', 0, '10:30', 'in-person', 'checked-in'],
  ['riya', 'neha', 3, '09:00', 'video', 'booked'],
  ['riya', 'priya', 5, '11:00', 'in-person', 'cancelled'],
  ['riya', 'sameer', 9, '12:30', 'video', 'booked'],

  // Karan (patient2@medislot.com)
  ['karan', 'arjun', -12, '10:00', 'in-person', 'completed'],
  ['karan', 'asha', -3, '11:00', 'video', 'completed'],
  ['karan', 'asha', 0, '09:30', 'in-person', 'in-consultation'],
  ['karan', 'meera', 7, '10:30', 'in-person', 'booked'],

  // Other patients – these fill the doctors' registers
  ['aarav', 'asha', -10, '09:00', 'in-person', 'completed'],
  ['aarav', 'asha', 0, '09:00', 'in-person', 'completed'],
  ['aarav', 'priya', 2, '09:30', 'video', 'booked'],
  ['sneha', 'meera', -8, '11:30', 'in-person', 'completed'],
  ['sneha', 'asha', 0, '11:30', 'video', 'booked'],
  ['sneha', 'neha', 4, '10:00', 'in-person', 'booked'],
  ['mohit', 'vikram', -15, '10:30', 'in-person', 'completed'],
  ['mohit', 'asha', 1, '10:00', 'in-person', 'booked'],
  ['mohit', 'sameer', 6, '11:00', 'in-person', 'cancelled'],
  ['pooja', 'rohan', -5, '12:30', 'in-person', 'cancelled'],
  ['pooja', 'asha', 0, '12:00', 'in-person', 'booked'],
  ['pooja', 'rohan', 2, '12:00', 'video', 'booked'],
  ['ishaan', 'neha', -4, '09:30', 'in-person', 'completed'],
  ['ishaan', 'arjun', 0, '10:00', 'video', 'checked-in'],
  ['ishaan', 'asha', 8, '09:30', 'video', 'booked'],
  ['ananya', 'sameer', -2, '11:00', 'in-person', 'completed'],
  ['ananya', 'meera', 0, '11:00', 'in-person', 'booked'],
  ['ananya', 'asha', 12, '11:00', 'in-person', 'booked'],
];

// Midnight UTC of (today + offset days) – the same format the API stores.
function dayFromToday(offset) {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset));
}

// Same fee rule as the appointment controller (video = 80%, nearest rupee).
function calculateFee(consultationFee, visitType) {
  return visitType === 'video' ? Math.round(consultationFee * VIDEO_FEE_RATE) : consultationFee;
}

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  // Start from a clean state.
  await Appointment.deleteMany({});
  await Doctor.deleteMany({});
  await User.deleteMany({});
  console.log('Cleared users, doctors and appointments');

  // Make sure the indexes in the schemas (unique + compound) exist in MongoDB.
  await Promise.all([User.syncIndexes(), Doctor.syncIndexes(), Appointment.syncIndexes()]);

  const doctorPasswordHash = await bcrypt.hash(DOCTOR_PASSWORD, 10);
  const patientPasswordHash = await bcrypt.hash(PATIENT_PASSWORD, 10);

  // Each doctor gets a login account (User, role "doctor") and a linked Doctor profile.
  const doctorsByKey = {};
  for (const doc of doctorSeedData) {
    const doctorUser = await User.create({
      name: doc.name,
      email: doc.email,
      phone: doc.phone,
      password: doctorPasswordHash,
      role: 'doctor',
    });
    doctorsByKey[doc.key] = await Doctor.create({
      name: doc.name,
      specialization: doc.specialization,
      consultationFee: doc.consultationFee,
      isAvailable: doc.isAvailable,
      userId: doctorUser._id,
    });
  }
  const unavailableCount = doctorSeedData.filter((doc) => !doc.isAvailable).length;
  console.log(`Created ${doctorSeedData.length} doctors (${unavailableCount} unavailable)`);

  const patientsByKey = {};
  for (const { key, ...patient } of patientSeedData) {
    patientsByKey[key] = await User.create({ ...patient, password: patientPasswordHash, role: 'patient' });
  }
  console.log(`Created ${patientSeedData.length} patients`);

  // Appointment numbers follow the app's "MS..." format; the counter keeps them unique.
  const numberPrefix = `MS${Date.now().toString(36).toUpperCase()}`;
  const appointments = appointmentSeedData.map(([patientKey, doctorKey, day, timeSlot, visitType, status], index) => {
    const doctor = doctorsByKey[doctorKey];
    return {
      appointmentNo: `${numberPrefix}${String(index + 1).padStart(2, '0')}`,
      patientId: patientsByKey[patientKey]._id,
      doctorId: doctor._id,
      date: dayFromToday(day),
      timeSlot,
      visitType,
      fee: calculateFee(doctor.consultationFee, visitType),
      status,
    };
  });
  // insertMany still checks the schema rules and the unique doctor/date/slot index.
  await Appointment.insertMany(appointments);
  const countByStatus = appointments.reduce((counts, item) => {
    counts[item.status] = (counts[item.status] || 0) + 1;
    return counts;
  }, {});
  console.log(`Created ${appointments.length} appointments`, countByStatus);

  console.log('\nDevelopment login accounts:');
  patientSeedData.forEach((p) => console.log(`  Patient : ${p.email.padEnd(28)}/ ${PATIENT_PASSWORD}`));
  doctorSeedData.forEach((doc) => console.log(`  Doctor  : ${doc.email.padEnd(28)}/ ${DOCTOR_PASSWORD}`));

  await mongoose.disconnect();
  console.log('\nSeeding finished.');
}

seed().catch(async (error) => {
  console.error('Seeding failed:', error.message);
  await mongoose.disconnect();
  process.exit(1);
});
