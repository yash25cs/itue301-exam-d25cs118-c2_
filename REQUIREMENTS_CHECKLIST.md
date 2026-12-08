# MediSlot – Examination Requirement Checklist (Set B)

Each requirement is mapped to the file(s) that implement it. ✅ = implemented and verified by the automated test (`npm run test:api`) or the production build. 🖐 = implemented, but needs manual evidence from a browser or Postman (screenshot).

> The official spec page (`dfms.charusat.ac.in/itue301/ue/SetB/`) could not be reached from the development machine (connection reset), so this checklist follows the detailed requirement list given in the project brief. Compare it with the official page before submitting.

## Task 1 – React components, routing and state management

| Requirement | Where | Status |
|---|---|---|
| Route `/` → LoginPage | `frontend/src/App.jsx` | ✅ |
| `/book` → BookAppointmentPage (protected) | `App.jsx`, `components/ProtectedRoute.jsx` | ✅ |
| `/my-appointments` → MyAppointmentsPage (protected) | `App.jsx`, `ProtectedRoute.jsx` | ✅ |
| `/doctor` → DoctorPanel, lazy, doctors only | `App.jsx` (`React.lazy`), `ProtectedRoute allowedRoles={['doctor']}` | ✅ |
| Navigation with React Router `Link` (no reload) | `components/NavBar.jsx`, pages | ✅ |
| AuthContext with `user, token, role, login(), logout()` | `context/AuthContext.jsx` | ✅ |
| Reusable AppointmentCard with the 8 props | `components/AppointmentCard.jsx` | ✅ |
| Date formatted DD/MM/YYYY | `AppointmentCard.jsx → formatDate()` | ✅ |
| Status colour-map object (blue/teal/orange/green/grey) | `AppointmentCard.jsx → STATUS_COLORS` | ✅ |
| VIDEO tag only for video visits | `AppointmentCard.jsx` | ✅ |
| Cancel button only when `booked`; calls `onCancel(appointmentNo)` | `AppointmentCard.jsx` | ✅ |
| AppointmentCard makes no API calls | `AppointmentCard.jsx` (no imports from services) | ✅ |
| Controlled inputs: doctor, date, time slot, visit type | `pages/BookAppointmentPage.jsx → formData` | ✅ |
| 8 allowed time slots | `BookAppointmentPage.jsx → TIME_SLOTS` | ✅ |
| Fee: in-person 100%, video 80% rounded, computed during render | `BookAppointmentPage.jsx → payableFee` | ✅ |

## Task 2 – API integration and lazy loading

| Requirement | Where | Status |
|---|---|---|
| `VITE_API_URL` env variable | `frontend/.env.example`, `services/api.js` | ✅ |
| Fetch appointments with `useEffect` + JWT | `MyAppointmentsPage.jsx`, `api.js → getMyAppointments(token)` | ✅ |
| `appointments`, `loading`, `error` states | `MyAppointmentsPage.jsx` | ✅ |
| Loading, empty and error messages | `MyAppointmentsPage.jsx` | ✅ 🖐 |
| Exact text "Unable to load your appointments. Please try again." | `MyAppointmentsPage.jsx` | ✅ |
| 401 → logout + redirect to `/` | `MyAppointmentsPage.jsx`, `BookAppointmentPage.jsx`, `DoctorPanel.jsx` | ✅ 🖐 |
| Two combined client-side filters (status + visit type), no extra requests | `MyAppointmentsPage.jsx → visibleAppointments` | ✅ 🖐 |
| Cancel updates state from API response (no re-fetch) | `MyAppointmentsPage.jsx → confirmCancel()` | ✅ |
| Booking form shows appointment number or error | `BookAppointmentPage.jsx` | ✅ 🖐 |
| `React.lazy` + `Suspense`, fallback "Loading doctor tools…" | `App.jsx` | ✅ |
| Non-doctor redirected from `/doctor` to `/my-appointments` | `ProtectedRoute.jsx` | ✅ 🖐 |
| Separate DoctorPanel build chunk | `npm run build` output (see README) | ✅ |
| Bundle size before vs after (real measurements) | README → Lazy-loading measurement | ✅ |
| DevTools Slow 3G verification instructions | README | 🖐 |

## Task 3 – Express REST API and authentication

| Requirement | Where | Status |
|---|---|---|
| 8 mandatory endpoints | `routes/*.js`, `controllers/*.js` | ✅ |
| bcrypt hashing | `authController.js`, `seed.js` | ✅ |
| Registration always assigns `patient` | `authController.register` | ✅ |
| JWT `{ id, role }`, 1-hour expiry | `authController.createToken` | ✅ |
| No password hashes in responses | `User.password select:false`, `toPublicUser()` | ✅ |
| `requestLogger` global, `res.on('finish')`, method/path/status/duration | `middleware/requestLogger.js`, `server.js` | ✅ |
| `authGuard` Bearer → `req.user`, 401 missing/expired/invalid | `middleware/authGuard.js` | ✅ |
| `authorize(...roles)` → 403 | `middleware/authorize.js` | ✅ |
| `validateAppointment` (ObjectId, date, past, slot, visit type) before DB | `middleware/validateAppointment.js` | ✅ |
| 404 handler + global error handler last | `middleware/errorHandler.js`, `server.js` | ✅ |
| Structured JSON errors, no stack traces | `errorHandler.js` | ✅ |
| Status codes 200/201/400/401/403/404/409/500 | controllers + middleware | ✅ |
| Richardson Maturity Model explanation | README | ✅ |

## Task 4 – MongoDB schemas and business logic

| Requirement | Where | Status |
|---|---|---|
| User / Doctor / Appointment schemas with timestamps | `models/*.js` | ✅ |
| Collections `users`, `doctors`, `appointments` | `collection` option in each schema | ✅ |
| User fields + validation (unique lowercase email, `select:false`, 10-digit phone, role enum/default) | `models/User.js` | ✅ |
| Doctor fields (fee 100–5000, isAvailable default true) | `models/Doctor.js` | ✅ |
| Appointment fields, enums and defaults | `models/Appointment.js` | ✅ |
| Index `{doctorId:1, date:1, timeSlot:1}` | `models/Appointment.js` (unique partial) | ✅ |
| Index `{patientId:1, date:-1}` | `models/Appointment.js` | ✅ |
| Reject unavailable / nonexistent doctor | `appointmentController.createAppointment` | ✅ |
| 409 on double booking (including concurrent requests) | controller + unique partial index | ✅ |
| Ignore client fee, compute on server | `calculateFee()` | ✅ |
| Unique `MS…` appointment number | `generateAppointmentNo()` + unique index | ✅ |
| Date normalised to midnight UTC | `validateAppointment.toUtcMidnight()` | ✅ |
| Cancel only by owner, only when booked | `cancelAppointment` | ✅ |
| Cancelled slots can be re-booked | partial index + `$ne: 'cancelled'` check | ✅ |
| Card number → DB id mapping for cancellation | `MyAppointmentsPage.handleCancelClick` | ✅ |
| Status progression only forward, one step | `utils/constants.NEXT_STATUS`, `updateAppointmentStatus` | ✅ |
| `/my`: own records, newest first, populate doctor name + specialization | `getMyAppointments` | ✅ |
| ValidationError / 11000 / CastError handling | `errorHandler.js` | ✅ |
| Seed: ≥3 doctors incl. 1 unavailable, sample patient + doctor logins with hashed passwords | `seed.js` | ✅ |

## Task 5 – Caching and event-driven architecture

| Requirement | Where | Status |
|---|---|---|
| node-cache TTL 60 s | `utils/cache.js` | ✅ |
| Key `doctors:all` | `utils/cache.js` | ✅ |
| `X-Cache: HIT / MISS` | `doctorController.getDoctors` | ✅ |
| Invalidate after availability update | `doctorController.updateDoctor → cache.del` | ✅ |
| Custom class extending EventEmitter, one shared instance | `events/appointmentEvents.js` | ✅ |
| Emit `appointment-booked` with number, doctor name, date, slot | `createAppointment` | ✅ |
| Listener with 2 s async delay, timestamped start/finish logs, try/catch | `listeners/reminderListener.js` | ✅ |
| Listener registered once at startup | `server.js → registerReminderListener()` (guard flag) | ✅ |
| 201 returned without waiting; console proves order | server log (see README) | ✅ 🖐 |
| Scaling analysis (cache, events, race) with Redis / queue / DB constraint, stateless design | README | ✅ |

## Deliverables

| Item | Where | Status |
|---|---|---|
| README with all required sections | `README.md` | ✅ |
| Postman collection | `postman/MediSlot.postman_collection.json` | ✅ |
| VIVA questions (48) | `VIVA.md` | ✅ |
| Report template | `REPORT_TEMPLATE.md` → export as `[RollNo]_SetB_Report.pdf` | ✅ |
| 9 screenshots | You capture them (see REPORT_TEMPLATE.md) | 🖐 |
| Public GitHub repo `itue301-exam-[roll-number]-[batch]` | README → Submission | 🖐 |
