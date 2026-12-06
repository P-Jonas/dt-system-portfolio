// client/src/pages/admin/AdminStudents.js
import React, { useState, useEffect } from 'react';
import Layout from '../../components/common/Layout';
import { usersAPI } from '../../services/api';

const AdminStudents = () => {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    usersAPI.getStudents()
      .then(r => setStudents(r.data.students || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = search
    ? students.filter(s =>
        s.full_name?.toLowerCase().includes(search.toLowerCase()) ||
        s.student_id?.toLowerCase().includes(search.toLowerCase()) ||
        s.email?.toLowerCase().includes(search.toLowerCase())
      )
    : students;

  const completionRate = (s) => {
    if (!s.total_bookings) return 0;
    return Math.round((s.completed / s.total_bookings) * 100);
  };

  return (
    <Layout title="Students" subtitle="Manage registered student accounts">
      <div className="stats-grid mb-3">
        <div className="stat-card">
          <div className="stat-icon blue">
            <svg style={{ width: 20, height: 20 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></svg>
          </div>
          <div><div className="stat-value">{students.length}</div><div className="stat-label">Total Students</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon green">
            <svg style={{ width: 20, height: 20 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
          </div>
          <div><div className="stat-value">{students.filter(s => s.is_active).length}</div><div className="stat-label">Active</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon yellow">
            <svg style={{ width: 20, height: 20 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
          </div>
          <div>
            <div className="stat-value">{students.reduce((a, s) => a + (s.total_bookings || 0), 0)}</div>
            <div className="stat-label">Total Bookings</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon indigo">
            <svg style={{ width: 20, height: 20 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22,12 18,12 15,21 9,3 6,12 2,12" /></svg>
          </div>
          <div>
            <div className="stat-value">{students.reduce((a, s) => a + (s.completed || 0), 0)}</div>
            <div className="stat-label">Completed Tests</div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Student Registry</div>
            <div className="card-subtitle">{filtered.length} student(s)</div>
          </div>
          <div style={{ width: 280 }}>
            <input className="form-control" placeholder="Search by name, ID, or email…"
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></svg>
            <p>No students found.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Student</th>
                  <th>Student ID</th>
                  <th>Email</th>
                  <th>Bookings</th>
                  <th>Completed</th>
                  <th>Completion Rate</th>
                  <th>Status</th>
                  <th>Registered</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s, i) => {
                  const rate = completionRate(s);
                  return (
                    <tr key={s.id}>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>{i + 1}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.8rem', flexShrink: 0 }}>
                            {s.full_name?.charAt(0).toUpperCase()}
                          </div>
                          <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{s.full_name}</span>
                        </div>
                      </td>
                      <td style={{ fontFamily: 'DM Mono, monospace', fontSize: '0.8375rem' }}>{s.student_id || '—'}</td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.8375rem' }}>{s.email}</td>
                      <td style={{ textAlign: 'center' }}>{s.total_bookings || 0}</td>
                      <td style={{ textAlign: 'center' }}>{s.completed || 0}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ flex: 1, height: 6, background: 'var(--border)', borderRadius: 99, overflow: 'hidden', minWidth: 60 }}>
                            <div style={{ width: `${rate}%`, height: '100%', background: rate >= 80 ? 'var(--secondary)' : rate >= 50 ? 'var(--warning)' : 'var(--danger)', borderRadius: 99 }} />
                          </div>
                          <span style={{ fontSize: '0.8rem', fontWeight: 600, minWidth: 32 }}>{rate}%</span>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${s.is_active ? 'badge-green' : 'badge-red'}`}>
                          {s.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>
                        {new Date(s.created_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default AdminStudents;
