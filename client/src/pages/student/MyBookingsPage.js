// client/src/pages/student/MyBookingsPage.js
import React, { useState, useEffect } from 'react';
import Layout from '../../components/common/Layout';
import { bookingsAPI, slotsAPI } from '../../services/api';
import { formatAppDate } from '../../utils/date';

const statusConfig = {
  scheduled: { cls: 'badge-blue', label: 'Scheduled' },
  pending: { cls: 'badge-yellow', label: 'Pending' },
  in_progress: { cls: 'badge-purple', label: 'In Progress' },
  pending_sample: { cls: 'badge-yellow', label: 'Pending Sample' },
  completed: { cls: 'badge-green', label: 'Completed' },
  missed: { cls: 'badge-red', label: 'Missed' },
};

const formatTime = (t) => {
  if (!t) return '';
  const [h, m] = t.split(':');
  const hour = parseInt(h);
  return `${hour > 12 ? hour - 12 : hour || 12}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
};
const formatDate = (d) => formatAppDate(d, { month: 'long', day: 'numeric', year: 'numeric' });

const RescheduleModal = ({ booking, onClose, onSuccess }) => {
  const [schedules, setSchedules] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    slotsAPI.getAll().then(res => setSchedules(res.data.schedules || []))
      .catch(() => setError('Failed to load schedules.'))
      .finally(() => setLoading(false));
  }, []);

  const handleReschedule = async () => {
    if (!selectedSlot) return;
    setSubmitting(true); setError('');
    try {
      await bookingsAPI.reschedule(booking.id, { new_slot_id: selectedSlot.id, reason });
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.message || 'Reschedule failed.');
    } finally { setSubmitting(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 600 }}>
        <div className="modal-header">
          <div className="modal-title">Reschedule Booking</div>
          <button className="btn btn-icon" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="alert alert-info mb-3" style={{ fontSize: '0.8375rem' }}>
            Current slot: <strong>{formatDate(booking.test_date)} · {formatTime(booking.start_time)} – {formatTime(booking.end_time)}</strong>
          </div>
          {error && <div className="alert alert-error mb-2">{error}</div>}
          {loading ? <div style={{ textAlign: 'center', padding: '2rem' }}><span className="spinner" /></div> : (
            <>
              <div className="form-group">
                <label className="form-label">Select New Slot</label>
                {schedules.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No available slots.</p>
                ) : (
                  <div style={{ maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {schedules.flatMap(s =>
                      (s.slots || []).filter(sl => sl.status === 'available' && sl.booked_count < sl.capacity && sl.id !== booking.slot_id).map(sl => (
                        <button key={sl.id}
                          onClick={() => setSelectedSlot(sl)}
                          style={{
                            border: `2px solid ${selectedSlot?.id === sl.id ? 'var(--primary)' : 'var(--border)'}`,
                            background: selectedSlot?.id === sl.id ? 'var(--primary-light)' : 'var(--surface)',
                            borderRadius: 8, padding: '0.75rem', textAlign: 'left',
                            cursor: 'pointer', fontFamily: 'inherit',
                          }}>
                          <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{formatDate(s.test_date)}</span>
                          <span style={{ color: 'var(--text-muted)', marginLeft: 8, fontSize: '0.875rem' }}>
                            {formatTime(sl.start_time)} – {formatTime(sl.end_time)} · {sl.capacity - sl.booked_count} slots left
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
              <div className="form-group">
                <label className="form-label">Reason (optional)</label>
                <input className="form-control" placeholder="e.g. Schedule conflict" value={reason} onChange={e => setReason(e.target.value)} />
              </div>
            </>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={handleReschedule} disabled={!selectedSlot || submitting}>
            {submitting ? <><span className="spinner" />&nbsp;Rescheduling...</> : 'Confirm Reschedule'}
          </button>
        </div>
      </div>
    </div>
  );
};

const MyBookingsPage = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  const load = () => {
    setLoading(true);
    bookingsAPI.getMyBookings().then(res => setBookings(res.data.bookings || []))
      .catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const filtered = activeTab === 'all' ? bookings : bookings.filter(b => b.status === activeTab);

  const tabs = [
    { id: 'all', label: 'All' },
    { id: 'scheduled', label: 'Scheduled' },
    { id: 'pending_sample', label: 'Pending Sample' },
    { id: 'completed', label: 'Completed' },
    { id: 'missed', label: 'Missed' },
  ];

  return (
    <Layout title="My Bookings" subtitle="View and manage your drug testing appointments">
      {successMsg && <div className="alert alert-success mb-3">✅ {successMsg}</div>}

      <div className="card">
        <div className="tabs">
          {tabs.map(t => (
            <button key={t.id} className={`tab-btn ${activeTab === t.id ? 'active' : ''}`} onClick={() => setActiveTab(t.id)}>
              {t.label}
              <span style={{ marginLeft: 6, background: activeTab === t.id ? 'var(--primary)' : 'var(--border)', color: activeTab === t.id ? '#fff' : 'var(--text-muted)', borderRadius: 99, padding: '0 6px', fontSize: '0.7rem' }}>
                {t.id === 'all' ? bookings.length : bookings.filter(b => b.status === t.id).length}
              </span>
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            <p>No bookings found in this category.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Slot Position</th>
                  <th>Date</th>
                  <th>Time Slot</th>
                  <th>Status</th>
                  <th>Booked On</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(b => {
                  const s = statusConfig[b.status] || statusConfig.pending;
                  return (
                    <tr key={b.id}>
                      <td><span className="queue-number">#{b.queue_number}</span></td>
                      <td><strong>{formatDate(b.test_date)}</strong></td>
                      <td>{formatTime(b.start_time)} – {formatTime(b.end_time)}</td>
                      <td><span className={`badge ${s.cls}`}>{s.label}</span></td>
                      <td style={{ color: 'var(--text-muted)' }}>{new Date(b.booked_at).toLocaleDateString('en-PH')}</td>
                      <td>
                        {(b.status === 'missed' || b.status === 'scheduled') && (
                          <button className="btn btn-secondary btn-sm" onClick={() => setRescheduleTarget(b)}>
                            Reschedule
                          </button>
                        )}
                        {b.status === 'completed' && (
                          <span style={{ color: 'var(--secondary)', fontSize: '0.875rem', fontWeight: 600 }}>✓ Done</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rescheduleTarget && (
        <RescheduleModal
          booking={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          onSuccess={() => {
            setRescheduleTarget(null);
            setSuccessMsg('Booking rescheduled successfully!');
            load();
            setTimeout(() => setSuccessMsg(''), 4000);
          }}
        />
      )}
    </Layout>
  );
};

export default MyBookingsPage;
