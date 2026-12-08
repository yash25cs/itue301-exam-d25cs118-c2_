// pages/BookAppointmentPage.jsx  (route: "/book", patients only)
// A controlled form: every input's value comes from React state and every
// keystroke/click updates that state.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { bookAppointment, getDoctors, getErrorMessage, isUnauthorized } from '../services/api.js';

const TIME_SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];

const EMPTY_FORM = { doctorId: '', date: '', timeSlot: '', visitType: 'in-person' };

// Today's date as YYYY-MM-DD in the user's local time – used as the date picker's minimum.
function todayAsInputValue() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [doctorsError, setDoctorsError] = useState('');

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null); // { type: 'success' | 'error', text }

  // Load the doctor list once when the page opens.
  useEffect(() => {
    let ignore = false; // prevents setting state after the page is left

    async function loadDoctors() {
      try {
        const response = await getDoctors();
        if (!ignore) setDoctors(response.data);
      } catch (err) {
        if (!ignore) setDoctorsError(getErrorMessage(err, 'Unable to load doctors. Please try again.'));
      } finally {
        if (!ignore) setDoctorsLoading(false);
      }
    }

    loadDoctors();
    return () => {
      ignore = true;
    };
  }, []);

  // ----- Values DERIVED during rendering (not stored in state) -----
  const selectedDoctor = doctors.find((doctor) => doctor._id === formData.doctorId);
  // In-person = full fee, video = 80% rounded to the nearest rupee.
  const payableFee = selectedDoctor
    ? formData.visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : 0;

  function updateField(name, value) {
    setFormData({ ...formData, [name]: value });
    setResult(null);
  }

  function handleChange(event) {
    updateField(event.target.name, event.target.value);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!formData.doctorId || !formData.date || !formData.timeSlot) {
      setResult({ type: 'error', text: 'Please choose a doctor, a date and a time slot.' });
      return;
    }

    setSubmitting(true);
    setResult(null);

    try {
      // Note: no fee is sent – the server calculates it.
      const response = await bookAppointment(token, formData);
      setResult({
        type: 'success',
        text: `Appointment booked! Your appointment number is ${response.data.appointmentNo}.`,
      });
      setFormData({ ...formData, timeSlot: '' }); // the slot just booked is no longer free
    } catch (err) {
      if (isUnauthorized(err)) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setResult({ type: 'error', text: getErrorMessage(err, 'Booking failed. Please try again.') });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Book an appointment</h1>
          <p className="muted">Choose a doctor, date and time. Video consultations cost 20% less.</p>
        </div>
      </header>

      {doctorsLoading && <div className="page-loader">Loading doctors…</div>}
      {doctorsError && <p className="alert alert-error">{doctorsError}</p>}

      {!doctorsLoading && !doctorsError && (
        <div className="booking-layout">
          {/* Doctor directory – clicking an available doctor selects them */}
          <section>
            <h2 className="section-title">Our doctors</h2>
            <div className="doctor-grid">
              {doctors.map((doctor) => (
                <button
                  type="button"
                  key={doctor._id}
                  className={`card doctor-card${formData.doctorId === doctor._id ? ' selected' : ''}`}
                  disabled={!doctor.isAvailable}
                  onClick={() => updateField('doctorId', doctor._id)}
                >
                  <span className={doctor.isAvailable ? 'availability available' : 'availability unavailable'}>
                    {doctor.isAvailable ? 'Available' : 'Unavailable'}
                  </span>
                  <strong>{doctor.name}</strong>
                  <span className="muted">{doctor.specialization}</span>
                  <span className="doctor-fee">₹{doctor.consultationFee}</span>
                </button>
              ))}
            </div>
          </section>

          <form className="card form booking-form" onSubmit={handleSubmit}>
            <h2 className="section-title">Appointment details</h2>

            <label className="field">
              <span>Doctor</span>
              <select name="doctorId" value={formData.doctorId} onChange={handleChange} required>
                <option value="">Select a doctor</option>
                {doctors.map((doctor) => (
                  <option key={doctor._id} value={doctor._id} disabled={!doctor.isAvailable}>
                    {doctor.name} – {doctor.specialization}
                    {doctor.isAvailable ? '' : ' (unavailable)'}
                  </option>
                ))}
              </select>
            </label>

            {selectedDoctor && (
              <div className="doctor-summary">
                <div>
                  <span className="muted">Specialization</span>
                  <strong>{selectedDoctor.specialization}</strong>
                </div>
                <div>
                  <span className="muted">Consultation fee</span>
                  <strong>₹{selectedDoctor.consultationFee}</strong>
                </div>
              </div>
            )}

            <label className="field">
              <span>Date</span>
              <input type="date" name="date" value={formData.date} min={todayAsInputValue()} onChange={handleChange} required />
            </label>

            <fieldset className="field">
              <legend>Time slot</legend>
              <div className="slot-grid">
                {TIME_SLOTS.map((slot) => (
                  <button
                    type="button"
                    key={slot}
                    className={formData.timeSlot === slot ? 'slot selected' : 'slot'}
                    aria-pressed={formData.timeSlot === slot}
                    onClick={() => updateField('timeSlot', slot)}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="field">
              <legend>Visit type</legend>
              <div className="radio-row">
                <label className={formData.visitType === 'in-person' ? 'radio-card selected' : 'radio-card'}>
                  <input
                    type="radio"
                    name="visitType"
                    value="in-person"
                    checked={formData.visitType === 'in-person'}
                    onChange={handleChange}
                  />
                  In-person
                </label>
                <label className={formData.visitType === 'video' ? 'radio-card selected' : 'radio-card'}>
                  <input
                    type="radio"
                    name="visitType"
                    value="video"
                    checked={formData.visitType === 'video'}
                    onChange={handleChange}
                  />
                  Video (80% fee)
                </label>
              </div>
            </fieldset>

            <div className="fee-box">
              <span>Payable fee</span>
              <strong>{selectedDoctor ? `₹${payableFee}` : '—'}</strong>
            </div>

            {result && (
              <p className={result.type === 'success' ? 'alert alert-success' : 'alert alert-error'}>
                {result.text}{' '}
                {result.type === 'success' && <Link to="/my-appointments">View my appointments</Link>}
              </p>
            )}

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? 'Booking…' : 'Book appointment'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
