// components/AppointmentCard.jsx
// A PRESENTATIONAL component: it only displays the props it receives.
// It makes no API calls – when Cancel is clicked it simply calls onCancel(appointmentNo)
// and lets the parent page decide what to do.

// Status -> badge colour map.
export const STATUS_COLORS = {
  booked: '#2563eb', // blue
  'checked-in': '#0d9488', // teal
  'in-consultation': '#ea580c', // orange
  completed: '#16a34a', // green
  cancelled: '#6b7280', // grey
};

// Formats a date as DD/MM/YYYY.
// Dates are stored at midnight UTC, so we read the UTC parts to avoid timezone shifts.
export function formatDate(value) {
  const date = new Date(value);
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const year = date.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel,
}) {
  const badgeColor = STATUS_COLORS[status] || '#6b7280';

  return (
    <article className="card appointment-card" style={{ borderTopColor: badgeColor }}>
      <div className="appointment-card-header">
        <span className="appointment-no">{appointmentNo}</span>
        <div className="tag-row">
          {/* The VIDEO tag is shown only for video consultations */}
          {visitType === 'video' && <span className="tag tag-video">VIDEO</span>}
          <span className="status-badge" style={{ backgroundColor: badgeColor }}>
            {status}
          </span>
        </div>
      </div>

      <h3 className="appointment-doctor">{doctorName}</h3>

      <dl className="appointment-details">
        <div>
          <dt>Date</dt>
          <dd>{formatDate(date)}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{timeSlot}</dd>
        </div>
        <div>
          <dt>Visit</dt>
          <dd>{visitType === 'video' ? 'Video call' : 'In-person'}</dd>
        </div>
        <div>
          <dt>Fee</dt>
          <dd>₹{fee}</dd>
        </div>
      </dl>

      {/* Cancel is only possible while the appointment is still "booked" */}
      {status === 'booked' && (
        <button type="button" className="btn btn-danger-outline btn-block" onClick={() => onCancel(appointmentNo)}>
          Cancel appointment
        </button>
      )}
    </article>
  );
}
