// pages/DoctorPanel.jsx  (route: "/doctor", doctors only, LAZY-LOADED)
// This file is imported with React.lazy() in App.jsx, so Vite builds it as a
// separate JavaScript chunk that is downloaded only when a doctor opens the page.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import {
  getDoctorAppointments,
  getErrorMessage,
  getMyDoctorProfile,
  isUnauthorized,
  updateAppointmentStatus,
  updateDoctorAvailability,
} from '../services/api.js';
import { STATUS_COLORS, formatDate } from '../components/AppointmentCard.jsx';

// The one status each status may move to (same rule the server enforces).
const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const NEXT_ACTION_LABEL = {
  'checked-in': 'Check in',
  'in-consultation': 'Start consultation',
  completed: 'Mark completed',
};

const FILTERS = ['active', 'all', 'completed', 'cancelled'];
const ACTIVE_STATUSES = ['booked', 'checked-in', 'in-consultation'];

export default function DoctorPanel() {
  const { token, user, logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null); // { type, text }
  const [busyId, setBusyId] = useState(null); // id of the item currently being updated
  const [filter, setFilter] = useState('active');

  function handleApiError(err, fallbackMessage) {
    if (isUnauthorized(err)) {
      logout();
      navigate('/', { replace: true });
      return;
    }
    setNotice({ type: 'error', text: getErrorMessage(err, fallbackMessage) });
  }

  // Load the doctor's profile and appointments together.
  useEffect(() => {
    let ignore = false;

    async function loadPanel() {
      try {
        const [profileResponse, appointmentsResponse] = await Promise.all([
          getMyDoctorProfile(token),
          getDoctorAppointments(token),
        ]);
        if (!ignore) {
          setProfile(profileResponse.data);
          setAppointments(appointmentsResponse.data);
        }
      } catch (err) {
        if (isUnauthorized(err)) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        if (!ignore) setError(getErrorMessage(err, 'Unable to load the doctor panel. Please try again.'));
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadPanel();
    return () => {
      ignore = true;
    };
    // Run once per login (token).
  }, [token]);

  async function toggleAvailability() {
    setBusyId('availability');
    setNotice(null);
    try {
      const response = await updateDoctorAvailability(token, profile._id, !profile.isAvailable);
      setProfile(response.data);
      setNotice({
        type: 'success',
        text: response.data.isAvailable
          ? 'You are now accepting new appointments.'
          : 'You are now marked unavailable. Patients cannot book you.',
      });
    } catch (err) {
      handleApiError(err, 'Could not update availability.');
    } finally {
      setBusyId(null);
    }
  }

  async function moveToNextStatus(appointment) {
    const nextStatus = NEXT_STATUS[appointment.status];
    setBusyId(appointment._id);
    setNotice(null);
    try {
      const response = await updateAppointmentStatus(token, appointment._id, nextStatus);
      // Update only the changed appointment in state.
      setAppointments((current) => current.map((item) => (item._id === appointment._id ? response.data : item)));
      setNotice({ type: 'success', text: `${appointment.appointmentNo} is now "${nextStatus}".` });
    } catch (err) {
      handleApiError(err, 'Could not update the status.');
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <div className="page-loader">Loading your schedule…</div>;
  if (error) return <p className="alert alert-error">{error}</p>;

  // Derived values for the summary tiles and the list.
  const countByStatus = (status) => appointments.filter((item) => item.status === status).length;
  const visibleAppointments = appointments.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'active') return ACTIVE_STATUSES.includes(item.status);
    return item.status === filter;
  });

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Doctor panel</h1>
          <p className="muted">
            {profile.name} · {profile.specialization} · ₹{profile.consultationFee} per consultation
          </p>
        </div>
      </header>

      {notice && <p className={notice.type === 'success' ? 'alert alert-success' : 'alert alert-error'}>{notice.text}</p>}

      <section className="card availability-card">
        <div>
          <h2 className="section-title">Availability</h2>
          <p className="muted">
            Signed in as {user?.email}. When unavailable, patients cannot book new appointments with you.
          </p>
        </div>
        <div className="availability-control">
          <span className={profile.isAvailable ? 'availability available' : 'availability unavailable'}>
            {profile.isAvailable ? 'Available' : 'Unavailable'}
          </span>
          <button
            type="button"
            className={profile.isAvailable ? 'btn btn-outline' : 'btn btn-primary'}
            onClick={toggleAvailability}
            disabled={busyId === 'availability'}
          >
            {busyId === 'availability' ? 'Saving…' : profile.isAvailable ? 'Mark unavailable' : 'Mark available'}
          </button>
        </div>
      </section>

      <section className="stat-row">
        {['booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'].map((status) => (
          <div key={status} className="card stat-tile" style={{ borderTopColor: STATUS_COLORS[status] }}>
            <span className="stat-value">{countByStatus(status)}</span>
            <span className="muted">{status}</span>
          </div>
        ))}
      </section>

      <section className="card">
        <div className="list-header">
          <h2 className="section-title">Appointments</h2>
          <div className="segmented" role="group" aria-label="Filter appointments">
            {FILTERS.map((option) => (
              <button
                type="button"
                key={option}
                className={filter === option ? 'segment active' : 'segment'}
                onClick={() => setFilter(option)}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {visibleAppointments.length === 0 ? (
          <p className="muted empty-inline">No appointments in this view.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Appointment</th>
                  <th>Patient</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Visit</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleAppointments.map((appointment) => {
                  const nextStatus = NEXT_STATUS[appointment.status];
                  return (
                    <tr key={appointment._id}>
                      <td className="mono">{appointment.appointmentNo}</td>
                      <td>{appointment.patientId?.name || '—'}</td>
                      <td>{formatDate(appointment.date)}</td>
                      <td>{appointment.timeSlot}</td>
                      <td>
                        {appointment.visitType === 'video' ? <span className="tag tag-video">VIDEO</span> : 'In-person'}
                      </td>
                      <td>
                        <span className="status-badge" style={{ backgroundColor: STATUS_COLORS[appointment.status] }}>
                          {appointment.status}
                        </span>
                      </td>
                      <td>
                        {nextStatus ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-small"
                            disabled={busyId === appointment._id}
                            onClick={() => moveToNextStatus(appointment)}
                          >
                            {busyId === appointment._id ? 'Saving…' : NEXT_ACTION_LABEL[nextStatus]}
                          </button>
                        ) : (
                          <span className="muted">No action</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
