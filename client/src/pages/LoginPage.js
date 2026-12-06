// client/src/pages/LoginPage.js
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SiteHeader from '../components/common/SiteHeader';
import SiteFooter from '../components/common/SiteFooter';

const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const user = await login(form.email, form.password);
      switch (user.role) {
        case 'student': navigate('/student'); break;
        case 'admin': navigate('/admin'); break;
        case 'staff': navigate('/staff'); break;
        case 'superadmin': navigate('/superadmin'); break;
        default: navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="public-auth-page">
      <SiteHeader activeTab="none" />
      <div className="auth-page">
        <div className="auth-left">
        <div className="auth-hero">
          <div className="auth-brand-mark">
            <svg style={{width:28,height:28,color:'#fff'}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
          </div>
          <p className="auth-kicker">ICCT Colleges Cainta Campus</p>
          <h1>Drug Testing Queue System</h1>
          <p className="auth-copy">
            Optimized scheduling with queue simulation for faster, clearer, and more organized student drug testing.
          </p>

          <div className="auth-metrics">
            <div><strong>3</strong><span>Queue Strategies</span></div>
            <div><strong>DES</strong><span>Simulation Engine</span></div>
            <div><strong>Live</strong><span>Role Dashboards</span></div>
          </div>

          <div className="auth-feature-list">
            {[
              { title: 'Online Scheduling', desc: 'Students reserve available testing slots before arriving.' },
              { title: 'Live Queue Status', desc: 'Staff can call, pause, resume, and complete queue entries.' },
              { title: 'Analytics Reports', desc: 'Admins can review utilization, completion, and simulation results.' },
            ].map((f, i) => (
              <div key={i} className="auth-feature-card">
                <span className="auth-feature-index">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <p>{f.title}</p>
                  <small>{f.desc}</small>
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>

        <div className="auth-right">
        <div className="auth-card">
          <div className="auth-card-topline">Secure system access</div>
          <div className="auth-logo">
            <h1>Welcome back</h1>
            <p>Sign in to your account to continue</p>
          </div>

          {error && <div className="alert alert-error mb-2">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                className="form-control"
                type="email"
                name="email"
                placeholder="you@icct.edu.ph"
                value={form.email}
                onChange={handleChange}
                required
                autoFocus
                autoComplete="email"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                className="form-control"
                type="password"
                name="password"
                placeholder="Enter your password"
                value={form.password}
                onChange={handleChange}
                required
                autoComplete="current-password"
              />
            </div>
            <button className="btn btn-primary btn-lg" style={{width:'100%',marginTop:'0.5rem'}} type="submit" disabled={loading}>
              {loading ? <><span className="spinner"/>&nbsp;Signing in...</> : 'Sign In'}
            </button>
          </form>

          <p style={{marginTop:'1.5rem',textAlign:'center'}}>
            Student? <Link to="/register" style={{textDecoration:'underline'}}>Register</Link> or{' '}
            <Link to="/track" style={{textDecoration:'underline'}}>track your appointment</Link>.
          </p>

        </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
};

export default LoginPage;
