import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../components/common/Layout';
import { bookingsAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatAppDate, parseAppDate } from '../../utils/date';
import './StudentDashboard.css';

const statuses = {
  scheduled: { cls: 'badge-blue', label: 'Scheduled', next: 'Go to campus at your booked time and follow the testing staff’s instructions.' },
  pending: { cls: 'badge-yellow', label: 'Pending', next: 'Check your status before heading to campus.' },
  in_progress: { cls: 'badge-purple', label: 'In progress', next: 'Follow the instructions from the testing staff.' },
  pending_sample: { cls: 'badge-yellow', label: 'Pending sample', next: 'Follow staff instructions for when to return and provide your sample.' },
  completed: { cls: 'badge-green', label: 'Completed' },
  missed: { cls: 'badge-red', label: 'Missed', next: 'Choose another available slot in My Bookings.' },
};

const activeStatuses = new Set(['scheduled', 'pending', 'in_progress', 'pending_sample']);
const campusDay = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit',
});
const asCampusDate = (date) => /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00+08:00` : date;
const dayKey = (value) => {
  const date = parseAppDate(asCampusDate(value));
  return date ? campusDay.format(date) : '';
};
const formatDate = (date) => formatAppDate(asCampusDate(date), {
  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
});

const formatTime = (time) => {
  if (!time) return '';
  const [hours, minutes] = time.split(':');
  const hour = Number(hours);
  return `${hour % 12 || 12}:${minutes} ${hour >= 12 ? 'PM' : 'AM'}`;
};

const timeSlot = (booking) => `${formatTime(booking.start_time)} – ${formatTime(booking.end_time)}`;

const StatusBadge = ({ status }) => {
  const { cls, label } = statuses[status] || { cls: 'badge-gray', label: 'Unknown status' };
  return <span className={`badge ${cls}`}>{label}</span>;
};

const TrackingCode = ({ code }) => {
  const [copyResult, setCopyResult] = useState('');

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopyResult('copied');
    } catch {
      setCopyResult('failed');
    }
  };

  return (
    <aside className="student-tracking" aria-labelledby="student-tracking-title">
      <h2 id="student-tracking-title">Tracking code</h2>
      <code className="student-tracking-code">{code}</code>
      <p>Use this code on the Track page. Keep it private: it gives access to your appointments.</p>
      <button type="button" className="btn btn-secondary student-copy-code" onClick={copyCode}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="8" y="8" width="12" height="12" rx="2" />
          <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
        </svg>
        Copy code
      </button>
      <p role="status" className="student-copy-feedback">
        {copyResult === 'copied' && 'Code copied.'}
        {copyResult === 'failed' && 'Could not copy. Select and copy the code above.'}
      </p>
    </aside>
  );
};

const StudentDashboard = () => {
  const { user } = useAuth();
  const [bookings, setBookings] = useState(null);
  const [refreshCount, setRefreshCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let ignore = false;
    bookingsAPI.getMyBookings()
      .then(({ data }) => {
        if (!ignore) setBookings(data.bookings);
      })
      .catch(() => {
        if (!ignore) setLoadError(true);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => { ignore = true; };
  }, [refreshCount]);

  const refresh = () => {
    setLoading(true);
    setLoadError(false);
    setRefreshCount(count => count + 1);
  };

  const today = dayKey(new Date());
  const upcoming = bookings?.find(booking =>
    activeStatuses.has(booking.status) && dayKey(booking.test_date) >= today
  );
  const latest = bookings?.[0];
  const missed = !upcoming && latest?.status === 'missed' ? latest : null;
  const appointment = upcoming || missed;
  const history = bookings?.filter(booking => booking.id !== appointment?.id).slice(0, 5);
  const code = user?.ticket_number;

  return (
    <Layout title="My appointment" subtitle="Drug testing at ICCT Cainta">
      <div className="student-desk">
        <div className={`student-desk-top${code ? ' student-desk-with-code' : ''}`}>
          <section className="student-appointment" aria-labelledby="student-appointment-title" aria-busy={loading}>
            <header className="student-appointment-header">
              <h2 id="student-appointment-title">
                {upcoming ? 'Current appointment' : missed ? 'Missed appointment' : 'Appointment details'}
              </h2>
              {appointment && <StatusBadge status={appointment.status} />}
            </header>
            <div className="student-appointment-body">
              {loadError && (
                <p className="student-appointment-error" role="alert">
                  {bookings ? 'Could not refresh. Showing your last loaded appointments.' : 'Could not load your appointments.'}
                </p>
              )}
              {!bookings ? (
                loading ? <p role="status">Loading your appointments…</p> :
                  <button type="button" className="btn btn-primary" onClick={refresh}>Try again</button>
              ) : appointment ? (
                <>
                  <p className="student-appointment-date">{formatDate(appointment.test_date)}</p>
                  <dl className="student-appointment-details">
                    <div><dt>Time slot</dt><dd>{timeSlot(appointment)}</dd></div>
                    <div><dt>Position in this slot</dt><dd>#{appointment.queue_number}</dd></div>
                  </dl>
                  {!loadError && <p className="student-next-step">{statuses[appointment.status].next}</p>}
                  <div className="student-appointment-actions">
                    {(missed || appointment.status === 'scheduled') && (
                      <Link to="/student/bookings" className="btn btn-primary">
                        {missed ? 'Reschedule in My Bookings' : 'Manage booking'}
                      </Link>
                    )}
                    <button type="button" className="btn btn-secondary" onClick={refresh} disabled={loading}>
                      {loading ? 'Refreshing…' : 'Refresh status'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="student-appointment-date">No upcoming appointment</p>
                  {!loadError && <p className="student-next-step">Choose a date and time for your next test.</p>}
                  <div className="student-appointment-actions">
                    <Link to="/student/book" className="btn btn-primary">Book a slot</Link>
                    {loadError && <button type="button" className="btn btn-secondary" onClick={refresh}>Try again</button>}
                  </div>
                </>
              )}
            </div>
          </section>
          {code && <TrackingCode key={code} code={code} />}
        </div>

        {bookings && (
          <section className="student-history" aria-labelledby="student-history-title">
            <header className="student-history-header">
              <h2 id="student-history-title">Recent bookings</h2>
              <Link to="/student/bookings">View all bookings</Link>
            </header>
            {history.length > 0 ? (
              <ul className="student-history-list">
                {history.map(booking => (
                  <li key={booking.id}>
                    <div>
                      <p className="student-history-date">{formatDate(booking.test_date)}</p>
                      <p>{timeSlot(booking)} · Slot position #{booking.queue_number}</p>
                    </div>
                    <StatusBadge status={booking.status} />
                  </li>
                ))}
              </ul>
            ) : <p>No other bookings to show.</p>}
          </section>
        )}
      </div>
    </Layout>
  );
};

export default StudentDashboard;
