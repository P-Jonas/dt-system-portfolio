// client/src/pages/admin/AdminSimulation.js
import React, { useState, useEffect } from 'react';
import Layout from '../../components/common/Layout';
import { simulationAPI } from '../../services/api';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  LineElement, PointElement, Title, Tooltip, Legend, RadialLinearScale
} from 'chart.js';
import { Bar, Line, Radar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, RadialLinearScale);

const STRATEGY_LABELS = {
  manual_queue: 'Manual Queue',
  fixed_capacity: 'Fixed Capacity',
  optimized_dynamic: 'Optimized Dynamic',
};

const STRATEGY_COLORS = {
  manual_queue: { bg: 'rgba(224,36,36,0.7)', border: '#e02424' },
  fixed_capacity: { bg: 'rgba(26,86,219,0.7)', border: '#1a56db' },
  optimized_dynamic: { bg: 'rgba(14,159,110,0.7)', border: '#0e9f6e' },
};

const AdminSimulation = () => {
  const [params, setParams] = useState({
    total_students: 100,
    slot_capacity: 20,
    num_slots: 5,
    mean_service_time: 8,
    std_service_time: 2,
    no_show_rate: 0.10,
    processing_delay: 1,
    simulation_hours: 5,
    strategy: 'all',
  });
  const [results, setResults] = useState(null);
  const [history, setHistory] = useState([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('config');

  useEffect(() => {
    simulationAPI.getResults().then(r => setHistory(r.data.results || [])).catch(() => {});
  }, []);

  const handleRun = async () => {
    setRunning(true); setError(''); setResults(null);
    try {
      const res = await simulationAPI.run(params);
      setResults(res.data.results);
      setActiveTab('results');
      simulationAPI.getResults().then(r => setHistory(r.data.results || [])).catch(() => {});
    } catch (err) {
      setError(err.response?.data?.message || 'Simulation failed.');
    } finally { setRunning(false); }
  };

  const strategies = results ? ['manual_queue', 'fixed_capacity', 'optimized_dynamic'].filter(s => results[s]) : [];

  const waitTimeChart = {
    labels: strategies.map(s => STRATEGY_LABELS[s]),
    datasets: [{
      label: 'Avg Wait Time (min)',
      data: strategies.map(s => results?.[s]?.avg_wait_time),
      backgroundColor: strategies.map(s => STRATEGY_COLORS[s].bg),
      borderColor: strategies.map(s => STRATEGY_COLORS[s].border),
      borderWidth: 2,
      borderRadius: 6,
    }],
  };

  const throughputChart = {
    labels: strategies.map(s => STRATEGY_LABELS[s]),
    datasets: [{
      label: 'Throughput (students/hr)',
      data: strategies.map(s => results?.[s]?.throughput),
      backgroundColor: strategies.map(s => STRATEGY_COLORS[s].bg),
      borderColor: strategies.map(s => STRATEGY_COLORS[s].border),
      borderWidth: 2,
      borderRadius: 6,
    }],
  };

  const utilizationChart = {
    labels: strategies.map(s => STRATEGY_LABELS[s]),
    datasets: [{
      label: 'Utilization (%)',
      data: strategies.map(s => Math.round((results?.[s]?.utilization || 0) * 100)),
      backgroundColor: strategies.map(s => STRATEGY_COLORS[s].bg),
      borderColor: strategies.map(s => STRATEGY_COLORS[s].border),
      borderWidth: 2,
      borderRadius: 6,
    }],
  };

  const radarChart = results && strategies.length > 0 ? {
    labels: ['Throughput', 'Efficiency', 'Utilization', 'Low Wait', 'Completion Rate'],
    datasets: strategies.map(s => {
      const r = results[s];
      const maxWait = Math.max(...strategies.map(st => results[st]?.avg_wait_time || 1));
      return {
        label: STRATEGY_LABELS[s],
        data: [
          Math.min(10, (r.throughput || 0)),
          (r.efficiency_score || 0) * 10,
          (r.utilization || 0) * 10,
          maxWait > 0 ? (1 - (r.avg_wait_time || 0) / maxWait) * 10 : 5,
          r.total_students > 0 ? ((r.completed_students || 0) / r.total_students) * 10 : 0,
        ],
        backgroundColor: STRATEGY_COLORS[s].bg.replace('0.7', '0.15'),
        borderColor: STRATEGY_COLORS[s].border,
        borderWidth: 2,
        pointBackgroundColor: STRATEGY_COLORS[s].border,
      };
    }),
  } : null;

  const queueHistoryChart = results?.optimized_dynamic?.queueHistory ? {
    labels: (results.optimized_dynamic.queueHistory || []).map((_, i) => i),
    datasets: strategies.map(s => ({
      label: STRATEGY_LABELS[s],
      data: (results[s]?.queueHistory || []).map(q => q.length),
      borderColor: STRATEGY_COLORS[s].border,
      backgroundColor: 'transparent',
      tension: 0.3,
      borderWidth: 2,
      pointRadius: 0,
    })),
  } : null;

  const chartOpts = (title, yLabel = '') => ({
    responsive: true,
    plugins: { legend: { display: false }, title: { display: !!title, text: title, font: { size: 13, weight: '600' } } },
    scales: { y: { beginAtZero: true, title: { display: !!yLabel, text: yLabel } } },
  });

  const pct = (val) => (val >= 0 ? `+${val.toFixed(1)}%` : `${val.toFixed(1)}%`);

  return (
    <Layout title="Queue Simulation" subtitle="Discrete Event Simulation — compare scheduling strategies">
      {error && <div className="alert alert-error mb-3">{error}</div>}

      <div className="tabs">
        {['config', 'results', 'history'].map(t => (
          <button key={t} className={`tab-btn ${activeTab === t ? 'active' : ''}`} onClick={() => setActiveTab(t)}>
            {t === 'config' ? '⚙️ Configuration' : t === 'results' ? '📊 Results' : '📋 History'}
          </button>
        ))}
      </div>

      {/* CONFIG TAB */}
      {activeTab === 'config' && (
        <div className="grid-2" style={{ alignItems: 'flex-start' }}>
          <div className="card">
            <div className="card-header"><div className="card-title">Simulation Parameters</div></div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Total Students</label>
                <input className="form-control" type="number" min="10" max="1000"
                  value={params.total_students} onChange={e => setParams({ ...params, total_students: +e.target.value })} />
                <p className="form-hint">Number of students to simulate</p>
              </div>
              <div className="form-group">
                <label className="form-label">Slot Capacity</label>
                <input className="form-control" type="number" min="1" max="100"
                  value={params.slot_capacity} onChange={e => setParams({ ...params, slot_capacity: +e.target.value })} />
                <p className="form-hint">Students per time slot</p>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Number of Slots</label>
                <input className="form-control" type="number" min="1" max="20"
                  value={params.num_slots} onChange={e => setParams({ ...params, num_slots: +e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Simulation Hours</label>
                <input className="form-control" type="number" min="1" max="12" step="0.5"
                  value={params.simulation_hours} onChange={e => setParams({ ...params, simulation_hours: +e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Mean Service Time (min)</label>
                <input className="form-control" type="number" min="1" max="60"
                  value={params.mean_service_time} onChange={e => setParams({ ...params, mean_service_time: +e.target.value })} />
                <p className="form-hint">Average drug test duration</p>
              </div>
              <div className="form-group">
                <label className="form-label">Std Dev Service Time</label>
                <input className="form-control" type="number" min="0" max="20" step="0.5"
                  value={params.std_service_time} onChange={e => setParams({ ...params, std_service_time: +e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">No-Show Rate</label>
                <input className="form-control" type="number" min="0" max="0.5" step="0.01"
                  value={params.no_show_rate} onChange={e => setParams({ ...params, no_show_rate: +e.target.value })} />
                <p className="form-hint">e.g. 0.10 = 10% no-shows</p>
              </div>
              <div className="form-group">
                <label className="form-label">Processing Delay (min)</label>
                <input className="form-control" type="number" min="0" max="10" step="0.5"
                  value={params.processing_delay} onChange={e => setParams({ ...params, processing_delay: +e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Strategy</label>
              <select className="form-control" value={params.strategy} onChange={e => setParams({ ...params, strategy: e.target.value })}>
                <option value="all">Compare All 3 Strategies</option>
                <option value="manual_queue">Manual Queue Only</option>
                <option value="fixed_capacity">Fixed Capacity Only</option>
                <option value="optimized_dynamic">Optimized Dynamic Only</option>
              </select>
            </div>
            <button className="btn btn-primary btn-lg" style={{ width: '100%', marginTop: '0.5rem' }} onClick={handleRun} disabled={running}>
              {running ? <><span className="spinner" />&nbsp;Running Simulation…</> : '▶ Run Simulation'}
            </button>
          </div>

          <div className="card">
            <div className="card-header"><div className="card-title">About the DES Engine</div></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
              <p>This system uses a <strong style={{ color: 'var(--text-primary)' }}>Discrete Event Simulation (DES)</strong> engine to model and compare three drug testing queue strategies.</p>
              {[
                { icon: '🔴', name: 'Manual Queue', desc: 'Simulates the current physical number-card system with random Poisson arrivals and no pre-scheduling.' },
                { icon: '🔵', name: 'Fixed Capacity Slots', desc: 'Students book fixed time slots online. Arrivals are distributed across slots with normal jitter.' },
                { icon: '🟢', name: 'Optimized Dynamic', desc: 'Enhanced scheduling with staggered arrivals, buffer times between slots, and a 10% efficiency boost from optimized flow.' },
              ].map((s, i) => (
                <div key={i} style={{ background: 'var(--bg)', borderRadius: 8, padding: '0.875rem' }}>
                  <p style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>{s.icon} {s.name}</p>
                  <p>{s.desc}</p>
                </div>
              ))}
              <div style={{ background: 'var(--primary-light)', borderRadius: 8, padding: '0.875rem', color: 'var(--primary)' }}>
                <p style={{ fontWeight: 600, marginBottom: 4 }}>📊 Each strategy is averaged over 5 runs for statistical reliability.</p>
                <p style={{ fontSize: '0.8125rem' }}>Results include mean wait time, variance, throughput, utilization, and efficiency score.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RESULTS TAB */}
      {activeTab === 'results' && (
        !results ? (
          <div className="card">
            <div className="empty-state" style={{ padding: '4rem' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ width: 48, height: 48, marginBottom: '1rem', opacity: 0.3 }}><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></svg>
              <p>No results yet. Configure and run a simulation first.</p>
              <button className="btn btn-primary btn-sm" style={{ marginTop: '1rem' }} onClick={() => setActiveTab('config')}>Go to Configuration</button>
            </div>
          </div>
        ) : (
          <>
            {/* Strategy comparison cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              {strategies.map(s => {
                const r = results[s];
                const c = STRATEGY_COLORS[s];
                return (
                  <div key={s} style={{ border: `2px solid ${c.border}`, borderRadius: 12, padding: '1.25rem', background: c.bg.replace('0.7', '0.05') }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                      <div>
                        <p style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: c.border }}>{STRATEGY_LABELS[s]}</p>
                      </div>
                      <span style={{ fontSize: '1.25rem', fontWeight: 800, color: c.border }}>{Math.round((r.efficiency_score || 0) * 100)}%</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.8125rem' }}>
                      {[
                        ['Avg Wait', `${r.avg_wait_time?.toFixed(1)} min`],
                        ['Throughput', `${r.throughput?.toFixed(1)}/hr`],
                        ['Utilization', `${Math.round((r.utilization || 0) * 100)}%`],
                        ['Max Queue', r.max_queue_length],
                        ['Completed', r.completed_students],
                        ['No-Shows', r.missed_students],
                      ].map(([label, val]) => (
                        <div key={label} style={{ background: 'rgba(255,255,255,0.6)', borderRadius: 6, padding: '0.4rem 0.6rem' }}>
                          <p style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>{label}</p>
                          <p style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{val}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Improvement summary */}
            {results.comparison && (
              <div className="card mb-3">
                <div className="card-header"><div className="card-title">📈 Improvement Analysis</div></div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem' }}>
                  {Object.entries(results.comparison).map(([key, comp]) => (
                    <div key={key} style={{ background: 'var(--bg)', borderRadius: 8, padding: '1rem' }}>
                      <p style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {key.replace(/_vs_/g, ' vs ').replace(/_/g, ' ')}
                      </p>
                      {[
                        ['Wait Time Reduction', comp.wait_time_reduction, '%'],
                        ['Throughput Improvement', comp.throughput_improvement, '%'],
                        ['Utilization Change', comp.utilization_change, '%'],
                      ].filter(([, v]) => v !== undefined).map(([label, val]) => (
                        <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>{label}</span>
                          <span style={{ fontWeight: 700, fontSize: '0.875rem', color: val >= 0 ? 'var(--secondary)' : 'var(--danger)' }}>{pct(val)}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Charts grid */}
            <div className="grid-2 mb-3">
              <div className="card">
                <div className="card-header"><div className="card-title">Average Wait Time (minutes)</div></div>
                <Bar data={waitTimeChart} options={chartOpts('', 'Minutes')} />
              </div>
              <div className="card">
                <div className="card-header"><div className="card-title">Throughput (students/hour)</div></div>
                <Bar data={throughputChart} options={chartOpts('', 'Students/hr')} />
              </div>
              <div className="card">
                <div className="card-header"><div className="card-title">Resource Utilization (%)</div></div>
                <Bar data={utilizationChart} options={chartOpts('', 'Utilization %')} />
              </div>
              {radarChart && (
                <div className="card">
                  <div className="card-header"><div className="card-title">Performance Radar (scale 0–10)</div></div>
                  <Radar data={radarChart} options={{ responsive: true, scales: { r: { beginAtZero: true, max: 10 } }, plugins: { legend: { position: 'bottom' } } }} />
                </div>
              )}
            </div>

            {/* Queue length over time */}
            {queueHistoryChart && (
              <div className="card mb-3">
                <div className="card-header"><div className="card-title">Queue Length Over Time</div></div>
                <Line data={queueHistoryChart} options={{ responsive: true, plugins: { legend: { position: 'top' } }, scales: { y: { beginAtZero: true, title: { display: true, text: 'Queue Length' } }, x: { display: false } } }} />
              </div>
            )}

            {/* Statistical table */}
            <div className="card">
              <div className="card-header"><div className="card-title">Detailed Statistical Summary</div></div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Metric</th>
                      {strategies.map(s => <th key={s}>{STRATEGY_LABELS[s]}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ['Avg Wait Time', s => `${results[s]?.avg_wait_time?.toFixed(2)} min`],
                      ['Std Dev Wait', s => `${results[s]?.std_wait_time?.toFixed(2)} min`],
                      ['Variance', s => results[s]?.variance_wait_time?.toFixed(2)],
                      ['Max Queue Length', s => results[s]?.max_queue_length],
                      ['Throughput (per hr)', s => results[s]?.throughput?.toFixed(2)],
                      ['Utilization', s => `${Math.round((results[s]?.utilization || 0) * 100)}%`],
                      ['Efficiency Score', s => `${Math.round((results[s]?.efficiency_score || 0) * 100)}%`],
                      ['Total Students', s => results[s]?.total_students],
                      ['Completed', s => results[s]?.completed_students],
                      ['Missed/No-Show', s => results[s]?.missed_students],
                      ['Avg Service Time', s => `${results[s]?.avg_service_time?.toFixed(2)} min`],
                    ].map(([label, fn]) => (
                      <tr key={label}>
                        <td style={{ fontWeight: 600 }}>{label}</td>
                        {strategies.map(s => <td key={s}>{fn(s)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )
      )}

      {/* HISTORY TAB */}
      {activeTab === 'history' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Simulation History</div>
            <div className="card-subtitle">{history.length} run(s)</div>
          </div>
          {history.length === 0 ? (
            <div className="empty-state"><p>No simulation runs yet.</p></div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Strategy</th><th>Avg Wait</th><th>Max Queue</th><th>Throughput</th><th>Utilization</th><th>Efficiency</th><th>Run By</th><th>Date</th></tr>
                </thead>
                <tbody>
                  {history.map(r => (
                    <tr key={r.id}>
                      <td>
                        <span style={{ fontWeight: 600, fontSize: '0.8375rem', color: STRATEGY_COLORS[r.strategy]?.border }}>
                          {STRATEGY_LABELS[r.strategy] || r.strategy}
                        </span>
                      </td>
                      <td>{parseFloat(r.avg_wait_time).toFixed(2)} min</td>
                      <td>{r.max_queue_length}</td>
                      <td>{parseFloat(r.throughput).toFixed(2)}/hr</td>
                      <td>{Math.round(r.utilization * 100)}%</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div style={{ width: 40, height: 6, background: 'var(--border)', borderRadius: 99, overflow: 'hidden' }}>
                            <div style={{ width: `${Math.round(r.efficiency_score * 100)}%`, height: '100%', background: 'var(--primary)', borderRadius: 99 }} />
                          </div>
                          <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{Math.round(r.efficiency_score * 100)}%</span>
                        </div>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>{r.run_by || 'System'}</td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>
                        {new Date(r.created_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
};

export default AdminSimulation;
