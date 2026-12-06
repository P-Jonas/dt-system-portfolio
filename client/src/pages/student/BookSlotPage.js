// client/src/pages/student/BookSlotPage.js
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../components/common/Layout';
import { slotsAPI, bookingsAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatAppDate } from '../../utils/date';

const formatTime = (t) => {
  if (!t) return '';
  const [h, m] = t.split(':');
  const hour = parseInt(h);
  return `${hour > 12 ? hour - 12 : hour || 12}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
};

const formatDateLabel = (dateStr) => {
  if (!dateStr) return '';
  return formatAppDate(dateStr, {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
};

const BookSlotPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [schedules, setSchedules] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => () => window.clearTimeout(copyTimerRef.current), []);

  useEffect(() => {
    slotsAPI.getAll().then(res => {
      setSchedules(res.data.schedules || []);
    }).catch(() => setError('Failed to load schedules.'))
      .finally(() => setLoading(false));
  }, []);

  const selectedSchedule = schedules.find(s => s.test_date === selectedDate);

  const handleBook = async () => {
    if (!selectedSlot) return;
    setBooking(true); setError('');
    try {
      const res = await bookingsAPI.book({ slot_id: selectedSlot.id });
      setSuccess(res.data.booking);
    } catch (err) {
      setError(err.response?.data?.message || 'Booking failed. Please try again.');
    } finally { setBooking(false); }
  };

  const utilPct = (slot) => Math.round((slot.booked_count / slot.capacity) * 100);
  const isAvailable = (slot) => slot.status === 'available' && slot.booked_count < slot.capacity;

  const copyQueueNumber = async () => {
    if (!user?.ticket_number) return;
    await navigator.clipboard.writeText(user.ticket_number);
    setCopied(true);
    window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  if (success) {
    return (
      <Layout title="Booking Confirmed!" subtitle="Your slot has been reserved">
        <div style={{ maxWidth: 540, margin: '0 auto' }}>
          <div className="booking-card mb-3">
            <p style={{ fontSize: '0.8rem', opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
              Your Queue Number
            </p>
            <div className="queue-num">{user?.ticket_number}</div>
            <p style={{ marginTop: '0.5rem', maxWidth: 440, lineHeight: 1.6, opacity: 0.85 }}>
              This is your number for today&apos;s queue. Save it - you&apos;ll also use it to check your status or log back in later.
            </p>
            <button className="btn btn-accent btn-sm" type="button" style={{ marginTop: '1rem' }} onClick={copyQueueNumber}>
              {copied ? '✓ Copied!' : 'Copy Queue Number'}
            </button>
            <div className="date-time">{formatDateLabel(success.test_date)}</div>
            <div className="info-row">
              <div className="info-item"><label>Time Slot</label><p>{formatTime(success.start_time)} – {formatTime(success.end_time)}</p></div>
              <div className="info-item"><label>Slot Position</label><p>#{success.queue_number}</p></div>
              <div className="info-item"><label>Status</label><p>Scheduled ✓</p></div>
            </div>
          </div>
          <div className="alert alert-success mb-3">
            ✅ Your drug testing appointment has been successfully booked. Please arrive on time.
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button className="btn btn-primary" onClick={() => navigate('/student')}>Go to Dashboard</button>
            <button className="btn btn-secondary" onClick={() => navigate('/student/bookings')}>View My Bookings</button>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Book a Time Slot" subtitle="Select your preferred date and time for drug testing">
      {error && <div className="alert alert-error mb-3">{error}</div>}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem' }}><span className="spinner" /></div>
      ) : schedules.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            <p>No available schedules at the moment.</p>
            <p style={{ fontSize: '0.8rem', marginTop: 8 }}>Please check back later or contact the admin.</p>
          </div>
        </div>
      ) : (
        <div className="grid-2" style={{ alignItems: 'flex-start' }}>
          {/* Step 1: Pick date */}
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Step 1 — Choose a Date</div>
                <div className="card-subtitle">{schedules.length} available date(s)</div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
              {schedules.map(s => (
                <button
                  key={s.id}
                  onClick={() => { setSelectedDate(s.test_date); setSelectedSlot(null); }}
                  style={{
                    border: `2px solid ${selectedDate === s.test_date ? 'var(--primary)' : 'var(--border)'}`,
                    background: selectedDate === s.test_date ? 'var(--primary-light)' : 'var(--surface)',
                    borderRadius: 10, padding: '0.875rem 1rem', textAlign: 'left',
                    cursor: 'pointer', transition: 'all 0.15s', fontFamily: 'inherit',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <p style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--text-primary)' }}>
                        {formatDateLabel(s.test_date)}
                      </p>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 3 }}>
                        {s.total_slots} slot(s) · {s.available_slots} available
                      </p>
                    </div>
                    {selectedDate === s.test_date && (
                      <svg style={{ width: 20, height: 20, color: 'var(--primary)', flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Step 2: Pick slot + confirm */}
          <div>
            <div className="card mb-3">
              <div className="card-header">
                <div>
                  <div className="card-title">Step 2 — Choose a Time Slot</div>
                  <div className="card-subtitle">
                    {selectedDate ? formatDateLabel(selectedDate) : 'Select a date first'}
                  </div>
                </div>
              </div>

              {!selectedDate ? (
                <div className="empty-state" style={{ padding: '2rem' }}>
                  <p>← Please select a date on the left</p>
                </div>
              ) : (
                <div className="slots-grid">
                  {(selectedSchedule?.slots || []).map(slot => {
                    const available = isAvailable(slot);
                    const pct = utilPct(slot);
                    const isSelected = selectedSlot?.id === slot.id;
                    return (
                      <div
                        key={slot.id}
                        className={`slot-card ${isSelected ? 'slot-selected' : ''} ${!available ? (slot.status === 'full' || slot.booked_count >= slot.capacity ? 'slot-full' : 'slot-closed') : ''}`}
                        onClick={() => available && setSelectedSlot(slot)}
                      >
                        <div className="slot-time">{formatTime(slot.start_time)}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                          to {formatTime(slot.end_time)}
                        </div>
                        <div className="slot-capacity-bar">
                          <div className="slot-capacity-fill" style={{ width: `${pct}%`, background: pct >= 90 ? 'var(--danger)' : pct >= 70 ? 'var(--warning)' : 'var(--primary)' }} />
                        </div>
                        <div className="slot-capacity-text">
                          {slot.booked_count}/{slot.capacity} booked
                        </div>
                        {!available && (
                          <span className="badge badge-red" style={{ marginTop: 8, fontSize: '0.7rem' }}>
                            {slot.status === 'cancelled' ? 'Cancelled' : 'Full'}
                          </span>
                        )}
                        {available && isSelected && (
                          <span className="badge badge-blue" style={{ marginTop: 8, fontSize: '0.7rem' }}>Selected ✓</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 3: Confirm */}
            {selectedSlot && (
              <div className="card">
                <div className="card-title mb-2">Step 3 — Confirm Booking</div>
                <div style={{ background: 'var(--bg)', borderRadius: 8, padding: '1rem', marginBottom: '1rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.875rem' }}>
                    <div><span style={{ color: 'var(--text-muted)' }}>Date:</span> <strong>{formatDateLabel(selectedDate)}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)' }}>Time:</span> <strong>{formatTime(selectedSlot.start_time)} – {formatTime(selectedSlot.end_time)}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)' }}>Slots Left:</span> <strong>{selectedSlot.capacity - selectedSlot.booked_count}</strong></div>
                  </div>
                </div>
                <div className="alert alert-info mb-2" style={{ fontSize: '0.8375rem' }}>
                  ℹ️ Please arrive on time. Missing your slot will require you to reschedule.
                </div>
                <button className="btn btn-primary btn-lg" style={{ width: '100%' }} onClick={handleBook} disabled={booking}>
                  {booking ? <><span className="spinner" />&nbsp;Booking...</> : 'Confirm Booking'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
};

export default BookSlotPage;
