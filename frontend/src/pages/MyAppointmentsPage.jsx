// pages/MyAppointmentsPage.jsx  (route: "/my-appointments", patients only)
// Fetches the patient's appointments ONCE, then filters them in the browser.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { cancelAppointment, getErrorMessage, getMyAppointments, isUnauthorized } from '../services/api.js';
import AppointmentCard from '../components/AppointmentCard.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const STATUS_OPTIONS = ['all', 'booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'];
const VISIT_TYPE_OPTIONS = ['all', 'in-person', 'video'];

export default function MyAppointmentsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  // The three states required for API data.
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // The two client-side filters.
  const [statusFilter, setStatusFilter] = useState('all');
  const [visitTypeFilter, setVisitTypeFilter] = useState('all');

  // Cancellation flow.
  const [appointmentToCancel, setAppointmentToCancel] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [notice, setNotice] = useState(null); // { type, text }

  const [reloadCount, setReloadCount] = useState(0); // bump to re-run the effect ("Try again")

  // Fetch the appointments when the page opens (and when "Try again" is clicked).
  useEffect(() => {
    let ignore = false;

    async function loadAppointments() {
      setLoading(true);
      setError('');
      try {
        const response = await getMyAppointments(token); // sends "Authorization: Bearer <token>"
        if (!ignore) setAppointments(response.data);
      } catch (err) {
        if (isUnauthorized(err)) {
          // Token missing/expired -> log out and go back to the login page.
          logout();
          navigate('/', { replace: true });
          return;
        }
        if (!ignore) setError('Unable to load your appointments. Please try again.');
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadAppointments();
    return () => {
      ignore = true;
    };
    // Re-run only when the token changes or "Try again" is clicked.
  }, [token, reloadCount]);

  // Both filters are applied together during rendering – no extra API request.
  const visibleAppointments = appointments.filter(
    (appointment) =>
      (statusFilter === 'all' || appointment.status === statusFilter) &&
      (visitTypeFilter === 'all' || appointment.visitType === visitTypeFilter)
  );

  // AppointmentCard gives us only the appointment NUMBER ("MS...").
  // We look up the full appointment to get its MongoDB _id for the API call.
  function handleCancelClick(appointmentNo) {
    const appointment = appointments.find((item) => item.appointmentNo === appointmentNo);
    if (appointment) {
      setNotice(null);
      setAppointmentToCancel(appointment);
    }
  }

  async function confirmCancel() {
    setCancelling(true);
    try {
      const response = await cancelAppointment(token, appointmentToCancel._id);
      const updatedAppointment = response.data;

      // Replace just that one appointment in state with the server's version.
      // No need to fetch the whole list again.
      setAppointments((current) =>
        current.map((item) => (item._id === updatedAppointment._id ? updatedAppointment : item))
      );
      setNotice({ type: 'success', text: `Appointment ${updatedAppointment.appointmentNo} was cancelled.` });
    } catch (err) {
      if (isUnauthorized(err)) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setNotice({ type: 'error', text: getErrorMessage(err, 'Could not cancel the appointment.') });
    } finally {
      setCancelling(false);
      setAppointmentToCancel(null);
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Your visits</p>
          <h1>My appointments</h1>
          <p className="muted">Newest dates first. Use the filters to narrow the list.</p>
        </div>
        <Link to="/book" className="btn btn-ink">
          New appointment
        </Link>
      </header>

      <div className="toolbar">
        <label className="field field-inline">
          <span>Status</span>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            {STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option === 'all' ? 'All statuses' : option}
              </option>
            ))}
          </select>
        </label>
        <label className="field field-inline">
          <span>Visit type</span>
          <select value={visitTypeFilter} onChange={(event) => setVisitTypeFilter(event.target.value)}>
            {VISIT_TYPE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option === 'all' ? 'All visit types' : option}
              </option>
            ))}
          </select>
        </label>
        {!loading && !error && (
          <span className="toolbar-count">
            Showing {visibleAppointments.length} of {appointments.length}
          </span>
        )}
      </div>

      {notice && <p className={notice.type === 'success' ? 'alert alert-success' : 'alert alert-error'}>{notice.text}</p>}

      {loading && <div className="page-loader">Loading your appointments…</div>}

      {!loading && error && (
        <div className="alert alert-error alert-row">
          <span>{error}</span>
          <button type="button" className="btn btn-outline btn-small" onClick={() => setReloadCount(reloadCount + 1)}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && appointments.length === 0 && (
        <div className="empty-state">
          <h2>No appointments yet</h2>
          <p className="muted">When you book an appointment, its ticket will appear here.</p>
          <Link to="/book" className="btn btn-primary">
            Book your first appointment
          </Link>
        </div>
      )}

      {!loading && !error && appointments.length > 0 && visibleAppointments.length === 0 && (
        <div className="empty-state">
          <h2>No matching appointments</h2>
          <p className="muted">No appointments match the selected filters.</p>
        </div>
      )}

      {!loading && !error && visibleAppointments.length > 0 && (
        <div className="appointment-grid">
          {visibleAppointments.map((appointment) => (
            <AppointmentCard
              key={appointment._id}
              appointmentNo={appointment.appointmentNo}
              doctorName={appointment.doctorId ? appointment.doctorId.name : 'Doctor removed'}
              date={appointment.date}
              timeSlot={appointment.timeSlot}
              visitType={appointment.visitType}
              status={appointment.status}
              fee={appointment.fee}
              onCancel={handleCancelClick}
            />
          ))}
        </div>
      )}

      {appointmentToCancel && (
        <ConfirmDialog
          title="Cancel this appointment?"
          message={`Appointment ${appointmentToCancel.appointmentNo} with ${appointmentToCancel.doctorId?.name || 'the doctor'} will be cancelled. This cannot be undone.`}
          confirmLabel="Yes, cancel it"
          busy={cancelling}
          onConfirm={confirmCancel}
          onClose={() => setAppointmentToCancel(null)}
        />
      )}
    </div>
  );
}
