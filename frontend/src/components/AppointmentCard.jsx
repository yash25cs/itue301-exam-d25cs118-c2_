// components/AppointmentCard.jsx
// A PRESENTATIONAL component: it only displays the props it receives.
// It makes no API calls – when Cancel is clicked it simply calls onCancel(appointmentNo)
// and lets the parent page decide what to do.
// Visually it is a "ticket": a stub with the day and time, then the details.

// Status -> badge colour map.
export const STATUS_COLORS = {
  booked: '#2563eb', // blue
  'checked-in': '#0d9488', // teal
  'in-consultation': '#ea580c', // orange
  completed: '#16a34a', // green
  cancelled: '#6b7280', // grey
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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
  const dateObject = new Date(date);

  return (
    <article className={status === 'cancelled' ? 'ticket is-cancelled' : 'ticket'}>
      {/* Stub: big day number, month/year and the time slot */}
      <div className="ticket-stub" aria-hidden="true">
        <span className="ticket-day">{String(dateObject.getUTCDate()).padStart(2, '0')}</span>
        <span className="ticket-month">
          {MONTHS[dateObject.getUTCMonth()]} {dateObject.getUTCFullYear()}
        </span>
        <span className="ticket-time">{timeSlot}</span>
      </div>

      <div className="ticket-body">
        <div className="ticket-top">
          <span className="appointment-no">{appointmentNo}</span>
          <div className="tag-row">
            {/* The VIDEO tag is shown only for video consultations */}
            {visitType === 'video' && <span className="tag-video">VIDEO</span>}
            {/* The badge colour comes from STATUS_COLORS through a CSS variable */}
            <span className="status-badge" style={{ '--status': badgeColor }}>
              {status}
            </span>
          </div>
        </div>

        <h3 className="ticket-doctor">{doctorName}</h3>

        <dl className="ticket-details">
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
          <div className="ticket-actions">
            <button type="button" className="btn btn-text btn-text-danger" onClick={() => onCancel(appointmentNo)}>
              Cancel appointment
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
