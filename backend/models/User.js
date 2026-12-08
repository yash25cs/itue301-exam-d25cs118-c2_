// models/User.js
// A person who can log in: a patient, a doctor or an admin.
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true, // creates a unique index – duplicate emails give error code 11000
      lowercase: true, // "Riya@Mail.com" is stored as "riya@mail.com"
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false, // the bcrypt hash is NOT returned by queries unless we ask for it with .select('+password')
    },
    phone: {
      type: String,
      trim: true,
      match: [/^\d{10}$/, 'Phone number must contain exactly 10 digits'],
    },
    role: {
      type: String,
      enum: {
        values: ['patient', 'doctor', 'admin'],
        message: 'Role must be patient, doctor or admin',
      },
      default: 'patient',
    },
  },
  {
    timestamps: true, // adds createdAt and updatedAt automatically
    collection: 'users',
  }
);

module.exports = mongoose.model('User', userSchema);
