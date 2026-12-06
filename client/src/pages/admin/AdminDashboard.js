// client/src/pages/admin/AdminDashboard.js
import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../components/common/Layout';
import { reportsAPI } from '../../services/api';
import { formatAppDate } from '../../utils/date';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  LineElement, PointElement, ArcElement, Title, Tooltip, Legend, Filler
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend, Filler);

const STATUS_COLOR_MAP = {
  scheduled: '#1a56db',
  pending: '#f59e0b',
  in_progress: '#8b5cf6',
  pending_sample: '#f59e0b',
  completed: '#0e9f6e',
  missed: '#e02424',
};

const StatCard = ({ icon, value, label, color }) => (
  <div className="stat-card">
    <div className={`stat-icon ${color}`}>{icon}</div>
    <div><div className="stat-value">{value ?? '—'}</div><div className="stat-label">{label}</div></div>
  </div>
);

const AdminDashboard = () => {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    reportsAPI.getAnalytics().then(r => setAnalytics(r.data))
      .catch(() => {}).finally(() => setLoading(false));
  }, []);

  const formatDate = (d) => formatAppDate(d, { month: 'short', day: 'numeric' });

  const recentLabels = analytics?.recentDaily?.map(d => formatDate(d.date)) || [];
  const recentData = analytics?.recentDaily?.map(d => d.count) || [];

  const statusDist = analytics?.statusDistribution || [];
  const statusLabels = statusDist.map(s => s.status.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase()));
  const statusData = statusDist.map(s => s.count);
  const statusColors = statusDist.map(s => STATUS_COLOR_MAP[s.status] || '#94a3b8');

  if (loading) return <Layout title="Admin Dashboard"><div style={{ textAlign: 'center', padding: '4rem' }}><span className="spinner" /></div></Layout>;

  const t = analytics?.totals || {};

  return (
    <Layout title="Admin Dashboard" subtitle="System overview and analytics">
      {/* Stats */}
      <div className="stats-grid mb-3">
        <StatCard icon={<svg style={{width:20,height:20}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>} value={t.total_students} label="Total Students" color="blue" />
        <StatCard icon={<svg style={{width:20,height:20}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>} value={t.total_bookings} label="Total Bookings" color="indigo" />
        <StatCard icon={<svg style={{width:20,height:20}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>} value={t.completed_bookings} label="Completed" color="green" />
        <StatCard icon={<svg style={{width:20,height:20}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>} value={t.missed_bookings} label="Missed" color="red" />
        <StatCard icon={<svg style={{width:20,height:20}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/></svg>} value={t.total_schedules} label="Schedules" color="yellow" />
        <StatCard icon={<svg style={{width:20,height:20}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>} value={t.bookings_this_month} label="This Month" color="blue" />
      </div>

      <div className="grid-2 mb-3">
        {/* Bookings trend */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Bookings — Last 7 Days</div>
          </div>
          {recentLabels.length > 0 ? (
            <Line
              data={{
                labels: recentLabels,
                datasets: [{
                  label: 'Bookings',
                  data: recentData,
                  borderColor: '#1a56db',
                  backgroundColor: 'rgba(26,86,219,0.08)',
                  tension: 0.4,
                  fill: true,
                  pointBackgroundColor: '#1a56db',
                  pointRadius: 4,
                }],
              }}
              options={{ responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }}
            />
          ) : (
            <div className="empty-state" style={{ padding: '2rem' }}><p>No booking data for last 7 days.</p></div>
          )}
        </div>

        {/* Status distribution */}
        <div className="card">
          <div className="card-header"><div className="card-title">Booking Status Distribution</div></div>
          {statusData.length > 0 ? (
            <div style={{ maxWidth: 280, margin: '0 auto' }}>
              <Doughnut
                data={{
                  labels: statusLabels,
                  datasets: [{ data: statusData, backgroundColor: statusColors, borderWidth: 2 }],
                }}
                options={{ responsive: true, plugins: { legend: { position: 'bottom' } } }}
              />
            </div>
          ) : (
            <div className="empty-state" style={{ padding: '2rem' }}><p>No booking data yet.</p></div>
          )}
        </div>
      </div>

      {/* Upcoming schedules */}
      <div className="card mb-3">
        <div className="card-header">
          <div className="card-title">Upcoming Schedules</div>
          <Link to="/admin/schedules" className="btn btn-secondary btn-sm">Manage Schedules</Link>
        </div>
        {!analytics?.upcoming?.length ? (
          <div className="empty-state" style={{ padding: '2rem' }}>
            <p>No upcoming schedules.</p>
            <Link to="/admin/schedules" className="btn btn-primary btn-sm" style={{ marginTop: '1rem' }}>Create Schedule</Link>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Slots</th><th>Booked</th><th>Capacity</th><th>Utilization</th></tr></thead>
              <tbody>
                {analytics.upcoming.map((s, i) => {
                  const pct = s.total_capacity > 0 ? Math.round((s.total_booked / s.total_capacity) * 100) : 0;
                  return (
                    <tr key={i}>
                      <td><strong>{formatDate(s.test_date)}</strong></td>
                      <td>{s.slots}</td>
                      <td>{s.total_booked}</td>
                      <td>{s.total_capacity}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ flex: 1, height: 6, background: 'var(--border)', borderRadius: 99, overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: pct >= 90 ? 'var(--danger)' : pct >= 70 ? 'var(--warning)' : 'var(--secondary)', borderRadius: 99 }} />
                          </div>
                          <span style={{ fontSize: '0.8125rem', fontWeight: 600, minWidth: 32 }}>{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick links */}
      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
        {[
          { to: '/admin/schedules', label: 'Manage Schedules', color: 'btn-primary' },
          { to: '/admin/bookings', label: 'View All Bookings', color: 'btn-secondary' },
          { to: '/admin/simulation', label: 'Run Simulation', color: 'btn-secondary' },
          { to: '/admin/reports', label: 'Generate Report', color: 'btn-secondary' },
        ].map(l => (
          <Link key={l.to} to={l.to} className={`btn ${l.color}`}>{l.label}</Link>
        ))}
      </div>
    </Layout>
  );
};

export default AdminDashboard;
