// pages/LoginPage.jsx  (route: "/")
// Login for everyone, plus a registration form that always creates a PATIENT account.
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { loginUser, registerPatient, getErrorMessage } from '../services/api.js';

// Small line icons (inline SVG, so no icon library is needed).
const ICON_PROPS = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };

const CalendarIcon = () => (
  <svg {...ICON_PROPS}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4M9 15.5l2 2 4-4" />
  </svg>
);
const VideoIcon = () => (
  <svg {...ICON_PROPS}>
    <rect x="2.5" y="6" width="13" height="12" rx="2" />
    <path d="M15.5 10.5 21 7.5v9l-5.5-3" />
  </svg>
);
const UndoIcon = () => (
  <svg {...ICON_PROPS}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);
const StethoscopeIcon = () => (
  <svg {...ICON_PROPS}>
    <path d="M6 3v6a5 5 0 0 0 10 0V3" />
    <path d="M11 14v1.5a4.5 4.5 0 0 0 9 0V13" />
    <circle cx="20" cy="11" r="2" />
  </svg>
);

// Why patients should book with MediSlot – every point is a real feature of this app.
const BENEFITS = [
  {
    icon: <CalendarIcon />,
    title: 'Book in three quick steps',
    text: 'Choose a doctor, a date and a time. Your appointment number appears straight away.',
  },
  {
    icon: <VideoIcon />,
    title: 'Consult from home and save 20%',
    text: 'Video visits cost 80% of the normal fee – no travel, no waiting room.',
  },
  {
    icon: <UndoIcon />,
    title: 'Plans changed? Cancel online',
    text: 'Cancel from “My appointments” at any time before check-in. No phone calls needed.',
  },
  {
    icon: <StethoscopeIcon />,
    title: 'Specialists under one roof',
    text: 'Heart, skin, children’s health, ENT, women’s health, nerves, bones and general care.',
  },
];

// Where each role lands after logging in.
function homePathFor(role) {
  return role === 'doctor' ? '/doctor' : '/my-appointments';
}

const EMPTY_FORM = { name: '', email: '', password: '', phone: '' };

export default function LoginPage() {
  const { token, role, login } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // 'login' or 'register'
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Already logged in? Skip the login page.
  if (token) {
    return <Navigate to={homePathFor(role)} replace />;
  }

  // One change handler for every input: the input's "name" says which field to update.
  function handleChange(event) {
    const { name } = event.target;
    let { value } = event.target;

    // Phone is locked to digits only, and never more than 10 of them.
    // Letters, spaces, "+" etc. are removed as you type (or paste).
    if (name === 'phone') {
      let digits = value.replace(/\D/g, '');
      // A pasted "+91 98765 43210" or "098765 43210": drop the country code / leading 0.
      if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
      if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
      value = digits.slice(0, 10);
    }

    setFormData({ ...formData, [name]: value });
  }

  function switchMode(newMode) {
    setMode(newMode);
    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page
    setError('');

    // Registration needs a complete 10-digit phone number (used for SMS reminders).
    if (mode === 'register' && formData.phone.length !== 10) {
      setError('Phone number must be exactly 10 digits.');
      return;
    }

    setSubmitting(true);

    try {
      const result =
        mode === 'login'
          ? await loginUser(formData.email, formData.password)
          : await registerPatient({
              name: formData.name,
              email: formData.email,
              password: formData.password,
              phone: formData.phone,
            });

      login(result.token, result.user); // save in AuthContext + localStorage
      navigate(homePathFor(result.user.role));
    } catch (err) {
      setError(getErrorMessage(err, mode === 'login' ? 'Login failed' : 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-layout">
      <section>
        <p className="eyebrow">Outpatient appointments</p>
        <h1 className="display">
          See your doctor, <em>not</em> the waiting room.
        </h1>
        <p className="lead">
          Book a fixed time with the right specialist, walk in when it is your turn, or skip the trip
          completely with a video consultation.
        </p>

        <ul className="benefits">
          {BENEFITS.map((benefit) => (
            <li key={benefit.title} className="benefit">
              <span className="benefit-icon">{benefit.icon}</span>
              <div>
                <h3>{benefit.title}</h3>
                <p>{benefit.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel auth-card">
        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'tab active' : 'tab'}
            onClick={() => switchMode('login')}
          >
            Log in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={mode === 'register' ? 'tab active' : 'tab'}
            onClick={() => switchMode('register')}
          >
            Register as patient
          </button>
        </div>

        {/* key={mode} remounts the form when switching Login/Register, so its fade-in replays */}
        <form key={mode} onSubmit={handleSubmit} className="form fade-switch">
          <div>
            <h2>{mode === 'login' ? 'Welcome back' : 'Create a patient account'}</h2>
            <p className="muted">
              {mode === 'login'
                ? 'Patients and doctors sign in here.'
                : 'Doctor accounts are created by the clinic.'}
            </p>
          </div>

          {mode === 'register' && (
            <label className="field">
              <span>Full name</span>
              <input name="name" value={formData.name} onChange={handleChange} required placeholder="Riya Sharma" />
            </label>
          )}

          <label className="field">
            <span>Email</span>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              minLength={mode === 'register' ? 6 : undefined}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder={mode === 'register' ? 'At least 6 characters' : ''}
            />
          </label>

          {mode === 'register' && (
            <label className="field">
              <span>Phone number</span>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                inputMode="numeric"
                pattern="[0-9]{10}"
                title="Enter exactly 10 digits"
                required
                autoComplete="tel-national"
                placeholder="9876543210"
              />
              <small className={formData.phone.length === 10 ? 'field-hint ok' : 'field-hint'}>
                {formData.phone.length}/10 digits
              </small>
            </label>
          )}

          {error && <p className="alert alert-error">{error}</p>}

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>

        {mode === 'login' && (
          <p className="hint">
            Development accounts (after <code>npm run seed</code>): patient@medislot.com / Patient@123 ·
            asha.mehta@medislot.com / Doctor@123
          </p>
        )}
      </section>
    </div>
  );
}
