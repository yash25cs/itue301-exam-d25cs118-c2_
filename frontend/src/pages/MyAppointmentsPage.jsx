// pages/MyAppointmentsPage.jsx  (route: "/my-appointments", patients only)
// Fetches the patient's appointments ONCE, then filters them in the browser.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { cancelAppointment, getErrorMessage, getMyAppointments, isUnauthorized } from '../services/api.js';
import AppointmentCard, { STATUS_COLORS } from '../components/AppointmentCard.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const STATUS_OPTIONS = ['all', 'booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'];
const VISIT_TYPE_OPTIONS = ['all', 'in-person', 'video'];

// Statuses of a visit that has not finished yet.
const ACTIVE_STATUSES = ['booked', 'checked-in', 'in-consultation'];
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// Today at midnight UTC – the same format the server stores dates in.
function todayUtc() {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}

// Sort helper: earliest date first, then earliest time slot.
function bySoonest(a, b) {
  return new Date(a.date) - new Date(b.date) || a.timeSlot.localeCompare(b.timeSlot);
}

// "Today", "Tomorrow" or "In 5 days".
function relativeDay(value) {
  const days = Math.round((new Date(value).getTime() - todayUtc()) / ONE_DAY_MS);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

// e.g. "Thursday, 17 December 2026"
function longDate(value) {
  return new Date(value).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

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

  // The visible list is split into two sections:
  // upcoming (not finished yet, soonest first) and history (completed/cancelled, newest first).
  const upcomingList = visibleAppointments.filter((item) => ACTIVE_STATUSES.includes(item.status)).sort(bySoonest);
  const historyList = visibleAppointments.filter((item) => !ACTIVE_STATUSES.includes(item.status));

  // Overview numbers – always from ALL appointments, not the filtered list.
  const upcomingAll = appointments
    .filter((item) => ACTIVE_STATUSES.includes(item.status) && new Date(item.date).getTime() >= todayUtc())
    .sort(bySoonest);
  const nextVisit = upcomingAll[0];
  const completedAll = appointments.filter((item) => item.status === 'completed');
  const doctorsSeen = new Set(completedAll.map((item) => item.doctorId?._id).filter(Boolean)).size;
  const completedFees = completedAll.reduce((total, item) => total + item.fee, 0);

  // Renders one section's tickets (keeps the props exactly as AppointmentCard expects).
  function renderCards(list) {
    return (
      <div className="appointment-grid">
        {list.map((appointment) => (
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
    );
  }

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
          <p className="muted">Upcoming visits first, then your history. Use the filters to narrow the list.</p>
        </div>
        <Link to="/book" className="btn btn-ink">
          New appointment
        </Link>
      </header>

      {/* Overview: next visit + a few numbers (only once there is something to show) */}
      {!loading && !error && appointments.length > 0 && (
        <section className="overview">
          {nextVisit ? (
            <article className="next-visit">
              <div className="next-visit-top">
                <span className="next-visit-label">Your next visit</span>
                <span className="next-visit-when">{relativeDay(nextVisit.date)}</span>
              </div>
              <h2>{nextVisit.doctorId?.name || 'Doctor removed'}</h2>
              <p className="next-visit-specialty">{nextVisit.doctorId?.specialization}</p>

              <div className="next-visit-meta">
                <div>
                  <span>Date</span>
                  <strong>{longDate(nextVisit.date)}</strong>
                </div>
                <div>
                  <span>Time</span>
                  <strong className="mono">{nextVisit.timeSlot}</strong>
                </div>
                <div>
                  <span>Visit</span>
                  <strong>{nextVisit.visitType === 'video' ? 'Video call' : 'In-person'}</strong>
                </div>
              </div>

              <div className="next-visit-foot">
                <span className="status-badge" style={{ '--status': STATUS_COLORS[nextVisit.status] }}>
                  {nextVisit.status}
                </span>
                <p>
                  {nextVisit.visitType === 'video'
                    ? `Keep your phone or laptop ready a few minutes before ${nextVisit.timeSlot}.`
                    : `Arrive a few minutes early and show ${nextVisit.appointmentNo} at reception.`}
                </p>
              </div>
            </article>
          ) : (
            <article className="next-visit next-visit-empty">
              <span className="next-visit-label">Your next visit</span>
              <h2>Nothing booked right now</h2>
              <p className="next-visit-specialty">Pick a doctor and a time that suits you.</p>
              <Link to="/book" className="btn btn-primary">
                Book an appointment
              </Link>
            </article>
          )}

          <dl className="stat-sheet">
            <div>
              <dt>Upcoming visits</dt>
              <dd>{upcomingAll.length}</dd>
            </div>
            <div>
              <dt>Completed visits</dt>
              <dd>{completedAll.length}</dd>
            </div>
            <div>
              <dt>Doctors seen</dt>
              <dd>{doctorsSeen}</dd>
            </div>
            <div>
              <dt>Fees for completed visits</dt>
              <dd>₹{completedFees.toLocaleString('en-IN')}</dd>
            </div>
          </dl>
        </section>
      )}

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

      {!loading && !error && upcomingList.length > 0 && (
        <section className="list-section">
          <h2 className="section-title">
            Upcoming <span className="section-count">{upcomingList.length}</span>
          </h2>
          {renderCards(upcomingList)}
        </section>
      )}

      {!loading && !error && historyList.length > 0 && (
        <section className="list-section">
          <h2 className="section-title">
            History <span className="section-count">{historyList.length}</span>
          </h2>
          {renderCards(historyList)}
        </section>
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
