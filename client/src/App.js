// client/src/App.js
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

// Pages
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import LandingPage from './pages/LandingPage';
import TrackPage from './pages/TrackPage';
import StudentDashboard from './pages/student/StudentDashboard';
import BookSlotPage from './pages/student/BookSlotPage';
import MyBookingsPage from './pages/student/MyBookingsPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminSchedules from './pages/admin/AdminSchedules';
import AdminBookings from './pages/admin/AdminBookings';
import AdminStudents from './pages/admin/AdminStudents';
import AdminSimulation from './pages/admin/AdminSimulation';
import AdminReports from './pages/admin/AdminReports';
import StaffDashboard from './pages/staff/StaffDashboard';
import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard';
import SuperAdminUsers from './pages/superadmin/SuperAdminUsers';
import BackButton from './components/common/BackButton';

const getSignedOutPath = () => {
  try {
    const storedUser = localStorage.getItem('user');
    if (storedUser && JSON.parse(storedUser).role === 'student') return '/track';
  } catch {
    // Invalid stored session data uses the staff login fallback.
  }
  return '/login';
};

const ProtectedRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen">Loading...</div>;
  if (!user) return <Navigate to={getSignedOutPath()} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/unauthorized" replace />;
  return children;
};

const RoleRouter = () => {
  const { user, loading } = useAuth();

  if (loading) return <div className="loading-screen">Loading...</div>;
  if (!user) return <Navigate to={getSignedOutPath()} />;

  switch (user.role) {
    case 'student': return <Navigate to="/student" />;
    case 'admin': return <Navigate to="/admin" />;
    case 'staff': return <Navigate to="/staff" />;
    case 'superadmin': return <Navigate to="/superadmin" />;
    default: return <Navigate to="/login" />;
  }
};

const UnauthorizedPage = () => (
  <div className="center-page">
    <BackButton className="center-back-button" />
    <div className="card text-center" style={{ maxWidth: 420 }}>
      <h2 style={{ marginBottom: '0.5rem' }}>Access Denied</h2>
      <p className="text-muted mb-2">Your account does not have permission to view this page.</p>
      <a className="btn btn-primary" href="/">Go to Dashboard</a>
    </div>
  </div>
);

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/track" element={<TrackPage />} />
          <Route path="/" element={<LandingPage />} />

          {/* Student */}
          <Route path="/student" element={<ProtectedRoute roles={['student']}><StudentDashboard /></ProtectedRoute>} />
          <Route path="/student/book" element={<ProtectedRoute roles={['student']}><BookSlotPage /></ProtectedRoute>} />
          <Route path="/student/bookings" element={<ProtectedRoute roles={['student']}><MyBookingsPage /></ProtectedRoute>} />

          {/* Admin */}
          <Route path="/admin" element={<ProtectedRoute roles={['admin', 'superadmin']}><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/schedules" element={<ProtectedRoute roles={['admin', 'superadmin']}><AdminSchedules /></ProtectedRoute>} />
          <Route path="/admin/bookings" element={<ProtectedRoute roles={['admin', 'superadmin']}><AdminBookings /></ProtectedRoute>} />
          <Route path="/admin/students" element={<ProtectedRoute roles={['admin', 'superadmin']}><AdminStudents /></ProtectedRoute>} />
          <Route path="/admin/simulation" element={<ProtectedRoute roles={['admin', 'superadmin']}><AdminSimulation /></ProtectedRoute>} />
          <Route path="/admin/reports" element={<ProtectedRoute roles={['admin', 'superadmin']}><AdminReports /></ProtectedRoute>} />

          {/* Staff */}
          <Route path="/staff" element={<ProtectedRoute roles={['staff', 'admin', 'superadmin']}><StaffDashboard /></ProtectedRoute>} />

          {/* Super Admin */}
          <Route path="/superadmin" element={<ProtectedRoute roles={['superadmin']}><SuperAdminDashboard /></ProtectedRoute>} />
          <Route path="/superadmin/users" element={<ProtectedRoute roles={['superadmin']}><SuperAdminUsers /></ProtectedRoute>} />

          {/* Fallbacks */}
          <Route path="/unauthorized" element={<UnauthorizedPage />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
