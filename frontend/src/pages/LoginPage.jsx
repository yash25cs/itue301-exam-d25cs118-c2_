// pages/LoginPage.jsx  (route: "/")
// Login for everyone, plus a registration form that always creates a PATIENT account.
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { loginUser, registerPatient, getErrorMessage } from '../services/api.js';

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
      <section className="auth-intro">
        <span className="brand-mark brand-mark-large" aria-hidden="true">+</span>
        <h1>
          Medi<strong>Slot</strong>
        </h1>
        <p className="lead">Book clinic appointments in under a minute.</p>
        <ul className="feature-list">
          <li>See doctors, specializations and fees</li>
          <li>Pick an open time slot, in person or by video</li>
          <li>Track and cancel your appointments anytime</li>
        </ul>
      </section>

      <section className="card auth-card">
        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'tab active' : 'tab'}
            onClick={() => switchMode('login')}
          >
            Login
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
            {submitting ? 'Please wait…' : mode === 'login' ? 'Login' : 'Create patient account'}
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
