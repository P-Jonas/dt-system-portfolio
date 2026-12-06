import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SiteHeader from '../components/common/SiteHeader';
import SiteFooter from '../components/common/SiteFooter';

const YEAR_LEVELS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
const COURSES = [
  'BS Information Technology',
  'BS Computer Science',
  'BS Criminology',
  'BS Nursing',
  'BS Business Administration',
  'BS Hospitality Management',
  'Other',
];

const TrackPage = () => {
  const { track } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('ticket');
  const [form, setForm] = useState({
    ticket_number: '',
    student_id: '',
    year_level: '',
    course: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    const uppercase = name === 'ticket_number' || name === 'student_id';
    setForm((current) => ({ ...current, [name]: uppercase ? value.toUpperCase() : value }));
  };

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    const payload = mode === 'ticket'
      ? { ticket_number: form.ticket_number }
      : {
          student_id: form.student_id,
          year_level: form.year_level,
          course: form.course,
        };

    try {
      await track(payload);
      navigate('/student');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to access your appointment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="public-auth-page">
      <SiteHeader activeTab="track" />
      <div className="auth-page">
        <div className="auth-left">
        <div className="auth-hero">
          <div className="auth-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4M8 11h6M11 8v6" />
            </svg>
          </div>
          <p className="auth-kicker">ICCT Colleges Cainta Campus</p>
          <h1>Find your appointment.</h1>
          <p className="auth-copy">
            Enter your queue number for quick access. If your queue number is unavailable, recover your account
            using the same student details entered during registration.
          </p>
          <div className="track-help-panel">
            <strong>Keep your queue number private</strong>
            <p>Your queue number opens your booking dashboard. Share it only with authorized campus staff.</p>
          </div>
        </div>
        </div>

        <div className="auth-right">
        <div className="auth-card">
          <div className="auth-card-topline">Student appointment access</div>
          <div className="auth-logo">
            <h1>Track your appointment</h1>
            <p>Use your queue number or recover access with your student details.</p>
          </div>

          <div className="tabs track-tabs" role="tablist" aria-label="Tracking method">
            <button
              className={`tab-btn ${mode === 'ticket' ? 'active' : ''}`}
              type="button"
              role="tab"
              aria-selected={mode === 'ticket'}
              onClick={() => changeMode('ticket')}
            >
              Queue Number
            </button>
            <button
              className={`tab-btn ${mode === 'recovery' ? 'active' : ''}`}
              type="button"
              role="tab"
              aria-selected={mode === 'recovery'}
              onClick={() => changeMode('recovery')}
            >
              Student ID Recovery
            </button>
          </div>

          {error ? <div className="alert alert-error mb-2">{error}</div> : null}

          <form onSubmit={handleSubmit}>
            {mode === 'ticket' ? (
              <div className="form-group">
                <label className="form-label" htmlFor="ticket_number">Queue Number</label>
                <input
                  id="ticket_number"
                  className="form-control ticket-input"
                  name="ticket_number"
                  placeholder="e.g. DT-K3P9XH"
                  value={form.ticket_number}
                  onChange={handleChange}
                  required
                  autoFocus
                  autoComplete="off"
                />
                <small className="form-hint">Your queue number begins with DT-</small>
              </div>
            ) : (
              <>
                <div className="form-group">
                  <label className="form-label" htmlFor="recovery_student_id">Student ID</label>
                  <input
                    id="recovery_student_id"
                    className="form-control"
                    name="student_id"
                  placeholder="e.g. CA000000001"
                    value={form.student_id}
                    onChange={handleChange}
                    required
                    autoFocus
                    autoComplete="off"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="recovery_year_level">Year Level</label>
                  <select id="recovery_year_level" className="form-control" name="year_level" value={form.year_level} onChange={handleChange} required>
                    <option value="">Select year</option>
                    {YEAR_LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="recovery_course">Course</label>
                  <select id="recovery_course" className="form-control" name="course" value={form.course} onChange={handleChange} required>
                    <option value="">Select course</option>
                    {COURSES.map((course) => <option key={course} value={course}>{course}</option>)}
                  </select>
                </div>
              </>
            )}

            <button className="btn btn-primary btn-lg auth-submit" type="submit" disabled={loading}>
              {loading ? <><span className="spinner" /> Checking...</> : 'Access Appointment'}
            </button>
          </form>

          <div className="auth-divider"><hr /><span>Need a queue number?</span><hr /></div>
          <Link to="/register" className="btn btn-secondary btn-lg auth-link-button">
            Register and book your first appointment
          </Link>
          <Link to="/" className="auth-back-link">Back to overview</Link>
        </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
};

export default TrackPage;
