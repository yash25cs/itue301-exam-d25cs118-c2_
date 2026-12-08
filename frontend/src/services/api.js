// services/api.js
// Every HTTP call to the Express backend lives here, so pages never build URLs themselves.
import axios from 'axios';

// VITE_API_URL comes from frontend/.env (Vite only exposes variables starting with VITE_).
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1',
  headers: { 'Content-Type': 'application/json' },
});

// Builds the Authorization header that authGuard on the server expects.
function withToken(token) {
  return { headers: { Authorization: `Bearer ${token}` } };
}

// ---------- Auth (public) ----------
export async function loginUser(email, password) {
  const response = await api.post('/auth/login', { email, password });
  return response.data; // { success, token, user }
}

export async function registerPatient(details) {
  const response = await api.post('/auth/register', details);
  return response.data;
}

// ---------- Doctors ----------
export async function getDoctors() {
  const response = await api.get('/doctors');
  return response.data; // { success, count, data: [...] }
}

export async function getMyDoctorProfile(token) {
  const response = await api.get('/doctors/me', withToken(token));
  return response.data;
}

export async function updateDoctorAvailability(token, doctorId, isAvailable) {
  const response = await api.patch(`/doctors/${doctorId}`, { isAvailable }, withToken(token));
  return response.data;
}

// ---------- Appointments ----------
export async function bookAppointment(token, bookingDetails) {
  const response = await api.post('/appointments', bookingDetails, withToken(token));
  return response.data; // { success, message, data: appointment }
}

export async function getMyAppointments(token) {
  const response = await api.get('/appointments/my', withToken(token));
  return response.data;
}

// appointmentId is the MongoDB _id (NOT the "MS..." appointment number).
export async function cancelAppointment(token, appointmentId) {
  const response = await api.patch(`/appointments/${appointmentId}/cancel`, {}, withToken(token));
  return response.data;
}

export async function getDoctorAppointments(token) {
  const response = await api.get('/appointments/doctor', withToken(token));
  return response.data;
}

export async function updateAppointmentStatus(token, appointmentId, status) {
  const response = await api.patch(`/appointments/${appointmentId}/status`, { status }, withToken(token));
  return response.data;
}

// ---------- Helpers for error handling ----------

// True when the server said "401 Unauthorized" (missing, invalid or expired token).
export function isUnauthorized(error) {
  return error.response?.status === 401;
}

// Picks the most useful message out of an Axios error.
export function getErrorMessage(error, fallbackMessage) {
  if (!error.response) {
    return 'Cannot reach the server. Is the backend running?';
  }
  const data = error.response.data || {};
  if (Array.isArray(data.errors) && data.errors.length > 0) {
    return `${data.message}: ${data.errors.join('; ')}`;
  }
  return data.message || fallbackMessage;
}

export default api;
