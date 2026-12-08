// pages/BookAppointmentPage.jsx  (route: "/book", patients only)
// A controlled form: every input's value comes from React state and every
// change updates that state. Doctor, time slot and visit type are radio inputs,
// the date is a date picker – all four are read from the single `formData` object.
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

// "2026-12-20" (date input value) -> "20/12/2026" for the summary slip.
function inputDateToDisplay(value) {
  if (!value) return '—';
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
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
  const consultationFee = selectedDoctor ? selectedDoctor.consultationFee : 0;
  // In-person = full fee, video = 80% rounded to the nearest rupee.
  const payableFee = formData.visitType === 'video' ? Math.round(consultationFee * 0.8) : consultationFee;

  // One change handler for every input; the input's "name" says which field it is.
  function handleChange(event) {
    setFormData({ ...formData, [event.target.name]: event.target.value });
    setResult(null);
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
        text: `Booked. Your appointment number is ${response.data.appointmentNo}.`,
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
      <header className="page-head">
        <div>
          <p className="eyebrow">New appointment</p>
          <h1>Book a consultation</h1>
          <p className="muted">Three steps. The fee on the slip updates as you choose.</p>
        </div>
      </header>

      {doctorsLoading && <div className="page-loader">Loading doctors…</div>}
      {doctorsError && <p className="alert alert-error">{doctorsError}</p>}

      {!doctorsLoading && !doctorsError && (
        <form className="booking-layout" onSubmit={handleSubmit}>
          <div className="steps">
            {/* Step 1: doctor (radio inputs shown as a list) */}
            <fieldset className="step">
              <legend className="step-head">
                <span className="step-no">01</span>
                <h2>Choose a doctor</h2>
              </legend>
              <div className="panel doctor-list">
                {doctors.map((doctor) => {
                  const isSelected = formData.doctorId === doctor._id;
                  const rowClass = `doctor-row${isSelected ? ' selected' : ''}${doctor.isAvailable ? '' : ' disabled'}`;
                  return (
                    <label key={doctor._id} className={rowClass}>
                      <input
                        type="radio"
                        name="doctorId"
                        value={doctor._id}
                        checked={isSelected}
                        disabled={!doctor.isAvailable}
                        onChange={handleChange}
                      />
                      <span>
                        <span className="doctor-name">{doctor.name}</span>
                        <span className="doctor-speciality">{doctor.specialization}</span>
                      </span>
                      <span className={doctor.isAvailable ? 'availability available' : 'availability unavailable'}>
                        {doctor.isAvailable ? 'Available' : 'Unavailable'}
                      </span>
                      <span className="doctor-fee">₹{doctor.consultationFee}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Step 2: date and time slot */}
            <fieldset className="step">
              <legend className="step-head">
                <span className="step-no">02</span>
                <h2>Pick a date and time</h2>
              </legend>
              <div className="form">
                <label className="field date-input">
                  <span>Date</span>
                  <input
                    type="date"
                    name="date"
                    value={formData.date}
                    min={todayAsInputValue()}
                    onChange={handleChange}
                    required
                  />
                </label>
                <div className="slot-grid" role="radiogroup" aria-label="Time slot">
                  {TIME_SLOTS.map((slot) => (
                    <label key={slot} className="slot">
                      <input
                        type="radio"
                        name="timeSlot"
                        value={slot}
                        checked={formData.timeSlot === slot}
                        onChange={handleChange}
                      />
                      <span>{slot}</span>
                    </label>
                  ))}
                </div>
              </div>
            </fieldset>

            {/* Step 3: visit type */}
            <fieldset className="step">
              <legend className="step-head">
                <span className="step-no">03</span>
                <h2>How will you attend?</h2>
              </legend>
              <div className="radio-row">
                <label>
                  <input
                    type="radio"
                    name="visitType"
                    value="in-person"
                    checked={formData.visitType === 'in-person'}
                    onChange={handleChange}
                  />
                  <span>
                    <strong>In-person</strong>
                    <small>Visit the clinic · full fee</small>
                  </span>
                </label>
                <label>
                  <input
                    type="radio"
                    name="visitType"
                    value="video"
                    checked={formData.visitType === 'video'}
                    onChange={handleChange}
                  />
                  <span>
                    <strong>Video call</strong>
                    <small>From home · 80% of the fee</small>
                  </span>
                </label>
              </div>
            </fieldset>
          </div>

          {/* Summary slip: everything here is derived from formData + selectedDoctor */}
          <aside className="panel slip">
            <p className="eyebrow">Appointment slip</p>
            <h2 className="slip-title">{selectedDoctor ? selectedDoctor.name : 'No doctor chosen'}</h2>

            <dl className="slip-lines">
              <div>
                <dt>Speciality</dt>
                <dd>{selectedDoctor ? selectedDoctor.specialization : '—'}</dd>
              </div>
              <div>
                <dt>Date</dt>
                <dd>{inputDateToDisplay(formData.date)}</dd>
              </div>
              <div>
                <dt>Time</dt>
                <dd>{formData.timeSlot || '—'}</dd>
              </div>
              <div>
                <dt>Visit</dt>
                <dd>{formData.visitType === 'video' ? 'Video call' : 'In-person'}</dd>
              </div>
            </dl>

            <div className="leader">
              <span>Consultation fee</span>
              <span>{selectedDoctor ? `₹${consultationFee}` : '—'}</span>
            </div>
            {formData.visitType === 'video' && selectedDoctor && (
              <div className="leader">
                <span>Video (pay 80%)</span>
                <span>−₹{consultationFee - payableFee}</span>
              </div>
            )}

            <div className="slip-total">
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
          </aside>
        </form>
      )}
    </div>
  );
}
