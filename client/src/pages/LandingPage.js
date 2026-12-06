import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SiteHeader from '../components/common/SiteHeader';
import SiteFooter from '../components/common/SiteFooter';

// NOTE: Place actual icct-logo.jpg and icct-campus.jpg files in
// client/src/assets/ for these to render correctly.
const imageAssets = require.context('../assets', false, /\.(png|jpe?g)$/i);
const optionalAsset = (fileName) => (
  imageAssets.keys().includes(`./${fileName}`) ? imageAssets(`./${fileName}`) : null
);
const icctCampus = optionalAsset('icct-campus.jpg');

const LandingPage = () => {
  const { user, loading } = useAuth();

  if (loading) return <div className="loading-screen">Loading...</div>;
  if (user) {
    const dashboardByRole = {
      student: '/student',
      admin: '/admin',
      staff: '/staff',
      superadmin: '/superadmin',
    };
    return <Navigate to={dashboardByRole[user.role] || '/login'} replace />;
  }

  return (
    <div className="landing-page">
      <SiteHeader activeTab="overview" showBackButton={false} />

      <main>
        <section id="overview" className="landing-hero">
          {icctCampus && (
            <img className="landing-hero-background" src={icctCampus} alt="" aria-hidden="true" />
          )}
          <div className="landing-hero-content">
            <p className="landing-campus">ICCT Colleges Cainta Campus</p>
            <h2>ICCT Drug Testing Online Queuing System</h2>
            <p>
              Book an available drug testing schedule and track your appointment status online.
            </p>
            <div className="landing-hero-actions">
              <Link to="/register" className="landing-btn landing-btn-accent landing-btn-lg">Schedule Now</Link>
              <Link to="/track" className="landing-btn landing-btn-outline landing-btn-lg">Track Appointment</Link>
            </div>
          </div>
          <div className="landing-hero-visual" aria-hidden="true">
            <div className="landing-queue-card">
              <span className="landing-status-dot" />
              <strong>Today’s Queue</strong>
              <p>Online scheduling keeps each time slot organized and easier to monitor.</p>
              <div className="landing-mini-row"><span>08:00 AM</span><b>Available</b></div>
              <div className="landing-mini-row"><span>09:00 AM</span><b>Filling</b></div>
              <div className="landing-mini-row"><span>10:00 AM</span><b>Available</b></div>
            </div>
          </div>
        </section>

        <section className="landing-panels" aria-label="Drug testing information">
          <article className="landing-panel">
            <h3>About Drug Testing at ICCT</h3>
            <div className="landing-info-item">
              <span>01</span>
              <div>
                <strong>Schedule Online</strong>
                <p>Students choose from available testing dates and time slots before going to campus.</p>
              </div>
            </div>
            <div className="landing-info-item">
              <span>02</span>
              <div>
                <strong>Queue Number Assigned</strong>
                <p>Each successful booking receives a queue number for smoother staff processing.</p>
              </div>
            </div>
            <div className="landing-info-item">
              <span>03</span>
              <div>
                <strong>Real-Time Monitoring</strong>
                <p>Staff can update appointment status from waiting to completed, missed, or pending sample.</p>
              </div>
            </div>
          </article>

          <article className="landing-panel landing-panel-blue">
            <h3>Important Information</h3>
            <div className="landing-checklist">
              <div>
                <strong>What to Bring</strong>
                <ul>
                  <li>Valid school ID</li>
                  <li>Confirmed schedule or queue number</li>
                  <li>Any required campus documents</li>
                </ul>
              </div>
              <div>
                <strong>Before Testing</strong>
                <ul>
                  <li>Arrive on or before your selected time slot</li>
                  <li>Follow staff instructions at the testing area</li>
                  <li>Check your booking status after testing</li>
                </ul>
              </div>
            </div>
          </article>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};

export default LandingPage;
