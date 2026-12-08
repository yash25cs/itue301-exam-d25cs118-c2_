// App.jsx – the route table of the application.
import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import NavBar from './components/NavBar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import LoginPage from './pages/LoginPage.jsx';
import BookAppointmentPage from './pages/BookAppointmentPage.jsx';
import MyAppointmentsPage from './pages/MyAppointmentsPage.jsx';

// LAZY LOADING: DoctorPanel is NOT part of the main JavaScript bundle.
// Vite puts it in its own chunk (DoctorPanel-xxxx.js), and the browser downloads
// that file only the first time a doctor opens /doctor. Patients never download it.
const DoctorPanel = lazy(() => import('./pages/DoctorPanel.jsx'));

export default function App() {
  return (
    <div className="app-shell">
      <NavBar />
      <main className="container">
        <Routes>
          <Route path="/" element={<LoginPage />} />

          <Route
            path="/book"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <BookAppointmentPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-appointments"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <MyAppointmentsPage />
              </ProtectedRoute>
            }
          />

          {/* ProtectedRoute runs BEFORE Suspense, so a non-doctor is redirected to
              /my-appointments without ever downloading the DoctorPanel chunk. */}
          <Route
            path="/doctor"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <Suspense fallback={<div className="page-loader">Loading doctor tools…</div>}>
                  <DoctorPanel />
                </Suspense>
              </ProtectedRoute>
            }
          />

          {/* Any unknown URL goes back to the login page */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
