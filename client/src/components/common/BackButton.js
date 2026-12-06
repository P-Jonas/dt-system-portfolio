import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const BackButton = ({ fallback = '/', className = '' }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const historyIndex = window.history.state?.idx ?? 0;
  const hasHistory = historyIndex > 0;
  const hasFallback = fallback && fallback !== location.pathname;
  const disabled = !hasHistory && !hasFallback;

  const handleBack = () => {
    if (hasHistory) {
      navigate(-1);
      return;
    }
    if (hasFallback) navigate(fallback, { replace: true });
  };

  return (
    <button
      className={`back-button ${className}`.trim()}
      type="button"
      onClick={handleBack}
      disabled={disabled}
      aria-label="Go back"
      title="Go back"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M19 12H5" />
        <path d="m12 19-7-7 7-7" />
      </svg>
    </button>
  );
};

export default BackButton;
