// client/src/pages/superadmin/SuperAdminUsers.js
import React, { useState, useEffect } from 'react';
import Layout from '../../components/common/Layout';
import { usersAPI } from '../../services/api';

const ROLES = ['student', 'staff', 'admin', 'superadmin'];

const roleColors = {
  student: 'badge-blue',
  admin: 'badge-yellow',
  staff: 'badge-green',
  superadmin: 'badge-red',
};

const UserModal = ({ user, onClose, onSuccess }) => {
  const isEdit = !!user;
  const [form, setForm] = useState({
    student_id: user?.student_id || '',
    full_name: user?.full_name || '',
    email: user?.email || '',
    role: user?.role || 'staff',
    password: '',
    is_active: user?.is_active ?? 1,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isEdit && !form.password) { setError('Password is required for new users.'); return; }
    setLoading(true); setError('');
    try {
      if (isEdit) {
        const payload = { full_name: form.full_name, email: form.email, role: form.role, is_active: form.is_active };
        if (form.password) payload.password = form.password;
        await usersAPI.update(user.id, payload);
      } else {
        await usersAPI.create(form);
      }
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.message || 'Operation failed.');
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">{isEdit ? `Edit User: ${user.full_name}` : 'Create New User'}</div>
          <button className="btn btn-icon" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="alert alert-error mb-2">{error}</div>}
            {!isEdit && (
              <div className="form-group">
                <label className="form-label">Student ID (optional)</label>
                <input className="form-control" placeholder="e.g. CA000000001"
                  value={form.student_id} onChange={e => setForm({ ...form, student_id: e.target.value })} />
                <small style={{ color: 'var(--text-muted)' }}>Use CA followed by 9 digits for student accounts.</small>
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input className="form-control" placeholder="Last, First M." value={form.full_name}
                onChange={e => setForm({ ...form, full_name: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Email *</label>
              <input className="form-control" type="email" placeholder="user@icct.edu.ph"
                value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Role *</label>
                <select className="form-control" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                  {ROLES.map(r => <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
                </select>
              </div>
              {isEdit && (
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select className="form-control" value={form.is_active} onChange={e => setForm({ ...form, is_active: parseInt(e.target.value) })}>
                    <option value={1}>Active</option>
                    <option value={0}>Inactive</option>
                  </select>
                </div>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">{isEdit ? 'New Password (leave blank to keep)' : 'Password *'}</label>
              <input className="form-control" type="password" placeholder="Min 6 characters"
                value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
                required={!isEdit} minLength={form.password ? 6 : undefined} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <><span className="spinner" />&nbsp;Saving...</> : isEdit ? 'Save Changes' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const SuperAdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [editUser, setEditUser] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [success, setSuccess] = useState('');
  const [confirmDeactivate, setConfirmDeactivate] = useState(null);

  const load = () => {
    setLoading(true);
    const params = { limit: 200 };
    if (roleFilter) params.role = roleFilter;
    usersAPI.getAll(params)
      .then(r => setUsers(r.data.users || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [roleFilter]);

  const handleDeactivate = async (user) => {
    try {
      await usersAPI.deactivate(user.id);
      setSuccess(`${user.full_name} has been deactivated.`);
      load();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to deactivate.');
    } finally { setConfirmDeactivate(null); }
  };

  const filtered = search
    ? users.filter(u =>
        u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
        u.email?.toLowerCase().includes(search.toLowerCase()) ||
        u.student_id?.toLowerCase().includes(search.toLowerCase())
      )
    : users;

  const countByRole = users.reduce((acc, u) => { acc[u.role] = (acc[u.role] || 0) + 1; return acc; }, {});

  return (
    <Layout title="User Management" subtitle="Manage all system accounts — admins, staff, and students">
      {success && <div className="alert alert-success mb-3">✅ {success}</div>}

      {/* Role count summary */}
      <div className="stats-grid mb-3">
        {[
          { label: 'Total Users', value: users.length, color: 'blue' },
          { label: 'Students', value: countByRole.student || 0, color: 'indigo' },
          { label: 'Admins', value: countByRole.admin || 0, color: 'yellow' },
          { label: 'Staff', value: countByRole.staff || 0, color: 'green' },
          { label: 'Super Admins', value: countByRole.superadmin || 0, color: 'red' },
          { label: 'Active', value: users.filter(u => u.is_active).length, color: 'green' },
        ].map((s, i) => (
          <div key={i} className="stat-card">
            <div className={`stat-icon ${s.color}`}>
              <svg style={{ width: 18, height: 18 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></svg>
            </div>
            <div><div className="stat-value">{s.value}</div><div className="stat-label">{s.label}</div></div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">All Users</div>
            <div className="card-subtitle">{filtered.length} user(s)</div>
          </div>
          <div style={{ display: 'flex', gap: '0.625rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input className="form-control" style={{ width: 220 }} placeholder="Search name, email, ID…"
              value={search} onChange={e => setSearch(e.target.value)} />
            <select className="form-control" style={{ width: 140 }} value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}>
              <option value="">All Roles</option>
              {ROLES.map(r => <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
            </select>
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
              <svg style={{ width: 16, height: 16 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              Add User
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></svg>
            <p>No users found.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>#</th><th>User</th><th>Student ID</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {filtered.map((u, i) => (
                  <tr key={u.id}>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>{i + 1}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.8rem', flexShrink: 0 }}>
                          {u.full_name?.charAt(0).toUpperCase()}
                        </div>
                        <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{u.full_name}</span>
                      </div>
                    </td>
                    <td style={{ fontFamily: 'DM Mono, monospace', fontSize: '0.8375rem', color: 'var(--text-muted)' }}>{u.student_id || '—'}</td>
                    <td style={{ fontSize: '0.8375rem', color: 'var(--text-secondary)' }}>{u.email}</td>
                    <td><span className={`badge ${roleColors[u.role] || 'badge-gray'}`} style={{ textTransform: 'capitalize' }}>{u.role}</span></td>
                    <td><span className={`badge ${u.is_active ? 'badge-green' : 'badge-red'}`}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                      {new Date(u.created_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.375rem' }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => setEditUser(u)}>Edit</button>
                        {u.is_active && (
                          <button className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)' }}
                            onClick={() => setConfirmDeactivate(u)}>
                            Deactivate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create modal */}
      {showCreate && (
        <UserModal
          user={null}
          onClose={() => setShowCreate(false)}
          onSuccess={() => { setShowCreate(false); setSuccess('User created successfully!'); load(); setTimeout(() => setSuccess(''), 3000); }}
        />
      )}

      {/* Edit modal */}
      {editUser && (
        <UserModal
          user={editUser}
          onClose={() => setEditUser(null)}
          onSuccess={() => { setEditUser(null); setSuccess('User updated successfully!'); load(); setTimeout(() => setSuccess(''), 3000); }}
        />
      )}

      {/* Deactivate confirm */}
      {confirmDeactivate && (
        <div className="modal-overlay" onClick={() => setConfirmDeactivate(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 380 }}>
            <div className="modal-header"><div className="modal-title">Confirm Deactivation</div></div>
            <div className="modal-body">
              <p>Are you sure you want to deactivate <strong>{confirmDeactivate.full_name}</strong>?</p>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 8 }}>
                The user will no longer be able to log in. This action can be reversed by editing the user.
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setConfirmDeactivate(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleDeactivate(confirmDeactivate)}>Deactivate</button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default SuperAdminUsers;
