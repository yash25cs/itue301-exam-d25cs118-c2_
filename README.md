# MediSlot – Clinic Appointment Booking System

A full-stack **MERN** application built for the ITUE301 *Advanced Web Development Frameworks* practical examination (Set B, CHARUSAT).
Patients register, browse doctors, and book, filter and cancel appointments. Doctors manage their availability and move each appointment through a fixed status flow. The doctor list is cached, and appointment reminders run asynchronously through an event emitter.

---

## Contents
1. [Features](#features)
2. [Technology stack](#technology-stack)
3. [Folder structure](#folder-structure)
4. [How frontend, backend and MongoDB communicate](#how-frontend-backend-and-mongodb-communicate)
5. [Installation and running](#installation-and-running)
6. [Sample login credentials](#sample-development-login-credentials)
7. [API endpoints](#api-endpoints)
8. [Middleware, schemas and components explained](#middleware-schemas-and-components-explained)
9. [Richardson Maturity Model](#richardson-maturity-model)
10. [Testing](#testing)
11. [Lazy-loading measurement](#lazy-loading-measurement-task-2)
12. [Cache measurement](#cache-measurement-task-5)
13. [Event-driven reminder](#event-driven-reminder-task-5)
14. [Scaling analysis](#scaling-analysis-3-instances-behind-a-load-balancer)
15. [Submission guide](#submission-guide)

---

## Features

**Patients**
- Register (always as *patient*) and log in with JWT. The phone field accepts digits only, is limited to exactly 10 digits (a pasted `+91` or leading `0` is stripped), and shows a live `n/10 digits` counter.
- A short fade-and-slide transition (350 ms, pure CSS) plays when moving between pages, and a fade plays when switching between the Login and Register tabs. It is turned off automatically for users who choose "reduce motion" in their operating system.
- See every doctor's specialization, consultation fee and availability.
- Book an appointment with a controlled form: doctor, date, one of 8 time slots, in-person or video. The payable fee updates live, and video costs 80%.
- See their own appointments as cards with coloured status badges and a VIDEO tag, and filter by status **and** visit type at the same time, without calling the server again.
- Cancel a *booked* appointment after a confirmation dialog.

**Doctors**
- Lazy-loaded Doctor Panel.
- Turn availability on or off (this invalidates the doctor cache).
- Move appointments forward: `booked → checked-in → in-consultation → completed`.

**Server-side rules**
- bcrypt password hashing and a JWT (`{ id, role }`, 1 hour).
- Role-based access (401 vs 403).
- Booking validation before any database work.
- Double-booking prevention, including simultaneous requests, through a unique partial index. Cancelled slots can be booked again.
- The fee is always calculated on the server.
- Unique `MS…` appointment numbers.
- Dates normalised to midnight UTC.
- 60-second node-cache with an `X-Cache` header.
- An EventEmitter SMS reminder that never delays the HTTP response.

## Design

The interface uses a **"clinic paper"** style instead of a generic dashboard template:

- **Background:** white and light-blue "chart paper" (a faint 24px grid).
- **Colours:** navy ink for text and structure, teal used only for actions.
- **Type:** headings and large numbers in **Newsreader** (serif), body text in **IBM Plex Sans**, and times, fees and appointment numbers in **IBM Plex Mono**. The fonts are self-hosted through `@fontsource` npm packages, so they work offline.
- **Appointment cards** are tickets: a stub with the day and time, a perforated edge, and a status tag tinted from the `STATUS_COLORS` map.
- **Booking page:** three numbered steps (doctor, date and time, visit type) built from real radio inputs, next to an **appointment slip** that works like a receipt. It shows the consultation fee, the video reduction and the payable total.
- **Doctor Panel:** an on/off availability switch, one strip of status counts, and an appointment register table.
- **Login page:** four patient benefits with line icons (three-step booking, video visits at 80% of the fee, online cancellation, specialties). Each one describes a real feature of the app; there are no invented statistics or reviews.
- **No gradients or glass effects.** Rounded corners and shadows are kept subtle.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite, JavaScript/JSX, React Router DOM, `useState` / `useEffect` / `useContext`, `React.lazy` + `Suspense`, Axios, plain CSS, `@fontsource` fonts (Newsreader, IBM Plex Sans/Mono) |
| Backend | Node.js, Express 5, Mongoose 9, jsonwebtoken, bcrypt, node-cache, Node.js `EventEmitter`, dotenv, cors |
| Database | MongoDB (database `medislot`, collections `users`, `doctors`, `appointments`) |
| Tooling | Postman collection, automated API test script (`npm run test:api`) |

## Folder structure

```
AWDF_Exam/
├── README.md                     ← this file
├── VIVA.md                       ← 48 likely viva questions with answers
├── REQUIREMENTS_CHECKLIST.md     ← each exam task mapped to files
├── REPORT_TEMPLATE.md            ← template for [RollNo]_SetB_Report.pdf
├── .gitignore
├── postman/
│   └── MediSlot.postman_collection.json
├── backend/
│   ├── server.js                 ← Express app + middleware order + startup
│   ├── seed.js                   ← sample doctors / patients / appointments (hashed passwords)
│   ├── .env.example
│   ├── package.json
│   ├── config/db.js              ← mongoose.connect()
│   ├── models/
│   │   ├── User.js
│   │   ├── Doctor.js
│   │   └── Appointment.js        ← compound indexes live here
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── doctorController.js
│   │   └── appointmentController.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── doctorRoutes.js
│   │   └── appointmentRoutes.js
│   ├── middleware/
│   │   ├── requestLogger.js
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── validateAppointment.js
│   │   └── errorHandler.js       ← notFound + errorHandler
│   ├── events/appointmentEvents.js
│   ├── listeners/reminderListener.js
│   ├── utils/
│   │   ├── cache.js              ← node-cache (TTL 60 s), key "doctors:all"
│   │   └── constants.js          ← time slots, statuses, status flow
│   └── scripts/smokeTest.js      ← automated end-to-end API test
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── .env.example
    ├── package.json
    ├── public/favicon.svg
    └── src/
        ├── main.jsx
        ├── App.jsx               ← routes + React.lazy(DoctorPanel)
        ├── index.css
        ├── context/AuthContext.jsx
        ├── services/api.js       ← all Axios calls
        ├── components/
        │   ├── AppointmentCard.jsx
        │   ├── NavBar.jsx
        │   ├── ProtectedRoute.jsx
        │   └── ConfirmDialog.jsx
        └── pages/
            ├── LoginPage.jsx
            ├── BookAppointmentPage.jsx
            ├── MyAppointmentsPage.jsx
            └── DoctorPanel.jsx
```

## How frontend, backend and MongoDB communicate

```
 Browser (React, :5173)                Express API (:5000)                         MongoDB (:27017)
 ─────────────────────                 ───────────────────                         ────────────────
 BookAppointmentPage                   requestLogger → cors → express.json
   │ axios POST /api/v1/appointments     → authGuard (verify JWT → req.user)
   │ Authorization: Bearer <JWT>         → authorize('patient')
   │ { doctorId, date, timeSlot, ... }   → validateAppointment
   └──────────────────────────────────►  → appointmentController.createAppointment ──► Doctor.findById
                                              │                                      ──► Appointment.findOne (slot free?)
                                              │                                      ──► Appointment.create
                                              ├─ appointmentEvents.emit('appointment-booked')
                                              │       └─► reminderListener (2 s, async)
   ◄──────────────────── 201 JSON ────────────┘
```
1. React calls the API through `src/services/api.js`. The base URL comes from `VITE_API_URL`.
2. Protected calls send `Authorization: Bearer <token>`. The token was received at login and is kept in `AuthContext` and `localStorage`.
3. Express passes the request through the middleware chain, and the controller uses Mongoose models to query MongoDB.
4. The controller returns JSON with a meaningful status code. React updates its state and re-renders.

## Installation and running

### Prerequisites
- **Node.js 18+** (developed with Node 24.13.1, npm 11.11.0)
- **MongoDB** running locally on `mongodb://127.0.0.1:27017`. You can use MongoDB Community Server as a Windows service, or `mongod --dbpath <folder>`. MongoDB Atlas also works: put its connection string in `MONGO_URI`.

### 1. Backend
```powershell
cd backend
npm install
copy .env.example .env        # then edit JWT_SECRET to any long random string
npm run seed                  # creates doctors, patients and sample appointments (wipes old data!)
npm start                     # http://localhost:5000/api/v1
```
`npm run dev` restarts automatically when files change (`node --watch`).

### 2. Frontend (in a second terminal)
```powershell
cd frontend
npm install
copy .env.example .env        # VITE_API_URL=http://localhost:5000/api/v1
npm run dev                   # http://localhost:5173
```
Production build: `npm run build`, then `npm run preview` (serves `dist/` on http://localhost:4173).

### 3. MongoDB check
```powershell
mongosh "mongodb://127.0.0.1:27017/medislot" --eval "db.doctors.countDocuments()"
```
After seeding this prints `8`.

### Environment variables

| File | Variable | Example |
|---|---|---|
| `backend/.env` | `PORT` | `5000` |
| | `MONGO_URI` | `mongodb://127.0.0.1:27017/medislot` |
| | `JWT_SECRET` | any long random string |
| `frontend/.env` | `VITE_API_URL` | `http://localhost:5000/api/v1` |

Real `.env` files are listed in `.gitignore` and are never committed.

## Sample development login credentials

Created by `npm run seed`. Passwords are stored as bcrypt hashes.

| Role | Email | Password | Notes |
|---|---|---|---|
| Patient | `patient@medislot.com` | `Patient@123` | Riya Sharma – 8 sample appointments, every status |
| Patient | `patient2@medislot.com` | `Patient@123` | Karan Joshi (for ownership tests) |
| Patient | `aarav.gupta@example.com`, `sneha.pillai@example.com`, `mohit.verma@example.com`, `pooja.trivedi@example.com`, `ishaan.bhatt@example.com`, `ananya.rao@example.com` | `Patient@123` | Extra patients that fill the doctors' registers |
| Doctor | `asha.mehta@medislot.com` | `Doctor@123` | Cardiologist, ₹800, available – busiest register (5 patients today) |
| Doctor | `rohan.patel@medislot.com` | `Doctor@123` | Dermatologist, ₹500, available |
| Doctor | `neha.shah@medislot.com` | `Doctor@123` | Pediatrician, ₹650, available |
| Doctor | `vikram.desai@medislot.com` | `Doctor@123` | Orthopedic Surgeon, ₹1200, **unavailable** |
| Doctor | `priya.iyer@medislot.com` | `Doctor@123` | ENT Specialist, ₹600, available |
| Doctor | `arjun.nair@medislot.com` | `Doctor@123` | General Physician, ₹400, available |
| Doctor | `meera.kulkarni@medislot.com` | `Doctor@123` | Gynecologist, ₹900, available |
| Doctor | `sameer.khan@medislot.com` | `Doctor@123` | Neurologist, ₹1500, available |

### Sample appointments
The seed also creates **30 appointments** with dates counted from the day you run it, so the data always looks current:
- **Past visits** (up to 21 days ago) are `completed` or `cancelled`.
- **Today's visits** are in progress (`booked`, `checked-in`, `in-consultation`, `completed`).
- **Upcoming visits** (next 1–14 days) are `booked`, with a few `cancelled`.

Fees follow the same rule as the API (video = 80% of the fee). Upcoming dates stay within 14 days, so they never clash with `npm run test:api`, which books 30+ days ahead. Run `npm run seed` again at any time to reset everything.

These are development-only credentials. Never use them in production.

## API endpoints

Base URL: `http://localhost:5000/api/v1`

### Mandatory endpoints

| # | Method | Endpoint | Access | Success | Common errors |
|---|---|---|---|---|---|
| 1 | POST | `/auth/register` | Public | 201 `{ token, user }` | 400 validation, 409 email exists |
| 2 | POST | `/auth/login` | Public | 200 `{ token, user }` | 400 missing fields, 401 wrong credentials |
| 3 | GET | `/doctors` | Public | 200 + `X-Cache: HIT/MISS` | – |
| 4 | PATCH | `/doctors/:id` | Doctor (own profile) | 200 | 400, 401, 403, 404 |
| 5 | POST | `/appointments` | Patient | 201 | 400 validation/unavailable, 401, 403, 404 doctor, **409 double booking** |
| 6 | GET | `/appointments/my` | Patient | 200 (own, newest first, doctor populated) | 401, 403 |
| 7 | PATCH | `/appointments/:id/cancel` | Owner | 200 | 400 not booked / bad id, 401, 403 not owner, 404 |
| 8 | PATCH | `/appointments/:id/status` | Doctor (own appointments) | 200 | 400 invalid transition, 401, 403, 404 |

### Extra endpoints (added for a working Doctor Panel; the mandatory ones are unchanged)

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/doctors/me` | Doctor | The logged-in doctor's own profile |
| GET | `/appointments/doctor` | Doctor | Appointments booked with the logged-in doctor (patient populated) |
| GET | `/health` | Public | Health check |

### Request examples
```http
POST /api/v1/appointments
Authorization: Bearer <patient token>
Content-Type: application/json

{ "doctorId": "6752...", "date": "2026-12-20", "timeSlot": "10:30", "visitType": "video" }
```
```http
PATCH /api/v1/appointments/<_id>/status
Authorization: Bearer <doctor token>

{ "status": "checked-in" }
```
```http
PATCH /api/v1/doctors/<doctorId>
Authorization: Bearer <doctor token>

{ "isAvailable": false }
```

### Error format
Every error is JSON. Stack traces are never sent to the client.
```json
{ "success": false, "message": "Database validation failed", "errors": ["Consultation fee must be at least 100"] }
```

| Status | When |
|---|---|
| 200 OK | Successful read or update |
| 201 Created | Registration, booking |
| 400 Bad Request | `validateAppointment` failure, Mongoose `ValidationError`, `CastError`, invalid JSON, invalid status transition, cancelling a non-booked appointment, unavailable doctor |
| 401 Unauthorized | Missing, invalid or expired token; wrong login |
| 403 Forbidden | Wrong role, not the owner, another doctor's data |
| 404 Not Found | Unknown route, doctor or appointment |
| 409 Conflict | Double booking, duplicate email (Mongo error 11000) |
| 500 Internal Server Error | Anything unexpected (generic message only) |

## Middleware, schemas and components explained

### Backend middleware (in pipeline order, `server.js`)
| Middleware | Purpose |
|---|---|
| `requestLogger` | Global. Records the start time, then on `res.on('finish')` logs `METHOD path -> status (ms)`. `finish` is used because the final status is only known after the response is sent. |
| `cors` | Lets the React origin call the API and exposes the `X-Cache` header to browser JavaScript. |
| `express.json` | Parses JSON bodies into `req.body`. |
| `authGuard` | Reads `Authorization: Bearer <token>`, runs `jwt.verify` (signature + expiry), and sets `req.user = { id, role }`. Returns 401 otherwise. |
| `authorize(...roles)` | Middleware factory. Returns 403 if `req.user.role` is not in `roles`. |
| `validateAppointment` | Booking body checks (ObjectId, real non-past date, allowed slot, visit type) **before** any DB query. Also normalises the date to midnight UTC. |
| `notFound` | Returns 404 JSON for unmatched routes. |
| `errorHandler` | 4-argument error middleware. Maps `ValidationError`→400, `CastError`→400, `11000`→409, bad JSON→400, others→500. |

### Schemas
| Model (collection) | Key points |
|---|---|
| `User` (`users`) | `email` unique and lowercase; `password` `select:false`; `phone` must match `/^\d{10}$/`; `role` enum patient/doctor/admin, default patient. |
| `Doctor` (`doctors`) | `consultationFee` 100–5000; `isAvailable` default true; `userId` links the profile to its doctor login. |
| `Appointment` (`appointments`) | `appointmentNo` unique; refs to User and Doctor; `timeSlot` enum; `visitType` default in-person; `fee` ≥ 0; `status` default booked. Indexes: `{doctorId:1,date:1,timeSlot:1}` (**unique for non-cancelled**), `{patientId:1,date:-1}`. |

All three use `timestamps: true`.

### Frontend
| File | Purpose |
|---|---|
| `AuthContext.jsx` | Global `user, token, role, login(), logout()`, persisted to localStorage. |
| `ProtectedRoute.jsx` | Not logged in → `/`. Wrong role → own home (`/doctor` or `/my-appointments`). |
| `NavBar.jsx` | Role-based `<Link>`s, logout, and a responsive menu toggle. |
| `AppointmentCard.jsx` | Presentational ticket card: DD/MM/YYYY date, `STATUS_COLORS` map (passed to CSS as `--status`), VIDEO tag, Cancel only when booked → `onCancel(appointmentNo)`. |
| `ConfirmDialog.jsx` | Modal shown before cancellation. |
| `LoginPage.jsx` | Login, plus patient registration (phone locked to 10 digits in `handleChange`). |
| `App.jsx` page transition | `<div key={location.pathname} className="page-transition">` around `<Routes>`. A new key on every navigation remounts the div, so the CSS `page-enter` keyframe animation replays. |
| `BookAppointmentPage.jsx` | Controlled form built from radio inputs (doctor, time slot, visit type) and a date picker. All four are read from one `formData` state object. The appointment slip shows the live fee, derived during render. |
| `MyAppointmentsPage.jsx` | Fetches once with the JWT; loading, empty and error states; two combined client-side filters; cancel updates state from the response. An overview (next visit card with "Today / In N days", plus upcoming, completed, doctors seen and completed fees) and the Upcoming / History sections are all derived from the same state, with no extra requests. |
| `DoctorPanel.jsx` | Lazy-loaded. Availability switch (`role="switch"`), a strip of status counts, and an appointment register with a "next step" button per appointment. |
| `services/api.js` | One Axios instance plus one function per endpoint; `isUnauthorized()` and `getErrorMessage()` helpers. |

## Richardson Maturity Model

The Richardson Maturity Model grades how "RESTful" an API is:

| Level | Meaning | MediSlot |
|---|---|---|
| 0 – The swamp of POX | One endpoint, every action is a POST | ✗ not like this |
| 1 – Resources | Separate URIs for separate things | ✅ `/doctors`, `/appointments`, `/appointments/:id`, `/auth` |
| 2 – HTTP verbs + status codes | GET reads (safe, cacheable), POST creates, PATCH partially updates; meaningful codes | ✅ GET/POST/PATCH used correctly; 200/201/400/401/403/404/409/500 |
| 3 – Hypermedia controls (HATEOAS) | Responses include links telling the client what it can do next | ✗ not implemented |

**MediSlot is at Level 2.** For example, `POST /appointments` returns **201 Created**, a clash returns **409 Conflict**, and `GET /doctors` is safe and even served from a cache. The API is versioned (`/api/v1`). To reach Level 3, each appointment response would include links such as `{ "cancel": { "href": "/api/v1/appointments/<id>/cancel", "method": "PATCH" } }`, present only while the action is allowed.

## Testing

### Automated API test (real results)
`backend/scripts/smokeTest.js` calls the running server over HTTP and checks **57** rules. These cover every mandatory endpoint, 401/403/404/409, validation, the fee calculation, date normalisation, the status flow, cache HIT/MISS/invalidation, and 5 simultaneous bookings of one slot.

```powershell
cd backend
npm run seed
npm start            # terminal 1
npm run test:api     # terminal 2
```
Result on the development machine (08/12/2026, Node 24.13.1, MongoDB 8.2.5, Windows 11):
```
57 passed, 0 failed
```
The concurrency check returned exactly one `201` and four `409`s for five parallel requests on the same slot.

### Postman
Import `postman/MediSlot.postman_collection.json`. Run the folders in order: Auth → Doctors + Cache → Appointments → Doctor status changes → Unauthorized → Validation errors. Each request has test scripts that save tokens and ids into collection variables, so the whole collection also runs in the **Collection Runner**.

## Lazy-loading measurement (Task 2)

`App.jsx` loads the Doctor Panel with `const DoctorPanel = lazy(() => import('./pages/DoctorPanel.jsx'))` and wraps it in `<Suspense fallback="Loading doctor tools…">`. Vite then emits DoctorPanel as a separate file.

### Real build results (Vite 8.4.2, development machine, 08/12/2026)

The "before" build was made by temporarily replacing the `lazy()` line with a normal `import` (steps below). Values are copied from the `vite build` output.

| Build | JS files produced | Main bundle `index-*.js` | Main gzip | DoctorPanel chunk |
|---|---|---|---|---|
| **Before** (normal import) | 1 | **347.55 kB** | **111.33 kB** | – (inside the main bundle) |
| **After** (`React.lazy`) | 2 | **344.70 kB** | **111.14 kB** | `DoctorPanel-*.js` **4.87 kB** (gzip 1.75 kB) |
| **Difference** | +1 chunk | **−2.85 kB (−0.8%)** | **−0.19 kB** | downloaded only by doctors |

Raw "after" output:
```
dist/index.html                        0.57 kB │ gzip:   0.34 kB
(… 84 self-hosted font files (.woff/.woff2) from @fontsource omitted …)
dist/assets/index-r-Uc862E.css        38.17 kB │ gzip:   7.06 kB
dist/assets/DoctorPanel-DGJHcPrw.js    4.87 kB │ gzip:   1.75 kB
dist/assets/index-CDPrsn4l.js        344.70 kB │ gzip: 111.14 kB
```

**Interpretation:** the split works. DoctorPanel is a separate file, and patients never download it. The saving is small here because DoctorPanel itself is small; most of the 345 kB is React, React Router and Axios, which every page needs. The separate chunk (4.87 kB) is a little larger than the amount removed from the main bundle (2.85 kB), because a split chunk carries its own module wrapper and import code. The technique pays off when the lazily loaded part is large (charts, editors, admin dashboards). The same pattern then keeps the first load fast for the majority of users.

### How to reproduce the "before" measurement yourself
1. In `frontend/src/App.jsx`, temporarily replace the lazy line with a normal import:
   ```js
   import DoctorPanel from './pages/DoctorPanel.jsx';   // BEFORE (no lazy loading)
   ```
   Leave `<Suspense>` in place; it simply never suspends.
2. Run `npm run build` and note the size of `dist/assets/index-*.js`. Only one JS file is produced.
3. Restore `const DoctorPanel = lazy(() => import('./pages/DoctorPanel.jsx'));`, run `npm run build` again, and note `index-*.js` **and** `DoctorPanel-*.js`.

### Verify lazy loading in Chrome DevTools (Slow 3G)
1. `npm run build` then `npm run preview` (http://localhost:4173), with the backend running.
2. Open Chrome → DevTools (F12) → **Network** tab → tick **Disable cache** → throttling dropdown **Slow 3G** → filter **JS**.
3. Log in as a **patient** and open *My Appointments*. Only `index-*.js` is downloaded; **no `DoctorPanel-*.js`**.
4. Log out, then log in as a **doctor** (`asha.mehta@medislot.com`). While the chunk downloads you see **"Loading doctor tools…"**, and a new request `DoctorPanel-*.js` appears in the Network list *after* `index-*.js`. The Initiator column points to the main bundle.
5. Screenshot that moment (this is report screenshot 5).

## Cache measurement (Task 5)

`GET /api/v1/doctors` uses node-cache (`stdTTL: 60`, key `doctors:all`). The first request after start-up, expiry or invalidation reads MongoDB and returns `X-Cache: MISS`. Later requests within 60 s return `X-Cache: HIT` without touching MongoDB. `PATCH /doctors/:id` calls `cache.del('doctors:all')`.

### Measured on the development machine with `curl` (08/12/2026, local MongoDB, 4 doctors)
For each MISS run the cache was first invalidated with `PATCH /doctors/:id`. `time_total` is curl's full request time; "server" is the duration printed by `requestLogger`.

| Run | X-Cache | curl time_total (ms) | server log (ms) |
|---|---|---|---|
| 1 | MISS | 9.77 | 8 |
| 2 | MISS | 5.65 | 3 |
| 3 | MISS | 5.99 | 4 |
| 4 | HIT | 2.03 | 1 |
| 5 | HIT | 2.65 | 0 |
| 6 | HIT | 2.34 | 1 |
| **Average MISS** | | **7.14** | **5.0** |
| **Average HIT** | | **2.34** | **0.7** |

**Interpretation:** cache hits were about **3× faster** end-to-end (7.14 → 2.34 ms) and the server-side work fell from about 5 ms to under 1 ms, because a HIT skips the MongoDB round-trip and document conversion. The absolute numbers are tiny because MongoDB runs on the same machine and holds only 4 doctors. With a remote database (such as Atlas), many more doctors, or heavy traffic, the saving per request and the load taken off the database become much larger. The trade-off is that data can be up to 60 s stale, which is why the list is invalidated on every availability change.

### Postman measurement (fill in yourself for the report)
| Run | X-Cache | Postman time (ms) |
|---|---|---|
| 1 | MISS | `[fill in]` |
| 2 | MISS | `[fill in]` |
| 3 | MISS | `[fill in]` |
| 4 | HIT | `[fill in]` |
| 5 | HIT | `[fill in]` |
| 6 | HIT | `[fill in]` |
| Average MISS / HIT | | `[fill in]` / `[fill in]` |

To force a MISS before each MISS run, send *Doctor sets availability true* (invalidates the cache) or wait 60 s.

## Event-driven reminder (Task 5)

- `events/appointmentEvents.js`: `class AppointmentEventEmitter extends EventEmitter`. **One shared instance** is exported.
- `appointmentController.createAppointment`: after `Appointment.create(...)` succeeds, it emits `appointment-booked` with `{ appointmentNo, doctorName, date, timeSlot }`.
- `listeners/reminderListener.js`: logs START with a timestamp, waits 2 s (simulated SMS gateway), then logs DONE. Everything sits inside `try/catch`.
- `server.js`: calls `registerReminderListener()` **once** at start-up. A guard flag prevents double registration.

Real server console from the development machine (the 201 is logged ~2 s **before** the reminder finishes):
```
[2026-12-08T08:21:55.575Z] [Reminder] START  SMS for MSMXEFKQNPD6J (Dr. Asha Mehta, 30/04/2029 at 10:30)
[2026-12-08T08:21:55.577Z] POST /api/v1/appointments -> 201 (6 ms)
[2026-12-08T08:21:57.586Z] [Reminder] DONE   SMS sent for MSMXEFKQNPD6J
```
Why: `emit()` runs the listener synchronously only until its first `await`. The `setTimeout`-based wait hands control back to the controller, which immediately sends the 201. The timer fires 2 seconds later on the event loop.

## Scaling analysis (3 instances behind a load balancer)

Suppose MediSlot runs as **three Node processes** (A, B, C) behind a load balancer such as Nginx, AWS ALB or PM2 cluster mode.

### Problem 1 – Independent in-memory caches
Each process has its **own** node-cache. A doctor turns availability off through instance A, and A deletes `doctors:all`, but B and C keep their old copy for up to 60 s. Patients routed to B or C still see the doctor as *Available* and try to book. The same request can return different data depending on which instance answers, and the database is hit up to 3× more because each instance fills its own cache.

**Solution – Redis as a shared cache.** All instances `GET`/`SET doctors:all` (with `EX 60`) in one Redis server. One `DEL` invalidates it for everyone. Redis Pub/Sub can additionally broadcast invalidations.

### Problem 2 – In-process event delivery
`EventEmitter` exists only inside one Node process. The reminder runs on whichever instance handled the booking. If that instance crashes or is redeployed during the 2-second wait, **the reminder is silently lost**. There is no retry, no persistence, no way for another instance or a dedicated worker to pick it up, and no visibility into failures.

**Solution – a shared message queue** (RabbitMQ, Apache Kafka, AWS SQS, or BullMQ on Redis). The API **publishes** an `appointment-booked` message, which is stored durably. Separate **worker** processes consume it, send the SMS, acknowledge on success, and retry or dead-letter on failure. API instances and workers then scale independently.

### Problem 3 – Concurrent slot-booking race condition
The code does *check* (`findOne` – is the slot free?) and then *act* (`create`). Two patients booking the same doctor, date and slot at the same instant can hit instances A and B. Both checks see "free" and both inserts happen: a **double booking**. An application-level check (or a lock inside one process) cannot protect against another process.

**Solution – an atomic database-level constraint.** MediSlot already defines a **unique partial index** on `{ doctorId, date, timeSlot }` for non-cancelled appointments. MongoDB enforces uniqueness atomically, whichever instance sends the insert: the first succeeds and the second gets duplicate-key error 11000, which `errorHandler` maps to **409 Conflict**. Our test confirms this with 5 parallel requests → 1×201 + 4×409. Alternatives are a transaction, or a "slots" collection updated with an atomic `findOneAndUpdate`.

### Relation to stateless backend architecture
A backend is **stateless** when no instance keeps data in its own memory that a later request depends on. Any instance can then serve any request, instances can be added or removed freely (horizontal scaling), and a crash loses nothing.
- Authentication is **already stateless**: the JWT carries `id` and `role`, and any instance with `JWT_SECRET` can verify it. No server sessions.
- The node-cache and the EventEmitter are the remaining pieces of **in-process state**. Moving the cache to Redis, events to a message queue, and correctness rules into the database (unique index) makes every API instance identical and disposable. That is the property a load balancer needs.

## Submission guide

### 1. Create the public GitHub repository
Repository name: **`itue301-exam-[roll-number]-[batch]`**, e.g. `itue301-exam-23ce045-b2`.
On GitHub: **New repository** → enter the name → **Public** → do **not** add a README or .gitignore (we have them) → **Create**.

### 2. Initial commit and push
Run these from the project folder (`AWDF_Exam`). `git init` creates a repository just for this project:
```powershell
git init
git add .
git status          # check: NO .env files and NO node_modules listed
git commit -m "MediSlot clinic appointment booking system - ITUE301 Set B"
git branch -M main
git remote add origin https://github.com/<your-username>/itue301-exam-<roll-number>-<batch>.git
git push -u origin main
```

### 3. Final commit SHA
```powershell
git rev-parse HEAD
```
Paste the 40-character SHA into your report and submission form. If you commit again later, run it again and submit the **latest** SHA.

### 4. Report
Fill in `REPORT_TEMPLATE.md` with your 9 screenshots and your own measurements, then export it as **`[RollNo]_SetB_Report.pdf`**.

| # | Screenshot | How to capture |
|---|---|---|
| 1 | My Appointments with cards, badges and both filters | Browser, `/my-appointments` |
| 2 | Successful booking, HTTP 201 | Postman: *Book appointment – 201* |
| 3 | Double booking, HTTP 409 | Postman: *Double booking – 409* |
| 4 | Vite build with separate DoctorPanel chunk | `npm run build` terminal |
| 5 | DevTools Network, lazy chunk under Slow 3G | Chrome DevTools |
| 6 | X-Cache MISS and HIT | Postman Headers tab |
| 7 | Request completes before reminder | Backend terminal |
| 8 | Saved appointment document | MongoDB Compass / mongosh |
| 9 | A database validation error | Postman: *consultationFee below 100 – 400* |

Every screenshot must be taken by you while the project runs on your machine.
