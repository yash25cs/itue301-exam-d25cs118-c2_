// components/ProtectedRoute.jsx
// Wraps a page so only logged-in users (optionally with a given role) can see it.
//   <ProtectedRoute allowedRoles={['doctor']}><DoctorPanel /></ProtectedRoute>
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { token, role } = useAuth();
  const location = useLocation();

  // Not logged in -> go to the login page.
  if (!token) {
    return <Navigate to="/" replace />;
  }

  // Logged in, but the wrong role -> send them to their own home page.
  // e.g. a patient opening /doctor is redirected to /my-appointments.
  if (allowedRoles && !allowedRoles.includes(role)) {
    const homeForRole = role === 'doctor' ? '/doctor' : '/my-appointments';
    if (homeForRole !== location.pathname) {
      return <Navigate to={homeForRole} replace />;
    }
    return <p className="alert alert-error">You do not have permission to view this page.</p>;
  }

  return children;
}
