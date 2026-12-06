// client/src/pages/admin/AdminSchedules.js
import React, { useState, useEffect } from 'react';
import Layout from '../../components/common/Layout';
import { slotsAPI } from '../../services/api';
import { formatAppDate, parseAppDate } from '../../utils/date';

const formatDate = (d) => formatAppDate(d, { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' });
const formatTime = (t) => { if (!t) return ''; const [h, m] = t.split(':'); const hour = parseInt(h); return `${hour > 12 ? hour - 12 : hour || 12}:${m} ${hour >= 12 ? 'PM' : 'AM'}`; };

const DEFAULT_SLOTS = [
  { start_time: '08:00', end_time: '09:00', capacity: 20 },
  { start_time: '09:00', end_time: '10:00', capacity: 20 },
  { start_time: '10:00', end_time: '11:00', capacity: 20 },
  { start_time: '13:00', end_time: '14:00', capacity: 20 },
  { start_time: '14:00', end_time: '15:00', capacity: 20 },
];

const CreateScheduleModal = ({ onClose, onSuccess }) => {
  const [form, setForm] = useState({ test_date: '', description: '' });
  const [slots, setSlots] = useState(DEFAULT_SLOTS.map(s => ({ ...s })));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const addSlot = () => setSlots([...slots, { start_time: '', end_time: '', capacity: 20 }]);
  const removeSlot = (i) => setSlots(slots.filter((_, idx) => idx !== i));
  const updateSlot = (i, field, value) => {
    const updated = [...slots];
    updated[i] = { ...updated[i], [field]: value };
    setSlots(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.test_date) { setError('Please select a date.'); return; }
    if (slots.length === 0) { setError('Add at least one time slot.'); return; }
    setLoading(true); setError('');
    try {
      await slotsAPI.create({ ...form, slots });
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create schedule.');
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 640 }}>
        <div className="modal-header">
          <div className="modal-title">Create New Schedule</div>
          <button className="btn btn-icon" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
            {error && <div className="alert alert-error mb-2">{error}</div>}
            <div className="form-row mb-2">
              <div className="form-group">
                <label className="form-label">Testing Date *</label>
                <input className="form-control" type="date" value={form.test_date}
                  min={new Date().toISOString().split('T')[0]}
                  onChange={e => setForm({ ...form, test_date: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Description (optional)</label>
                <input className="form-control" placeholder="e.g. Batch 1 - Regular Testing"
                  value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <label className="form-label" style={{ margin: 0 }}>Time Slots ({slots.length})</label>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addSlot}>+ Add Slot</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
              {slots.map((slot, i) => (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 100px 36px', gap: '0.5rem', alignItems: 'flex-end', background: 'var(--bg)', padding: '0.75rem', borderRadius: 8 }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Start Time</label>
                    <input className="form-control" type="time" value={slot.start_time}
                      onChange={e => updateSlot(i, 'start_time', e.target.value)} required />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>End Time</label>
                    <input className="form-control" type="time" value={slot.end_time}
                      onChange={e => updateSlot(i, 'end_time', e.target.value)} required />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Capacity</label>
                    <input className="form-control" type="number" min="1" max="100" value={slot.capacity}
                      onChange={e => updateSlot(i, 'capacity', parseInt(e.target.value))} required />
                  </div>
                  <button type="button" className="btn btn-icon" style={{ color: 'var(--danger)', borderColor: 'var(--danger-light)' }}
                    onClick={() => removeSlot(i)} disabled={slots.length === 1}>✕</button>
                </div>
              ))}
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <><span className="spinner" />&nbsp;Creating...</> : 'Create Schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const EditSlotModal = ({ slot, onClose, onSuccess }) => {
  const [capacity, setCapacity] = useState(slot.capacity);
  const [status, setStatus] = useState(slot.status);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    setLoading(true); setError('');
    try {
      await slotsAPI.update(slot.id, { capacity, status });
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.message || 'Update failed.');
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <div className="modal-title">Edit Slot</div>
          <button className="btn btn-icon" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          {error && <div className="alert alert-error mb-2">{error}</div>}
          <div className="alert alert-info mb-3" style={{ fontSize: '0.8375rem' }}>
            Slot: <strong>{formatTime(slot.start_time)} – {formatTime(slot.end_time)}</strong>
            &nbsp;· Currently {slot.booked_count} booked
          </div>
          <div className="form-group">
            <label className="form-label">Capacity</label>
            <input className="form-control" type="number" min={slot.booked_count} max="200"
              value={capacity} onChange={e => setCapacity(parseInt(e.target.value))} />
            <p className="form-hint">Cannot be less than current bookings ({slot.booked_count})</p>
          </div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select className="form-control" value={status} onChange={e => setStatus(e.target.value)}>
              <option value="available">Available</option>
              <option value="full">Full</option>
              <option value="closed">Closed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={loading}>
            {loading ? <><span className="spinner" />&nbsp;Saving...</> : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};

const AdminSchedules = () => {
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editSlot, setEditSlot] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [success, setSuccess] = useState('');

  const load = () => {
    setLoading(true);
    slotsAPI.getAllAdmin().then(r => setSchedules(r.data.schedules || []))
      .catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const toggleExpand = (id) => setExpanded(prev => ({ ...prev, [id]: !prev[id] }));

  const handleDeactivate = async (id) => {
    if (!window.confirm('Deactivate this schedule? Students will no longer see it.')) return;
    try {
      await slotsAPI.delete(id);
      setSuccess('Schedule deactivated.');
      load();
      setTimeout(() => setSuccess(''), 3000);
    } catch { }
  };

  const slotStatusBadge = (s) => {
    const map = { available: 'badge-green', full: 'badge-red', closed: 'badge-gray', cancelled: 'badge-red' };
    return map[s] || 'badge-gray';
  };

  return (
    <Layout title="Schedules" subtitle="Create and manage drug testing schedules">
      {success && <div className="alert alert-success mb-3">✅ {success}</div>}

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">All Schedules</div>
            <div className="card-subtitle">{schedules.length} schedule(s)</div>
          </div>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <svg style={{ width: 16, height: 16 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            New Schedule
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" /></div>
        ) : schedules.length === 0 ? (
          <div className="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
            <p>No schedules yet. Create the first one!</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {schedules.map(s => {
              const utilPct = s.total_capacity > 0 ? Math.round((s.total_bookings / s.total_capacity) * 100) : 0;
              const isExpanded = expanded[s.id];
              const scheduleDate = parseAppDate(s.test_date);
              const isPast = scheduleDate ? scheduleDate < new Date(new Date().toDateString()) : false;
              return (
                <div key={s.id} style={{ border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
                  {/* Schedule header row */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem 1.25rem', background: s.is_active ? 'var(--surface)' : 'var(--bg)', flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.9375rem' }}>{formatDate(s.test_date)}</span>
                        {!s.is_active && <span className="badge badge-red">Deactivated</span>}
                        {isPast && s.is_active && <span className="badge badge-gray">Past</span>}
                        {s.description && <span style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>{s.description}</span>}
                      </div>
                      <div style={{ display: 'flex', gap: '1.5rem', marginTop: '0.375rem', fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                        <span>{s.total_slots} slots</span>
                        <span>{s.total_bookings || 0}/{s.total_capacity || 0} booked</span>
                        <span>Created by {s.created_by_name || 'System'}</span>
                      </div>
                    </div>
                    {/* Utilization bar */}
                    <div style={{ width: 120 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                        <span>Utilization</span><span style={{ fontWeight: 600 }}>{utilPct}%</span>
                      </div>
                      <div style={{ height: 6, background: 'var(--border)', borderRadius: 99, overflow: 'hidden' }}>
                        <div style={{ width: `${utilPct}%`, height: '100%', background: utilPct >= 90 ? 'var(--danger)' : utilPct >= 70 ? 'var(--warning)' : 'var(--secondary)', borderRadius: 99 }} />
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => toggleExpand(s.id)}>
                        {isExpanded ? '▲ Hide Slots' : '▼ View Slots'}
                      </button>
                      {s.is_active && <button className="btn btn-danger btn-sm" onClick={() => handleDeactivate(s.id)}>Deactivate</button>}
                    </div>
                  </div>

                  {/* Slots table */}
                  {isExpanded && (
                    <div style={{ borderTop: '1px solid var(--border)', background: 'var(--bg)' }}>
                      <table>
                        <thead>
                          <tr>
                            <th>Time Slot</th><th>Capacity</th><th>Booked</th><th>Available</th><th>Status</th><th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(s.slots || []).map(slot => (
                            <tr key={slot.id}>
                              <td><strong>{formatTime(slot.start_time)}</strong> – {formatTime(slot.end_time)}</td>
                              <td>{slot.capacity}</td>
                              <td>{slot.booked_count}</td>
                              <td>{slot.capacity - slot.booked_count}</td>
                              <td><span className={`badge ${slotStatusBadge(slot.status)}`}>{slot.status}</span></td>
                              <td>
                                <button className="btn btn-secondary btn-sm" onClick={() => setEditSlot(slot)}>Edit</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showCreate && (
        <CreateScheduleModal
          onClose={() => setShowCreate(false)}
          onSuccess={() => { setShowCreate(false); setSuccess('Schedule created successfully!'); load(); setTimeout(() => setSuccess(''), 3000); }}
        />
      )}

      {editSlot && (
        <EditSlotModal
          slot={editSlot}
          onClose={() => setEditSlot(null)}
          onSuccess={() => { setEditSlot(null); setSuccess('Slot updated.'); load(); setTimeout(() => setSuccess(''), 3000); }}
        />
      )}
    </Layout>
  );
};

export default AdminSchedules;
