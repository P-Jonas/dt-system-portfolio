// client/src/pages/staff/StaffDashboard.js
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Layout from '../../components/common/Layout';
import { bookingsAPI, queueAPI } from '../../services/api';
import './StaffDashboard.css';

const statusConfig = {
  scheduled: { cls: 'badge-blue', label: 'Waiting' },
  in_progress: { cls: 'badge-purple', label: 'In Progress' },
  pending_sample: { cls: 'badge-yellow', label: 'Pending Sample' },
  completed: { cls: 'badge-green', label: 'Completed' },
  missed: { cls: 'badge-red', label: 'Missed' },
  pending: { cls: 'badge-yellow', label: 'Pending' },
};

const formatTime = (t) => {
  if (!t) return '';
  const [h, m] = t.split(':');
  const hour = parseInt(h, 10);
  return `${hour > 12 ? hour - 12 : hour || 12}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
};

const ConfirmModal = ({ message, onConfirm, onCancel }) => (
  <div className="modal-overlay" onClick={onCancel}>
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="staff-confirm-title" onClick={e => e.stopPropagation()} style={{ maxWidth: 380 }}>
      <div className="modal-header"><div className="modal-title" id="staff-confirm-title">Confirm action</div></div>
      <div className="modal-body"><p>{message}</p></div>
      <div className="modal-footer">
        <button className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" onClick={onConfirm}>Confirm</button>
      </div>
    </div>
  </div>
);

const StaffDashboard = () => {
  const [queue, setQueue] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState({});
  const [confirm, setConfirm] = useState(null);
  const [filter, setFilter] = useState('all');
  const [lastRefresh, setLastRefresh] = useState(null);
  const [refreshError, setRefreshError] = useState(false);
  const [actionError, setActionError] = useState('');
  const requestId = useRef(0);
  const actionInFlight = useRef(false);
  const busy = Object.values(actionLoading).some(Boolean);
  const actionsDisabled = busy || refreshError;

  const load = useCallback(() => {
    const id = ++requestId.current;
    return Promise.all([
      bookingsAPI.getToday(),
      queueAPI.getStats(),
    ]).then(([qRes, sRes]) => {
      if (id !== requestId.current) return;
      setQueue(qRes.data.bookings || []);
      setStats(sRes.data.stats || {});
      setLastRefresh(new Date());
      setRefreshError(false);
    }).catch(() => {
      if (id === requestId.current) setRefreshError(true);
    }).finally(() => {
      if (id === requestId.current) setLoading(false);
    });
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(() => {
      if (!actionInFlight.current) load();
    }, 30000);
    return () => {
      clearInterval(interval);
      requestId.current++;
    };
  }, [load]);

  const doAction = async (bookingId, action) => {
    if (actionInFlight.current || refreshError) return;
    actionInFlight.current = true;
    setConfirm(null);
    setActionError('');
    setActionLoading({ [bookingId]: action });
    try {
      if (action === 'start') await queueAPI.start(bookingId);
      else if (action === 'complete') await queueAPI.complete(bookingId);
      else if (action === 'pending_sample') await queueAPI.pendingSample(bookingId);
      else if (action === 'miss') await queueAPI.miss(bookingId);
      await load();
    } catch (err) {
      setActionError(err.response?.data?.message || 'Could not update the booking. Please try again.');
    } finally {
      actionInFlight.current = false;
      setActionLoading({});
    }
  };

  const filtered = filter === 'all' ? queue : queue.filter(b => b.status === filter);
  const currentInProgress = queue.filter(b => b.status === 'in_progress');
  // The API orders bookings by slot start, then by position within the slot.
  const nextWaiting = queue.find(b => b.status === 'scheduled');
  const pendingSamples = queue.filter(b => b.status === 'pending_sample');

  const renderStudent = (booking, actions) => (
    <li key={booking.id} className="staff-service-row">
      <div>
        <strong>{booking.full_name}</strong>
        <p>{formatTime(booking.start_time)} - {formatTime(booking.end_time)} · Position #{booking.queue_number}</p>
        {booking.sid && <p>{booking.sid}</p>}
      </div>
      <div className="staff-service-actions">{actions}</div>
    </li>
  );

  const slotGroups = filtered.reduce((acc, b) => {
    const key = `${b.start_time}-${b.end_time}`;
    if (!acc[key]) acc[key] = { start: b.start_time, end: b.end_time, items: [] };
    acc[key].items.push(b);
    return acc;
  }, {});

  const confirmAction = (message, bookingId, action) => {
    setConfirm({ message, onConfirm: () => doAction(bookingId, action) });
  };

  return (
    <Layout title="Queue Dashboard" subtitle={`Today's drug testing queue - ${new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}`}>
      <div className="staff-desk">
        <div className="staff-refresh">
          <p>{lastRefresh ? `Last updated: ${lastRefresh.toLocaleTimeString('en-PH')}` : 'Queue not yet loaded'}</p>
          <button className="btn btn-secondary" type="button" onClick={load} disabled={busy}>Refresh queue</button>
        </div>
        {refreshError && (
          <p className="alert alert-error" role="alert">
            {lastRefresh ? 'Could not refresh the queue. Showing the last loaded list. Refresh before changing a booking.' : 'Could not load today’s queue. Try refreshing.'}
          </p>
        )}
        {actionError && <p className="alert alert-error" role="alert">{actionError}</p>}

        {!lastRefresh ? (
          loading && <p role="status">Loading today’s queue…</p>
        ) : (
          <>
            <div className="staff-service-grid">
              <section aria-labelledby="staff-serving">
                <h2 id="staff-serving">Currently serving</h2>
                {currentInProgress.length ? (
                  <ul>{currentInProgress.map(b => renderStudent(b, <>
                    <button className="btn btn-success" disabled={actionsDisabled}
                      onClick={() => confirmAction(`Mark ${b.full_name} as completed?`, b.id, 'complete')}>Complete</button>
                    <button className="btn btn-secondary" disabled={actionsDisabled}
                      onClick={() => confirmAction(`Move ${b.full_name} to Pending Sample?`, b.id, 'pending_sample')}>Pending sample</button>
                  </>))}</ul>
                ) : <p>No student currently being served.</p>}
              </section>

              <section aria-labelledby="staff-next">
                <h2 id="staff-next">Next in queue</h2>
                {nextWaiting ? (
                  <ul>{renderStudent(nextWaiting, (
                    <button className="btn btn-primary" disabled={actionsDisabled || currentInProgress.length > 0}
                      onClick={() => confirmAction(`Call ${nextWaiting.full_name} for testing?`, nextWaiting.id, 'start')}>Call next</button>
                  ))}</ul>
                ) : <p>No students waiting.</p>}
              </section>
            </div>

            <section className="staff-pending" aria-labelledby="staff-pending">
              <h2 id="staff-pending">Pending samples <span className="badge badge-yellow">{pendingSamples.length}</span></h2>
              {pendingSamples.length ? (
                <ul>{pendingSamples.map(b => renderStudent(b, (
                  <button className="btn btn-secondary" disabled={actionsDisabled || currentInProgress.length > 0}
                    onClick={() => confirmAction(`Resume testing for ${b.full_name}?`, b.id, 'start')}>Resume</button>
                )))}</ul>
              ) : <p>No students waiting to provide a sample.</p>}
            </section>

            <dl className="staff-counts" aria-label="Today's queue totals">
              {[['Waiting', 'waiting'], ['In progress', 'in_progress'], ['Pending sample', 'pending_sample'],
                ['Completed', 'completed'], ['Missed', 'missed'], ['Total today', 'total']].map(([label, key]) => (
                <div key={key}><dt>{label}</dt><dd>{stats[key] ?? 0}</dd></div>
              ))}
            </dl>
          </>
        )}
      </div>

      {lastRefresh && <section className="card staff-full-queue" aria-labelledby="staff-full-queue">
        <div className="card-header">
          <h2 id="staff-full-queue">Full queue</h2>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="tabs" style={{ marginBottom: 0, borderBottom: 'none', gap: '4px' }}>
              {['all', 'scheduled', 'in_progress', 'pending_sample', 'completed', 'missed'].map(f => (
                <button key={f} className={`tab-btn ${filter === f ? 'active' : ''}`} style={{ padding: '0.35rem 0.75rem' }}
                  onClick={() => setFilter(f)}>
                  {f === 'all' ? 'All' : statusConfig[f]?.label}
                  <span style={{ marginLeft: 4, fontSize: '0.7rem', background: filter === f ? 'var(--primary)' : 'var(--border)', color: filter === f ? '#fff' : 'var(--text-muted)', borderRadius: 99, padding: '0 5px' }}>
                    {f === 'all' ? queue.length : queue.filter(b => b.status === f).length}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /></svg>
            <p>No students in this category today.</p>
          </div>
        ) : (
          Object.entries(slotGroups).map(([key, group]) => (
            <div key={key} style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.5rem 0', marginBottom: '0.25rem', borderBottom: '2px solid var(--border)' }}>
                <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                  {formatTime(group.start)} - {formatTime(group.end)}
                </span>
                <span className="badge badge-gray">{group.items.length} students</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Queue #</th><th>Student</th><th>ID</th><th>Status</th><th>Start</th><th>End</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {group.items.sort((a, b) => a.queue_number - b.queue_number).map(b => {
                      const s = statusConfig[b.status] || statusConfig.pending;
                      const isLoading = actionLoading[b.id];
                      return (
                        <tr key={b.id} style={{ background: b.status === 'in_progress' ? 'rgba(139,92,246,0.04)' : 'inherit' }}>
                          <td><span className="queue-number">#{b.queue_number}</span></td>
                          <td><strong>{b.full_name}</strong></td>
                          <td style={{ fontFamily: 'DM Mono, monospace', fontSize: '0.8375rem', color: 'var(--text-muted)' }}>{b.sid || '-'}</td>
                          <td><span className={`badge ${s.cls}`}>{s.label}</span></td>
                          <td style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                            {b.actual_start ? new Date(b.actual_start).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' }) : '-'}
                          </td>
                          <td style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                            {b.actual_end ? new Date(b.actual_end).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' }) : '-'}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.375rem', flexWrap: 'wrap' }}>
                              {b.status === 'scheduled' && (
                                <>
                                  <button className="btn btn-primary btn-sm" disabled={actionsDisabled || currentInProgress.length > 0}
                                    onClick={() => confirmAction(`Start testing for ${b.full_name}?`, b.id, 'start')}>
                                    {isLoading === 'start' ? <span className="spinner" /> : 'Start'}
                                  </button>
                                  <button className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)' }} disabled={actionsDisabled}
                                    onClick={() => confirmAction(`Mark ${b.full_name} as Missed?`, b.id, 'miss')}>
                                    Miss
                                  </button>
                                </>
                              )}
                              {b.status === 'in_progress' && (
                                <>
                                  <button className="btn btn-success btn-sm" disabled={actionsDisabled}
                                    onClick={() => confirmAction(`Mark ${b.full_name} as Completed?`, b.id, 'complete')}>
                                    {isLoading === 'complete' ? <span className="spinner" /> : 'Complete'}
                                  </button>
                                  <button className="btn btn-secondary btn-sm" disabled={actionsDisabled}
                                    onClick={() => confirmAction(`${b.full_name} cannot provide a sample yet? Move them to Pending Sample and call the next student.`, b.id, 'pending_sample')}>
                                    {isLoading === 'pending_sample' ? <span className="spinner" /> : 'Pending Sample'}
                                  </button>
                                </>
                              )}
                              {b.status === 'pending_sample' && (
                                <button className="btn btn-primary btn-sm" disabled={actionsDisabled || currentInProgress.length > 0}
                                  onClick={() => confirmAction(`Call ${b.full_name} again to provide their sample?`, b.id, 'start')}>
                                  {isLoading === 'start' ? <span className="spinner" /> : 'Resume'}
                                </button>
                              )}
                              {(b.status === 'completed' || b.status === 'missed') && (
                                <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                                  {b.status === 'completed' ? 'Done' : 'Missed'}
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </section>}

      {confirm && (
        <ConfirmModal
          message={confirm.message}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </Layout>
  );
};

export default StaffDashboard;
