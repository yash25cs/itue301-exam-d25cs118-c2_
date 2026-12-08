// controllers/authController.js
// Handles patient registration and login for all roles.
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Doctor = require('../models/Doctor');

const SALT_ROUNDS = 10; // how much work bcrypt does when hashing (higher = slower = safer)

// Creates a signed JWT containing the user's id and role, valid for 1 hour.
function createToken(user) {
  return jwt.sign({ id: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

// Builds the user object we send to the client. The password hash is NEVER included.
function toPublicUser(user, doctorId = null) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    doctorId, // only set for doctors: the id of their Doctor profile
  };
}

// POST /api/v1/auth/register  (Public)
async function register(req, res, next) {
  try {
    const { name, email, password, phone } = req.body || {};

    // We validate the plain password here, because the schema only ever sees the hash.
    if (!password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password is required and must be at least 6 characters long',
      });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // role is hard-coded to "patient". Even if the client sends role: "admin",
    // we never read it from req.body, so nobody can make themselves an admin/doctor.
    const user = await User.create({
      name,
      email,
      phone,
      password: passwordHash,
      role: 'patient',
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      token: createToken(user),
      user: toPublicUser(user),
    });
  } catch (error) {
    next(error); // ValidationError -> 400, duplicate email (11000) -> 409
  }
}

// POST /api/v1/auth/login  (Public)
async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    // password has select:false in the schema, so we must ask for it explicitly.
    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');

    // Same message for "no such user" and "wrong password" so attackers cannot
    // find out which emails are registered.
    const passwordMatches = user ? await bcrypt.compare(password, user.password) : false;
    if (!user || !passwordMatches) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    // Doctors also need to know which Doctor profile belongs to them.
    let doctorId = null;
    if (user.role === 'doctor') {
      const doctorProfile = await Doctor.findOne({ userId: user._id });
      doctorId = doctorProfile ? doctorProfile._id : null;
    }

    res.status(200).json({
      success: true,
      message: 'Login successful',
      token: createToken(user),
      user: toPublicUser(user, doctorId),
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { register, login };
