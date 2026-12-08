// seed.js – fills the database with sample data for development (run with: npm run seed)
// WARNING: it deletes all existing users, doctors and appointments first.
require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('./models/User');
const Doctor = require('./models/Doctor');
const Appointment = require('./models/Appointment');

// Development-only passwords. They are hashed with bcrypt before being saved.
const DOCTOR_PASSWORD = 'Doctor@123';
const PATIENT_PASSWORD = 'Patient@123';

const doctorSeedData = [
  { name: 'Dr. Asha Mehta', email: 'asha.mehta@medislot.com', phone: '9876500001', specialization: 'Cardiologist', consultationFee: 800, isAvailable: true },
  { name: 'Dr. Rohan Patel', email: 'rohan.patel@medislot.com', phone: '9876500002', specialization: 'Dermatologist', consultationFee: 500, isAvailable: true },
  { name: 'Dr. Neha Shah', email: 'neha.shah@medislot.com', phone: '9876500003', specialization: 'Pediatrician', consultationFee: 650, isAvailable: true },
  // This doctor is UNAVAILABLE so we can test that bookings are rejected.
  { name: 'Dr. Vikram Desai', email: 'vikram.desai@medislot.com', phone: '9876500004', specialization: 'Orthopedic Surgeon', consultationFee: 1200, isAvailable: false },
];

const patientSeedData = [
  { name: 'Riya Sharma', email: 'patient@medislot.com', phone: '9123400001' },
  { name: 'Karan Joshi', email: 'patient2@medislot.com', phone: '9123400002' },
];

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
  for (const doc of doctorSeedData) {
    const doctorUser = await User.create({
      name: doc.name,
      email: doc.email,
      phone: doc.phone,
      password: doctorPasswordHash,
      role: 'doctor',
    });
    await Doctor.create({
      name: doc.name,
      specialization: doc.specialization,
      consultationFee: doc.consultationFee,
      isAvailable: doc.isAvailable,
      userId: doctorUser._id,
    });
  }
  console.log(`Created ${doctorSeedData.length} doctors (1 unavailable)`);

  for (const patient of patientSeedData) {
    await User.create({ ...patient, password: patientPasswordHash, role: 'patient' });
  }
  console.log(`Created ${patientSeedData.length} patients`);

  console.log('\nDevelopment login accounts:');
  console.log(`  Patient : patient@medislot.com    / ${PATIENT_PASSWORD}`);
  console.log(`  Patient : patient2@medislot.com   / ${PATIENT_PASSWORD}`);
  doctorSeedData.forEach((doc) => console.log(`  Doctor  : ${doc.email.padEnd(26)}/ ${DOCTOR_PASSWORD}`));

  await mongoose.disconnect();
  console.log('\nSeeding finished.');
}

seed().catch(async (error) => {
  console.error('Seeding failed:', error.message);
  await mongoose.disconnect();
  process.exit(1);
});
