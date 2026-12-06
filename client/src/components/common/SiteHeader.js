import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BackButton from './BackButton';

const imageAssets = require.context('../../assets', false, /\.(png|jpe?g)$/i);
const optionalAsset = (fileName) => (
  imageAssets.keys().includes(`./${fileName}`) ? imageAssets(`./${fileName}`) : null
);
const icctLogo = optionalAsset('icct-logo.jpg');

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', to: '/' },
  { id: 'register', label: 'Register', to: '/register' },
  { id: 'track', label: 'Track', to: '/track' },
];

const SiteHeader = ({ activeTab = 'none', showBackButton = true }) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const time = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const date = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <>
      <header className="landing-header">
        {showBackButton && <BackButton className="landing-back-button" />}
        <Link to="/" className="landing-logo" aria-label="ICCT Drug Testing home">
          {icctLogo ? (
            <img className="landing-logo-image" src={icctLogo} alt="ICCT Colleges Logo" />
          ) : (
            <span className="landing-logo-mark" aria-hidden="true">ICCT</span>
          )}
          <span>
            <strong>ICCT Colleges</strong>
            <small>Cainta Campus</small>
          </span>
        </Link>

        <h1>ICCT Drug Testing Online Queuing System</h1>

        <div className="landing-header-actions">
          <div className="landing-clock" aria-label={`${date}, ${time}`}>
            <strong>{time}</strong>
            <span>{date}</span>
          </div>
          <Link to="/login" className="landing-btn landing-btn-accent btn-accent">Admin Login</Link>
        </div>
      </header>

      <nav className="landing-nav" aria-label="Public navigation">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <Link
              key={item.id}
              to={item.to}
              className={isActive ? 'active' : undefined}
              aria-current={isActive ? 'page' : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
};

export default SiteHeader;
