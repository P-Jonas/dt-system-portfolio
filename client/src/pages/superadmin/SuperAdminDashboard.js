// client/src/pages/superadmin/SuperAdminDashboard.js
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../components/common/Layout';
import { reportsAPI, usersAPI, simulationAPI } from '../../services/api';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const STRATEGY_COLORS = {
  manual_queue: '#e02424',
  fixed_capacity: '#1a56db',
  optimized_dynamic: '#0e9f6e',
};
const STRATEGY_LABELS = {
  manual_queue: 'Manual Queue',
  fixed_capacity: 'Fixed Capacity',
  optimized_dynamic: 'Optimized',
};

const SuperAdminDashboard = () => {
  const [analytics, setAnalytics] = useState(null);
  const [userCounts, setUserCounts] = useState({});
  const [simResults, setSimResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      reportsAPI.getAnalytics(),
      usersAPI.getAll({ limit: 200 }),
      simulationAPI.getResults(),
    ]).then(([aRes, uRes, sRes]) => {
      setAnalytics(aRes.data);
      const users = uRes.data.users || [];
      setUserCounts({
        total: users.length,
        students: users.filter(u => u.role === 'student').length,
        admins: users.filter(u => u.role === 'admin').length,
        staff: users.filter(u => u.role === 'staff').length,
        superadmins: users.filter(u => u.role === 'superadmin').length,
        active: users.filter(u => u.is_active).length,
      });
      setSimResults(sRes.data.results || []);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const t = analytics?.totals || {};

  // Latest sim comparison chart
  const latestStrategies = ['manual_queue', 'fixed_capacity', 'optimized_dynamic'];
  const latestSim = latestStrategies.reduce((acc, s) => {
    const found = simResults.filter(r => r.strategy === s).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
    if (found) acc[s] = found;
    return acc;
  }, {});

  const simChartData = {
    labels: latestStrategies.filter(s => latestSim[s]).map(s => STRATEGY_LABELS[s]),
    datasets: [{
      label: 'Avg Wait Time (min)',
      data: latestStrategies.filter(s => latestSim[s]).map(s => parseFloat(latestSim[s]?.avg_wait_time || 0).toFixed(2)),
      backgroundColor: latestStrategies.filter(s => latestSim[s]).map(s => STRATEGY_COLORS[s] + 'cc'),
      borderColor: latestStrategies.filter(s => latestSim[s]).map(s => STRATEGY_COLORS[s]),
      borderWidth: 2,
      borderRadius: 6,
    }],
  };

  return (
    <Layout title="Super Admin Dashboard" subtitle="Full system control and analytics">
      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem' }}><span className="spinner" /></div>
      ) : (
        <>
          {/* System health banner */}
          <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', borderRadius: 16, padding: '1.5rem', marginBottom: '1.5rem', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <p style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#64748b', marginBottom: 4 }}>System Status</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#0e9f6e', boxShadow: '0 0 6px #0e9f6e' }} />
                <span style={{ fontWeight: 700, fontSize: '1.125rem' }}>All Systems Operational</span>
              </div>
              <p style={{ color: '#64748b', fontSize: '0.8125rem', marginTop: 4 }}>ICCT Cainta Drug Testing Queue System — v1.0.0</p>
            </div>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <Link to="/superadmin/users" className="btn btn-primary btn-sm">Manage Users</Link>
              <Link to="/admin/simulation" className="btn btn-secondary btn-sm" style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', border: '1px solid rgba(255,255,255,0.15)' }}>Run Simulation</Link>
            </div>
          </div>

          {/* User distribution */}
          <div className="stats-grid mb-3">
            {[
              { label: 'Total Users', value: userCounts.total, color: 'blue' },
              { label: 'Students', value: userCounts.students, color: 'indigo' },
              { label: 'Admins', value: userCounts.admins, color: 'yellow' },
              { label: 'Staff', value: userCounts.staff, color: 'green' },
              { label: 'Active Users', value: userCounts.active, color: 'green' },
              { label: 'Total Bookings', value: t.total_bookings, color: 'blue' },
              { label: 'Completed Tests', value: t.completed_bookings, color: 'green' },
              { label: 'Schedules', value: t.total_schedules, color: 'yellow' },
            ].map((s, i) => (
              <div key={i} className="stat-card">
                <div className={`stat-icon ${s.color}`}>
                  <svg style={{ width: 18, height: 18 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /></svg>
                </div>
                <div><div className="stat-value">{s.value ?? '—'}</div><div className="stat-label">{s.label}</div></div>
              </div>
            ))}
          </div>

          <div className="grid-2 mb-3">
            {/* Booking summary */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">Booking Overview</div>
                <Link to="/admin/bookings" className="btn btn-secondary btn-sm">View All</Link>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                {[
                  { label: 'Completed', value: t.completed_bookings || 0, max: t.total_bookings || 1, color: '#0e9f6e' },
                  { label: 'Missed', value: t.missed_bookings || 0, max: t.total_bookings || 1, color: '#e02424' },
                  { label: 'This Month', value: t.bookings_this_month || 0, max: Math.max(t.total_bookings || 1, t.bookings_this_month || 1), color: '#1a56db' },
                ].map((item, i) => {
                  const pct = Math.round((item.value / item.max) * 100);
                  return (
                    <div key={i}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', marginBottom: 4 }}>
                        <span style={{ fontWeight: 500 }}>{item.label}</span>
                        <span style={{ fontWeight: 700 }}>{item.value} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({pct}%)</span></span>
                      </div>
                      <div style={{ height: 8, background: 'var(--border)', borderRadius: 99, overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: item.color, borderRadius: 99, transition: 'width 0.6s' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Latest simulation */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">Latest Simulation Results</div>
                <Link to="/admin/simulation" className="btn btn-secondary btn-sm">Run New</Link>
              </div>
              {Object.keys(latestSim).length === 0 ? (
                <div className="empty-state" style={{ padding: '2rem' }}>
                  <p>No simulations run yet.</p>
                  <Link to="/admin/simulation" className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }}>Run Simulation</Link>
                </div>
              ) : (
                <Bar
                  data={simChartData}
                  options={{ responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, title: { display: true, text: 'Avg Wait (min)' } } } }}
                />
              )}
            </div>
          </div>

          {/* Sim comparison table */}
          {Object.keys(latestSim).length > 0 && (
            <div className="card mb-3">
              <div className="card-header"><div className="card-title">Strategy Comparison Summary</div></div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Strategy</th><th>Avg Wait</th><th>Throughput</th><th>Utilization</th><th>Efficiency</th><th>Last Run</th></tr>
                  </thead>
                  <tbody>
                    {latestStrategies.filter(s => latestSim[s]).map(s => {
                      const r = latestSim[s];
                      return (
                        <tr key={s}>
                          <td>
                            <span style={{ fontWeight: 700, color: STRATEGY_COLORS[s] }}>{STRATEGY_LABELS[s]}</span>
                          </td>
                          <td>{parseFloat(r.avg_wait_time).toFixed(2)} min</td>
                          <td>{parseFloat(r.throughput).toFixed(2)}/hr</td>
                          <td>{Math.round(r.utilization * 100)}%</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div style={{ width: 50, height: 6, background: 'var(--border)', borderRadius: 99, overflow: 'hidden' }}>
                                <div style={{ width: `${Math.round(r.efficiency_score * 100)}%`, height: '100%', background: STRATEGY_COLORS[s], borderRadius: 99 }} />
                              </div>
                              <span style={{ fontWeight: 700, fontSize: '0.8125rem' }}>{Math.round(r.efficiency_score * 100)}%</span>
                            </div>
                          </td>
                          <td style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                            {new Date(r.created_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Quick actions */}
          <div className="card">
            <div className="card-title mb-3">⚡ Quick Actions</div>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              {[
                { to: '/superadmin/users', label: '👤 Manage Users', color: 'btn-primary' },
                { to: '/admin/schedules', label: '📅 Create Schedule', color: 'btn-secondary' },
                { to: '/admin/simulation', label: '📊 Run Simulation', color: 'btn-secondary' },
                { to: '/admin/reports', label: '📋 Generate Report', color: 'btn-secondary' },
                { to: '/staff', label: '🔬 Staff Queue View', color: 'btn-secondary' },
                { to: '/admin', label: '🖥️ Admin Panel', color: 'btn-secondary' },
              ].map(a => (
                <Link key={a.to} to={a.to} className={`btn ${a.color}`}>{a.label}</Link>
              ))}
            </div>
          </div>
        </>
      )}
    </Layout>
  );
};

export default SuperAdminDashboard;
