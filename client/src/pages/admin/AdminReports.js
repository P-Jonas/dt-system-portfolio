// client/src/pages/admin/AdminReports.js
import React, { useState, useEffect } from 'react';
import Layout from '../../components/common/Layout';
import { reportsAPI } from '../../services/api';
import { formatAppDate } from '../../utils/date';
import { Bar, Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

const GenerateModal = ({ onClose, onSuccess }) => {
  const [form, setForm] = useState({
    title: '', report_type: 'custom', date_from: '', date_to: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const presets = [
    { label: 'Today', from: new Date().toISOString().split('T')[0], to: new Date().toISOString().split('T')[0] },
    { label: 'This Week', from: (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return d.toISOString().split('T')[0]; })(), to: new Date().toISOString().split('T')[0] },
    { label: 'This Month', from: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0], to: new Date().toISOString().split('T')[0] },
    { label: 'Last 30 Days', from: (() => { const d = new Date(); d.setDate(d.getDate() - 30); return d.toISOString().split('T')[0]; })(), to: new Date().toISOString().split('T')[0] },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.date_from || !form.date_to) { setError('Please select a date range.'); return; }
    setLoading(true); setError('');
    try {
      const res = await reportsAPI.generate(form);
      onSuccess(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Report generation failed.');
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Generate Report</div>
          <button className="btn btn-icon" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="alert alert-error mb-2">{error}</div>}
            <div className="form-group">
              <label className="form-label">Report Title</label>
              <input className="form-control" placeholder="e.g. Monthly Summary — May 2025"
                value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Report Type</label>
              <select className="form-control" value={form.report_type} onChange={e => setForm({ ...form, report_type: e.target.value })}>
                <option value="custom">Custom Range</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Quick Select</label>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {presets.map(p => (
                  <button type="button" key={p.label} className="btn btn-secondary btn-sm"
                    onClick={() => setForm({ ...form, date_from: p.from, date_to: p.to })}>
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">From Date *</label>
                <input className="form-control" type="date" value={form.date_from}
                  onChange={e => setForm({ ...form, date_from: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">To Date *</label>
                <input className="form-control" type="date" value={form.date_to}
                  onChange={e => setForm({ ...form, date_to: e.target.value })} required />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <><span className="spinner" />&nbsp;Generating...</> : 'Generate Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const ReportView = ({ report, onClose }) => {
  const d = report.data;
  if (!d) return null;
  const s = d.summary || {};

  const chartData = {
    labels: (d.daily || []).map(r => formatAppDate(r.test_date, { month: 'short', day: 'numeric' })),
    datasets: [
      { label: 'Total', data: (d.daily || []).map(r => r.total), backgroundColor: 'rgba(26,86,219,0.6)', borderRadius: 4 },
      { label: 'Completed', data: (d.daily || []).map(r => r.completed), backgroundColor: 'rgba(14,159,110,0.6)', borderRadius: 4 },
      { label: 'Pending Sample', data: (d.daily || []).map(r => r.pending_sample), backgroundColor: 'rgba(245,158,11,0.6)', borderRadius: 4 },
      { label: 'Missed', data: (d.daily || []).map(r => r.missed), backgroundColor: 'rgba(224,36,36,0.6)', borderRadius: 4 },
    ],
  };

  const donutData = {
    labels: ['Completed', 'Missed', 'Scheduled', 'In Progress', 'Pending Sample'],
    datasets: [{ data: [s.completed || 0, s.missed || 0, s.scheduled || 0, s.in_progress || 0, s.pending_sample || 0], backgroundColor: ['#0e9f6e', '#e02424', '#1a56db', '#8b5cf6', '#f59e0b'], borderWidth: 2 }],
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 800, maxHeight: '90vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div className="modal-header">
          <div className="modal-title">{report.title || 'Report'}</div>
          <button className="btn btn-icon" onClick={onClose}>✕</button>
        </div>
        <div style={{ overflowY: 'auto', flex: 1, padding: '1.5rem' }}>
          {/* Summary cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem', marginBottom: '1.5rem' }}>
            {[
              { label: 'Total Bookings', value: s.total_bookings || 0, color: '#1a56db' },
              { label: 'Completed', value: s.completed || 0, color: '#0e9f6e' },
              { label: 'Missed', value: s.missed || 0, color: '#e02424' },
              { label: 'Completion Rate', value: s.total_bookings > 0 ? `${Math.round((s.completed / s.total_bookings) * 100)}%` : '0%', color: '#8b5cf6' },
            ].map((item, i) => (
              <div key={i} style={{ background: 'var(--bg)', borderRadius: 8, padding: '0.875rem', textAlign: 'center', border: `2px solid ${item.color}20` }}>
                <p style={{ fontSize: '1.5rem', fontWeight: 800, color: item.color }}>{item.value}</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{item.label}</p>
              </div>
            ))}
          </div>

          {/* Charts */}
          {d.daily?.length > 0 && (
            <div className="grid-2 mb-3">
              <div>
                <p style={{ fontWeight: 600, marginBottom: '0.75rem', fontSize: '0.9rem' }}>Daily Breakdown</p>
                <Bar data={chartData} options={{ responsive: true, plugins: { legend: { position: 'top' } }, scales: { y: { beginAtZero: true } } }} />
              </div>
              <div>
                <p style={{ fontWeight: 600, marginBottom: '0.75rem', fontSize: '0.9rem' }}>Status Distribution</p>
                <Doughnut data={donutData} options={{ responsive: true, plugins: { legend: { position: 'bottom' } } }} />
              </div>
            </div>
          )}

          {/* Slot utilization table */}
          {d.slot_utilization?.length > 0 && (
            <>
              <p style={{ fontWeight: 600, marginBottom: '0.75rem', fontSize: '0.9rem' }}>Slot Utilization</p>
              <div className="table-wrap" style={{ maxHeight: 240, overflowY: 'auto' }}>
                <table>
                  <thead><tr><th>Start</th><th>End</th><th>Capacity</th><th>Booked</th><th>Utilization</th></tr></thead>
                  <tbody>
                    {d.slot_utilization.map((sl, i) => {
                      const pct = Math.round(sl.utilization_pct || 0);
                      return (
                        <tr key={i}>
                          <td>{sl.start_time}</td><td>{sl.end_time}</td><td>{sl.capacity}</td><td>{sl.booked_count}</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div style={{ flex: 1, height: 6, background: 'var(--border)', borderRadius: 99, overflow: 'hidden' }}>
                                <div style={{ width: `${pct}%`, height: '100%', background: pct >= 90 ? 'var(--danger)' : 'var(--primary)', borderRadius: 99 }} />
                              </div>
                              <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>{pct}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Close</button>
          <button className="btn btn-primary" onClick={() => window.print()}>🖨️ Print Report</button>
        </div>
      </div>
    </div>
  );
};

const AdminReports = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showGenerate, setShowGenerate] = useState(false);
  const [viewReport, setViewReport] = useState(null);
  const [success, setSuccess] = useState('');

  const load = () => {
    reportsAPI.getAll().then(r => setReports(r.data.reports || [])).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  return (
    <Layout title="Reports" subtitle="Generate and review analytics reports">
      {success && <div className="alert alert-success mb-3">✅ {success}</div>}

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Generated Reports</div>
            <div className="card-subtitle">{reports.length} report(s)</div>
          </div>
          <button className="btn btn-primary" onClick={() => setShowGenerate(true)}>
            <svg style={{ width: 16, height: 16 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            Generate Report
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" /></div>
        ) : reports.length === 0 ? (
          <div className="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
            <p>No reports generated yet.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Title</th><th>Type</th><th>Date Range</th><th>Generated By</th><th>Date</th><th>Action</th></tr>
              </thead>
              <tbody>
                {reports.map(r => (
                  <tr key={r.id}>
                    <td><strong>{r.title || `Report #${r.id}`}</strong></td>
                    <td><span className="badge badge-blue" style={{ textTransform: 'capitalize' }}>{r.report_type}</span></td>
                    <td style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                      {r.date_from ? `${r.date_from} → ${r.date_to}` : '—'}
                    </td>
                    <td style={{ fontSize: '0.8375rem' }}>{r.generated_by_name || 'System'}</td>
                    <td style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                      {new Date(r.generated_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td>
                      <button className="btn btn-secondary btn-sm"
                        onClick={() => setViewReport({ ...r, data: typeof r.data === 'string' ? JSON.parse(r.data) : r.data })}>
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showGenerate && (
        <GenerateModal
          onClose={() => setShowGenerate(false)}
          onSuccess={(data) => {
            setShowGenerate(false);
            setSuccess('Report generated successfully!');
            load();
            setViewReport({ title: data.data?.title || 'New Report', data: data.data });
            setTimeout(() => setSuccess(''), 3000);
          }}
        />
      )}

      {viewReport && <ReportView report={viewReport} onClose={() => setViewReport(null)} />}
    </Layout>
  );
};

export default AdminReports;
