// client/src/pages/admin/AdminBookings.js
import React, { useState, useEffect, useCallback } from 'react';
import Layout from '../../components/common/Layout';
import { bookingsAPI } from '../../services/api';
import { formatAppDate } from '../../utils/date';

const statusConfig = {
  scheduled: { cls: 'badge-blue', label: 'Scheduled' },
  pending: { cls: 'badge-yellow', label: 'Pending' },
  in_progress: { cls: 'badge-purple', label: 'In Progress' },
  pending_sample: { cls: 'badge-yellow', label: 'Pending Sample' },
  completed: { cls: 'badge-green', label: 'Completed' },
  missed: { cls: 'badge-red', label: 'Missed' },
};

const formatDate = (d) => formatAppDate(d, { month: 'short', day: 'numeric', year: 'numeric' });
const formatTime = (t) => { if (!t) return ''; const [h, m] = t.split(':'); const hour = parseInt(h); return `${hour > 12 ? hour - 12 : hour || 12}:${m} ${hour >= 12 ? 'PM' : 'AM'}`; };
const formatDateTime = (dt) => dt ? new Date(dt).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const AdminBookings = () => {
  const [bookings, setBookings] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ date: '', status: '', page: 1, limit: 20 });
  const [search, setSearch] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    const params = { page: filters.page, limit: filters.limit };
    if (filters.date) params.date = filters.date;
    if (filters.status) params.status = filters.status;
    bookingsAPI.getAll(params)
      .then(r => { setBookings(r.data.bookings || []); setTotal(r.data.total || 0); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const filtered = search
    ? bookings.filter(b =>
        b.full_name?.toLowerCase().includes(search.toLowerCase()) ||
        b.sid?.toLowerCase().includes(search.toLowerCase()) ||
        b.email?.toLowerCase().includes(search.toLowerCase())
      )
    : bookings;

  const totalPages = Math.ceil(total / filters.limit);

  const statusCounts = bookings.reduce((acc, b) => {
    acc[b.status] = (acc[b.status] || 0) + 1;
    return acc;
  }, {});

  return (
    <Layout title="All Bookings" subtitle="Monitor and manage all student bookings">
      {/* Filter bar */}
      <div className="card mb-3">
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ margin: 0, flex: 1, minWidth: 180 }}>
            <label className="form-label">Search Student</label>
            <input className="form-control" placeholder="Name, Student ID, or Email…"
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Filter by Date</label>
            <input className="form-control" type="date"
              value={filters.date} onChange={e => setFilters({ ...filters, date: e.target.value, page: 1 })} />
          </div>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Filter by Status</label>
            <select className="form-control" value={filters.status}
              onChange={e => setFilters({ ...filters, status: e.target.value, page: 1 })}>
              <option value="">All Statuses</option>
              <option value="scheduled">Scheduled</option>
              <option value="in_progress">In Progress</option>
              <option value="pending_sample">Pending Sample</option>
              <option value="completed">Completed</option>
              <option value="missed">Missed</option>
              <option value="pending">Pending</option>
            </select>
          </div>
          <button className="btn btn-secondary" onClick={() => { setFilters({ date: '', status: '', page: 1, limit: 20 }); setSearch(''); }}>
            Clear Filters
          </button>
        </div>
      </div>

      {/* Status summary chips */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        {Object.entries(statusConfig).map(([key, val]) => (
          <button key={key}
            onClick={() => setFilters(f => ({ ...f, status: f.status === key ? '' : key, page: 1 }))}
            className={`chip ${filters.status === key ? 'badge-blue' : 'badge-gray'}`}
            style={{ cursor: 'pointer', border: 'none', fontFamily: 'inherit' }}>
            {val.label}: {statusCounts[key] || 0}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Booking Records</div>
            <div className="card-subtitle">
              Showing {filtered.length} of {total} total bookings
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <button className="btn btn-secondary btn-sm" onClick={load}>↻ Refresh</button>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
            <p>No bookings found matching your filters.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Queue</th>
                  <th>Student</th>
                  <th>Date</th>
                  <th>Time Slot</th>
                  <th>Status</th>
                  <th>Booked At</th>
                  <th>Service Time</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b, idx) => {
                  const s = statusConfig[b.status] || statusConfig.pending;
                  const svcMinutes = b.actual_start && b.actual_end
                    ? Math.round((new Date(b.actual_end) - new Date(b.actual_start)) / 60000)
                    : null;
                  return (
                    <tr key={b.id}>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>
                        {(filters.page - 1) * filters.limit + idx + 1}
                      </td>
                      <td><span className="queue-number">#{b.queue_number}</span></td>
                      <td>
                        <div>
                          <p style={{ fontWeight: 600, fontSize: '0.875rem' }}>{b.full_name}</p>
                          <p style={{ fontSize: '0.775rem', color: 'var(--text-muted)' }}>
                            {b.sid || b.email}
                          </p>
                        </div>
                      </td>
                      <td><strong>{formatDate(b.test_date)}</strong></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatTime(b.start_time)} – {formatTime(b.end_time)}</td>
                      <td><span className={`badge ${s.cls}`}>{s.label}</span></td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>{formatDateTime(b.booked_at)}</td>
                      <td style={{ fontSize: '0.8125rem' }}>
                        {svcMinutes !== null ? <span className="badge badge-gray">{svcMinutes} min</span> : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '1rem', borderTop: '1px solid var(--border)' }}>
            <button className="btn btn-secondary btn-sm" disabled={filters.page === 1}
              onClick={() => setFilters(f => ({ ...f, page: f.page - 1 }))}>← Prev</button>
            <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              Page {filters.page} of {totalPages}
            </span>
            <button className="btn btn-secondary btn-sm" disabled={filters.page >= totalPages}
              onClick={() => setFilters(f => ({ ...f, page: f.page + 1 }))}>Next →</button>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default AdminBookings;
