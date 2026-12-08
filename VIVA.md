# MediSlot – Viva Preparation

Simple answers to the questions an examiner is most likely to ask. Each answer points to the file where the code lives.

---

## A. Architecture and data flow

**1. Explain the architecture of MediSlot.**
It is a MERN application. **React** (frontend, port 5173) shows the pages. It calls the **Express** REST API (backend, port 5000) over HTTP with JSON. Express uses **Mongoose** to read and write **MongoDB** (`medislot` database). The browser never talks to MongoDB directly.

**2. Walk through what happens when a patient books an appointment.**
1. `BookAppointmentPage.jsx` sends `POST /api/v1/appointments` with `{ doctorId, date, timeSlot, visitType }` and the header `Authorization: Bearer <token>` (via `services/api.js`).
2. Express runs `requestLogger` → `cors` → `express.json` → the route's middleware: `authGuard` (is the token valid?) → `authorize('patient')` (is the role patient?) → `validateAppointment` (is the body valid?).
3. `createAppointment` in `appointmentController.js` checks that the doctor exists and is available, checks that the slot is free (409 if not), calculates the fee, generates the `MS…` number, saves to MongoDB, emits `appointment-booked`, and returns **201**.
4. The reminder listener prints its "DONE" line about 2 seconds after the response has already been sent.

**3. Why are frontend and backend in separate folders?**
They are separate programs with their own `package.json`, dependencies and start commands. The frontend can be deployed as static files and the backend as a Node server. This is called *separation of concerns*.

**4. What is CORS and why do we need it?**
The browser blocks JavaScript from calling a different origin (here `localhost:5173` → `localhost:5000`) unless the server allows it. The `cors()` middleware adds the `Access-Control-Allow-Origin` header. We also set `exposedHeaders: ['X-Cache']` so browser code can read our cache header.

**5. Why do we use environment variables?**
Secrets and machine-specific settings (`MONGO_URI`, `JWT_SECRET`, `PORT`, `VITE_API_URL`) stay out of the source code. `dotenv` loads `backend/.env` into `process.env`. Vite exposes only variables starting with `VITE_` through `import.meta.env`. Only `.env.example` files are committed.

---

## B. React (Task 1 and Task 2)

**6. What are `useState`, `useEffect` and `useContext` used for here?**
- `useState`: component data such as form values, `appointments`, `loading`, `error` and the filters.
- `useEffect`: side effects after rendering. Used to fetch appointments and doctors when a page opens.
- `useContext`: reads the global `AuthContext` (user, token, role, login, logout) from any component.

**7. What is AuthContext and why use it instead of props?**
`context/AuthContext.jsx` creates a context and an `AuthProvider` that holds `user`, `token`, `role`, `login()` and `logout()`. Every page needs this data. Passing it through props at every level ("prop drilling") would be messy. It is also saved in `localStorage`, so a page refresh keeps you logged in.

**8. How does ProtectedRoute work?**
`components/ProtectedRoute.jsx` reads `token` and `role` from AuthContext. With no token it returns `<Navigate to="/" />`. If the role is not in `allowedRoles`, it redirects to the user's own home page. For example, a patient opening `/doctor` goes to `/my-appointments`. Otherwise it renders the child page.

**9. Why use `<Link>` instead of `<a href>`?**
`<a href>` makes the browser reload the whole page and download everything again. `<Link>` from React Router changes the URL with the History API, and React swaps only the page component. There is no reload, and state such as the logged-in user stays in memory.

**10. What is a presentational component? Why is AppointmentCard one?**
A presentational component only displays the props it is given and holds no business logic or API calls. `AppointmentCard` receives `appointmentNo, doctorName, date, timeSlot, visitType, status, fee, onCancel`. When Cancel is clicked it calls `onCancel(appointmentNo)`, and the parent page does the API call. This makes it reusable and easy to test.

**11. How is the status colour decided?**
`AppointmentCard.jsx` has a `STATUS_COLORS` object: booked→blue, checked-in→teal, in-consultation→orange, completed→green, cancelled→grey. The badge passes the colour to CSS as a variable: `style={{ '--status': STATUS_COLORS[status] }}`. The CSS uses that variable for the text and dot colour, and `color-mix()` makes a pale tint of it for the background. Adding a new status means adding one line to the object.

**12. What is a controlled input?**
An input whose `value` comes from React state and whose `onChange` updates that state. The booking form's doctor, date, time slot and visit type are all controlled through the `formData` state. React is the "single source of truth".

**13. Why is the payable fee not stored in state?**
It can be calculated from data we already have (the selected doctor's fee and the visit type). Storing it separately could make it go out of sync. It is *derived during render*: `visitType === 'video' ? Math.round(fee * 0.8) : fee`.

**14. How do the filters work without extra API calls?**
The list is fetched once into `appointments`. The two filters are just state (`statusFilter`, `visitTypeFilter`). On each render we compute `visibleAppointments = appointments.filter(...)` with both conditions joined by `&&`. Changing a filter re-renders but never calls the server. You can confirm this in the Network tab.

**15. After cancelling, why don't we re-fetch all appointments?**
The cancel API returns the updated appointment. We replace just that one item with `setAppointments(current => current.map(a => a._id === updated._id ? updated : a))`. This saves a network request and keeps the filters and scroll position.

**16. The card only gives `appointmentNo`. How does the cancel API get the database id?**
In `MyAppointmentsPage.handleCancelClick(appointmentNo)` we look it up with `appointments.find(a => a.appointmentNo === appointmentNo)`. Then we call `PATCH /appointments/<that._id>/cancel`.

**17. What happens on a 401 response?**
`isUnauthorized(error)` checks `error.response.status === 401`. Then the page calls `logout()` (clears the token from context and localStorage) and `navigate('/')` back to the login page. This happens, for example, when the 1-hour JWT expires.

**18. What are React.lazy and Suspense? Why lazy-load DoctorPanel?**
`lazy(() => import('./pages/DoctorPanel.jsx'))` tells Vite to put DoctorPanel in a **separate JS chunk** that is downloaded only when first rendered. `<Suspense fallback="Loading doctor tools…">` shows the fallback while that chunk downloads. Most users are patients and never need the doctor tools, so their first page load is smaller and faster.

**19. Why is ProtectedRoute placed outside Suspense for /doctor?**
The role check runs first. A patient is redirected before React ever tries to render DoctorPanel, so the patient's browser never downloads the doctor chunk.

**20. What is the `ignore` flag inside useEffect?**
If the user leaves the page before the request finishes, the cleanup function sets `ignore = true`. We then skip `setState` on a component that is no longer shown, which avoids race conditions between old and new requests.

---

## C. Express API and security (Task 3)

**21. What is middleware? Name the middleware in this project.**
A middleware is a function `(req, res, next)` that runs before the route handler. It can end the request or call `next()`. Ours:
- `requestLogger`: global; logs method, path, status and time on `res.on('finish')`.
- `authGuard`: verifies the JWT and sets `req.user = { id, role }`; returns 401 if the token is missing, invalid or expired.
- `authorize(...roles)`: returns 403 if `req.user.role` is not allowed.
- `validateAppointment`: checks the booking body and returns 400 before any database query.
- `notFound`: returns 404 for unknown routes.
- `errorHandler`: turns errors into JSON with the right status code.

**22. Why does requestLogger use `res.on('finish')`?**
When the middleware runs, the status code is not known yet. The controller or error handler sets it later. The `finish` event fires after the response is fully sent, so we can log the final status code and the real duration.

**23. Difference between 401 and 403?**
**401 Unauthorized**: we don't know who you are (no token, bad token or expired token). **403 Forbidden**: we know who you are, but you are not allowed (for example, a patient calling a doctor-only route, or cancelling someone else's appointment).

**24. How is authorize a "middleware factory"?**
`authorize('doctor')` is a function that *returns* a middleware function. Through a closure, the returned function remembers `allowedRoles`. The same code can protect any route for any combination of roles.

**25. How are passwords stored? Why bcrypt?**
`bcrypt.hash(password, 10)` stores a salted, slow hash, never the password. At login, `bcrypt.compare()` checks the typed password against the hash. The salt defeats rainbow tables, and the slowness makes brute force expensive. The schema has `select: false`, so the hash is never returned by normal queries or sent in responses.

**26. What is inside the JWT? How long is it valid?**
The payload is `{ id, role }` plus `iat`/`exp`. It is signed with `JWT_SECRET` and `expiresIn: '1h'`. The server trusts it because only the server knows the secret, so a modified token fails `jwt.verify()`.

**27. A user sends `"role": "admin"` while registering. What happens?**
Nothing special. `register` never reads `role` from the body and always saves `role: 'patient'`. This prevents *privilege escalation*.

**28. Why must errorHandler have four parameters and be registered last?**
Express identifies an error-handling middleware by its 4 arguments `(err, req, res, next)`. Middleware runs in the order it is registered. So `notFound` and `errorHandler` come after all routes and catch whatever nothing else handled. We log the stack on the server but never send it to the client (security).

**29. Which Richardson Maturity Model level does the API reach?**
**Level 2.** Level 1: separate resources (`/doctors`, `/appointments`, `/appointments/:id`). Level 2: proper HTTP verbs (GET reads, POST creates, PATCH partially updates) and meaningful status codes (200, 201, 400, 401, 403, 404, 409, 500). It is not Level 3 because responses contain no hypermedia links (HATEOAS) telling the client what it can do next.

**30. Why PATCH and not PUT for cancel and status?**
PUT replaces the whole resource. PATCH changes part of it. We only change one field (`status` or `isAvailable`). The actions are also named sub-resources (`/:id/cancel`, `/:id/status`), so each one has a single, clear purpose.

---

## D. MongoDB and business rules (Task 4)

**31. Explain the three schemas.**
- `User` (`users`): name, unique lowercase email, password (`select:false`), 10-digit phone, role (patient/doctor/admin, default patient).
- `Doctor` (`doctors`): name, specialization, consultationFee (100–5000), isAvailable (default true), plus `userId` linking the profile to the doctor's login.
- `Appointment` (`appointments`): unique appointmentNo, patientId→User, doctorId→Doctor, date, timeSlot (enum of 8 slots), visitType (in-person/video), fee ≥ 0, status (5 values, default booked).

All three use `timestamps: true`, which adds `createdAt` and `updatedAt`.

**32. What are the compound indexes for?**
- `{ doctorId: 1, date: 1, timeSlot: 1 }` makes "is this slot taken?" lookups fast. It is also **unique for non-cancelled appointments** (a partial index), so MongoDB itself blocks double booking, even from two simultaneous requests.
- `{ patientId: 1, date: -1 }` matches the "my appointments, newest first" query exactly, so MongoDB can read the results already sorted.

**33. How is double booking prevented?**
There are two layers:
1. The controller looks for an existing non-cancelled appointment for the same doctor, date and slot, and returns **409** if it finds one.
2. If two requests pass step 1 at the same moment, the partial unique index rejects the second insert with error 11000, which `errorHandler` turns into **409**. Our test fires 5 bookings in parallel and gets exactly one 201 and four 409s.

**34. How can a cancelled slot be booked again?**
The unique index has `partialFilterExpression: { status: { $in: ['booked','checked-in','in-consultation','completed'] } }`. Cancelled documents are not in the index, and the controller's check uses `status: { $ne: 'cancelled' }`.

**35. Why normalise dates to midnight UTC?**
"15 Dec" could arrive as `2026-12-15`, `2026-12-15T10:30:00+05:30` or other forms. If stored as-is, the same day gives different Date values and the double-booking check would miss a clash. Converting every date to `YYYY-MM-DDT00:00:00.000Z` gives one value per calendar day.

**36. Why does the server calculate the fee instead of trusting the client?**
Anything from the browser can be edited (DevTools, Postman). A user could send `fee: 1`. The server ignores `fee` in the request and computes it from the doctor's `consultationFee` and the `visitType`.

**37. How is the appointment number generated?**
`'MS' + Date.now().toString(36).toUpperCase() + 3 random characters`, for example `MSMXEEVX4TFS6`. It always starts with MS. The time part changes every millisecond, the random part avoids same-millisecond collisions, and the unique index is the final guarantee.

**38. How is the status flow enforced?**
`NEXT_STATUS = { booked: 'checked-in', 'checked-in': 'in-consultation', 'in-consultation': 'completed' }`. A request is accepted only if `newStatus === NEXT_STATUS[currentStatus]`. Skipping (booked→completed), going backwards (checked-in→booked) or changing a completed or cancelled appointment all return 400.

**39. What does `populate()` do?**
It replaces a stored ObjectId with the referenced document. `populate('doctorId', 'name specialization')` turns `doctorId: "665…"` into `doctorId: { _id, name, specialization }`, much like a SQL join, so the card can show the doctor's name.

**40. Which database errors are handled and how?**
- `ValidationError` (schema rules such as fee < 100 or a bad phone) → 400 with a list of messages.
- `CastError` (for example "abc" used as an ObjectId) → 400 "Invalid value".
- Duplicate key `11000` (an email already used, or the slot already booked) → 409.

---

## E. Caching and events (Task 5)

**41. How does the doctor cache work?**
`utils/cache.js` creates one `node-cache` with `stdTTL: 60`. `getDoctors` first tries `cache.get('doctors:all')`. On a hit it returns immediately with `X-Cache: HIT`. On a miss it queries MongoDB, stores the result for 60 seconds and responds with `X-Cache: MISS`.

**42. When is the cache invalidated, and why?**
In `updateDoctor`, right after saving, `cache.del('doctors:all')` runs. Otherwise patients could see an old "Available" status for up to 60 seconds and try to book a doctor who just went unavailable.

**43. Explain the EventEmitter part.**
`events/appointmentEvents.js` defines `class AppointmentEventEmitter extends EventEmitter` and exports **one shared instance**. After saving, the controller calls `emit('appointment-booked', { appointmentNo, doctorName, date, timeSlot })`. `listeners/reminderListener.js` subscribes once at startup, in `server.js`, and simulates an SMS with a 2-second `await`.

**44. Why does the API return 201 before the reminder finishes?**
`emit()` calls the listener synchronously. The listener logs "START" and then hits `await wait(2000)`, which returns control to the controller straight away. The controller sends the 201 response. Two seconds later the timer finishes and "DONE" is logged. The console shows `START → POST … 201 → DONE`.

**45. Why register the listener only once? Why the try/catch?**
If it were registered inside a request handler, every booking would add another listener, causing duplicate SMS and a memory leak (Node warns after 10 listeners). The `try/catch` makes sure a failing SMS can never crash the server or affect the booking.

**46. What breaks with 3 backend instances behind a load balancer?**
- **Cache:** each instance has its own memory cache. A PATCH on instance A deletes only A's cache, so B and C serve stale doctors for up to 60 seconds.
- **Events:** EventEmitter works only inside one process. If an instance crashes, pending reminders are lost, and other instances cannot pick up the work.
- **Race condition:** two instances can each check "slot free?" at the same moment and both insert.

**47. How would you fix those problems?**
- Use **Redis** as one shared cache, so every instance reads and invalidates the same key.
- Use a **message queue** (RabbitMQ, Kafka, BullMQ on Redis, or SQS) so a booking publishes a durable job and separate worker processes send reminders with retries.
- Use an **atomic database constraint**, the unique partial index we already have, so MongoDB guarantees one booking per slot whichever instance handles the request.

**48. What does "stateless backend" mean, and why does it matter?**
No user-specific or shared data is kept in an instance's memory between requests. JWT is already stateless, because the token carries the identity, so any instance can verify it. Moving the cache to Redis and events to a queue removes the remaining in-memory state. Then any request can go to any instance, and you can add or remove instances freely (horizontal scaling).
