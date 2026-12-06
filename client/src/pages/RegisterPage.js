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

const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    student_id: '',
    full_name: '',
    year_level: '',
    course: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: name === 'student_id' ? value.toUpperCase() : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      await register(form);
      navigate('/student/book', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="public-auth-page">
      <SiteHeader activeTab="register" />
      <div className="auth-page">
        <div className="auth-left">
        <div className="auth-hero">
          <div className="auth-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 4h16v16H4z" />
              <path d="M8 9h8M8 13h5M8 17h3" />
            </svg>
          </div>
          <p className="auth-kicker">ICCT Colleges Cainta Campus</p>
          <h1>Register once. Choose your schedule.</h1>
          <p className="auth-copy">
            No student password is required. Register your campus details, choose an available time,
            and manage your testing appointment online.
          </p>
          <div className="auth-feature-list auth-step-list">
            <div className="auth-feature-card">
              <span className="auth-feature-index">01</span>
              <div><p>Enter your student details</p><small>Use the same information recorded by ICCT.</small></div>
            </div>
            <div className="auth-feature-card">
              <span className="auth-feature-index">02</span>
              <div><p>Choose a testing slot</p><small>Select the date and time that works for you.</small></div>
            </div>
            <div className="auth-feature-card">
              <span className="auth-feature-index">03</span>
              <div><p>Save your queue number</p><small>Receive it after your first booking is confirmed.</small></div>
            </div>
          </div>
        </div>
        </div>

        <div className="auth-right">
        <div className="auth-card">
          <>
            <div className="auth-card-topline">Student registration</div>
            <div className="auth-logo">
              <h1>Create your student profile</h1>
              <p>Enter your campus details. No email or password needed.</p>
            </div>

            {error ? <div className="alert alert-error mb-2">{error}</div> : null}

            <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label className="form-label" htmlFor="student_id">Student ID</label>
                  <input
                    id="student_id"
                    className="form-control"
                    name="student_id"
                    placeholder="e.g. CA000000001"
                    value={form.student_id}
                    onChange={handleChange}
                    required
                    autoFocus
                    autoComplete="off"
                  />
                  <small className="form-hint">CA followed by 9 digits</small>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="full_name">Full Name</label>
                  <input
                    id="full_name"
                    className="form-control"
                    name="full_name"
                    placeholder="Last, First M."
                    value={form.full_name}
                    onChange={handleChange}
                    required
                    autoComplete="name"
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="year_level">Year Level</label>
                    <select id="year_level" className="form-control" name="year_level" value={form.year_level} onChange={handleChange} required>
                      <option value="">Select year</option>
                      {YEAR_LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="course">Course</label>
                    <select id="course" className="form-control" name="course" value={form.course} onChange={handleChange} required>
                      <option value="">Select course</option>
                      {COURSES.map((course) => <option key={course} value={course}>{course}</option>)}
                    </select>
                  </div>
                </div>

              <button className="btn btn-primary btn-lg auth-submit" type="submit" disabled={loading}>
                {loading ? <><span className="spinner" /> Registering...</> : 'Register and Choose a Slot'}
              </button>
            </form>

            <div className="auth-divider"><hr /><span>Already registered?</span><hr /></div>
            <Link to="/track" className="btn btn-secondary btn-lg auth-link-button">
              Track your appointment instead
            </Link>
            <Link to="/" className="auth-back-link">Back to overview</Link>
          </>
        </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
};

export default RegisterPage;
