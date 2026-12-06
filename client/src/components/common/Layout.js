// client/src/components/common/Layout.js
import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import BackButton from './BackButton';

const Icons = {
  dashboard: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>,
  calendar: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/></svg>,
  bookmark: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>,
  users: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  chart: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>,
  activity: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22,12 18,12 15,21 9,3 6,12 2,12"/></svg>,
  file: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
  queue: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>,
  settings: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
  logout: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  cpu: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>,
  menu: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>,
  close: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
};

const navConfigs = {
  student: [
    { to: '/student', label: 'Dashboard', icon: Icons.dashboard, end: true },
    { to: '/student/book', label: 'Book a Slot', icon: Icons.calendar },
    { to: '/student/bookings', label: 'My Bookings', icon: Icons.bookmark },
  ],
  admin: [
    { label: 'Overview', items: [
      { to: '/admin', label: 'Dashboard', icon: Icons.dashboard, end: true },
    ]},
    { label: 'Management', items: [
      { to: '/admin/schedules', label: 'Schedules', icon: Icons.calendar },
      { to: '/admin/bookings', label: 'Bookings', icon: Icons.bookmark },
      { to: '/admin/students', label: 'Students', icon: Icons.users },
    ]},
    { label: 'Analytics', items: [
      { to: '/admin/simulation', label: 'Simulation', icon: Icons.cpu },
      { to: '/admin/reports', label: 'Reports', icon: Icons.file },
    ]},
  ],
  staff: [
    { to: '/staff', label: 'Queue Dashboard', icon: Icons.queue, end: true },
  ],
  superadmin: [
    { label: 'Overview', items: [
      { to: '/superadmin', label: 'Dashboard', icon: Icons.dashboard, end: true },
    ]},
    { label: 'System', items: [
      { to: '/superadmin/users', label: 'User Management', icon: Icons.users },
      { to: '/admin', label: 'Admin Panel', icon: Icons.settings },
    ]},
  ],
};

const Layout = ({ children, title, subtitle }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user) return null;

  const navItems = navConfigs[user.role] || navConfigs.student;
  const isGrouped = navItems.length > 0 && navItems[0].label && navItems[0].items;

  const handleLogout = () => { logout(); navigate('/login'); };
  const dashboardByRole = {
    student: '/student',
    admin: '/admin',
    staff: '/staff',
    superadmin: '/superadmin',
  };

  const initials = user.full_name?.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase() || 'U';

  const renderNavItem = (item, key) => (
    <NavLink
      key={key}
      to={item.to}
      end={item.end}
      onClick={() => setSidebarOpen(false)}
      className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
    >
      {item.icon}
      {item.label}
    </NavLink>
  );

  return (
    <div className={`app-layout${sidebarOpen ? ' sidebar-open' : ''}`}>
      <div className="mobile-header">
        <button className="btn-icon mobile-menu-btn" type="button" onClick={() => setSidebarOpen(true)} aria-label="Open navigation">
          {Icons.menu}
        </button>
        <div>
          <p className="mobile-brand">ICCT Cainta</p>
          <p className="mobile-role">{user.role}</p>
        </div>
      </div>
      {sidebarOpen && <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div>
            <h2>ICCT Cainta</h2>
            <p>Drug Testing System</p>
          </div>
          <button className="btn-icon sidebar-close" type="button" onClick={() => setSidebarOpen(false)} aria-label="Close navigation">
            {Icons.close}
          </button>
        </div>
        <nav className="sidebar-nav">
          {isGrouped
            ? navItems.map((group, i) => (
                <div key={i}>
                  <div className="sidebar-section-label">{group.label}</div>
                  {group.items.map((item, j) => renderNavItem(item, j))}
                </div>
              ))
            : navItems.map((item, i) => renderNavItem(item, i))
          }
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar">{initials}</div>
            <div className="sidebar-user-info">
              <p>{user.full_name}</p>
              <p>{user.role}</p>
            </div>
          </div>
          <button className="sidebar-link" style={{width:'100%',background:'none',border:'none',cursor:'pointer'}} onClick={handleLogout}>
            {Icons.logout} Logout
          </button>
        </div>
      </aside>
      <main className="main-content">
        {(title || subtitle) && (
          <div className="topbar">
            <div className="page-heading">
              <BackButton fallback={dashboardByRole[user.role] || '/'} />
              <div>
                {title && <h1 className="page-title">{title}</h1>}
                {subtitle && <p className="page-subtitle">{subtitle}</p>}
              </div>
            </div>
          </div>
        )}
        {children}
      </main>
    </div>
  );
};

export default Layout;
