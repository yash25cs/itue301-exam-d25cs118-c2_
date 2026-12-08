# [RollNo]_SetB_Report

> **How to use this template:** fill in every `[...]` placeholder, paste your **own** screenshots where marked, then export to PDF and name the file **`[RollNo]_SetB_Report.pdf`**, e.g. `23CE045_SetB_Report.pdf`. To export: open this file in VS Code with a Markdown PDF extension, or paste it into Word or Google Docs and choose *Save as PDF*.
> Every screenshot must come from your own machine while the app is running. Do not reuse anyone else's images and do not edit the numbers.

---

**Course:** ITUE301 – Advanced Web Development Frameworks
**Practical examination:** Set B – MediSlot (Clinic Appointment Booking System)
**Name:** [Your full name]
**Roll number:** [RollNo]
**Batch:** [Batch]
**Date:** [DD/MM/YYYY]
**GitHub repository:** https://github.com/[username]/itue301-exam-[roll-number]-[batch]
**Final commit SHA:** `[paste output of: git rev-parse HEAD]`

---

## 1. Project summary

MediSlot is a MERN application in which patients register, view doctors, and book, filter and cancel appointments, and doctors update their availability and move appointments through `booked → checked-in → in-consultation → completed`. It uses JWT authentication with bcrypt, role-based middleware, a 60-second node-cache for the doctor list, and an EventEmitter-based asynchronous SMS reminder.

[Add 2–3 lines in your own words.]

## 2. Technology stack

React (Vite) · React Router · Axios · Node.js · Express · MongoDB · Mongoose · jsonwebtoken · bcrypt · node-cache · EventEmitter · dotenv · cors

## 3. Screenshots (evidence)

### Screenshot 1 – My Appointments page (cards, status badges, both filters)
*How:* log in as `patient@medislot.com`, book 3–4 appointments (at least one video), cancel one, and ask a doctor to check-in another. Open **/my-appointments**, set one filter (for example Visit type = video), and make sure several coloured badges are visible.

`[Insert screenshot 1]`

### Screenshot 2 – Successful booking with HTTP 201
*How:* Postman → **3. Appointments → Book appointment – 201**. Show the status `201 Created` and the response body with the `MS…` number. (Optional: also show the booking success message on the /book page.)

`[Insert screenshot 2]`

### Screenshot 3 – Double booking rejected with HTTP 409
*How:* Postman → **Double booking same doctor/date/slot – 409** right after screenshot 2. Show `409 Conflict` and the message.

`[Insert screenshot 3]`

### Screenshot 4 – Vite build output showing a separate DoctorPanel chunk
*How:* `cd frontend` → `npm run build`. Capture the terminal lines listing `dist/assets/index-*.js` **and** `dist/assets/DoctorPanel-*.js`.

`[Insert screenshot 4]`

### Screenshot 5 – Chrome DevTools Network: lazy loading under Slow 3G
*How:* `npm run build` then `npm run preview`, and open the preview URL in Chrome. DevTools → Network → tick *Disable cache* → throttling **Slow 3G** → filter **JS**. Log in as a **doctor**. Capture the moment "Loading doctor tools…" is visible *and* the request `DoctorPanel-*.js` appears **after** `index-*.js`.

`[Insert screenshot 5]`

### Screenshot 6 – Postman showing X-Cache MISS and HIT
*How:* run **Doctor sets availability true** (invalidates the cache), then **Get doctors** (Headers tab: `X-Cache: MISS`), then **Get doctors** again (`X-Cache: HIT`). Capture both, or one image with two tabs.

`[Insert screenshot 6a – MISS]`
`[Insert screenshot 6b – HIT]`

### Screenshot 7 – Console: request completes before the reminder
*How:* run the backend with `npm start` and book one appointment. Capture the terminal showing, in this order:
```
[Reminder] START  SMS for MS...
POST /api/v1/appointments -> 201 (.. ms)
[Reminder] DONE   SMS sent for MS...      (~2 s later)
```

`[Insert screenshot 7]`

### Screenshot 8 – MongoDB: a saved appointment document
*How:* open MongoDB Compass → `medislot` → `appointments`, or run in mongosh: `use medislot` then `db.appointments.find().sort({createdAt:-1}).limit(1)`. Show `appointmentNo`, `date` (midnight UTC), `fee`, `status` and the timestamps.

`[Insert screenshot 8]`

### Screenshot 9 – A database validation error
*How:* Postman → **6. Validation errors → DB validation: consultationFee below 100 – 400** (or the invalid phone request). Show `400` and the `errors` array.

`[Insert screenshot 9]`

## 4. Measurements

### 4.1 Lazy loading – main bundle before and after

| Build | Main JS file | Size (min) | Gzip | DoctorPanel chunk |
|---|---|---|---|---|
| Before (DoctorPanel imported normally) | [index-….js] | [ ] kB | [ ] kB | – (inside main) |
| After (React.lazy) | [index-….js] | [ ] kB | [ ] kB | [ ] kB |
| Reduction | | [ ] kB | [ ] kB | |

(Developer-machine values are in README.md. Copy the numbers from **your own** build output.)

### 4.2 Doctor list response times (Postman)

| Run | X-Cache | Time (ms) |
|---|---|---|
| 1 | MISS | [ ] |
| 2 | MISS | [ ] |
| 3 | MISS | [ ] |
| 4 | HIT | [ ] |
| 5 | HIT | [ ] |
| 6 | HIT | [ ] |
| **Average MISS** | | [ ] |
| **Average HIT** | | [ ] |

*Interpretation:* [For example: "A HIT skipped the MongoDB query and was about N times faster. With a larger doctor list, or a remote database, the difference grows."]

## 5. Short answers

1. **Richardson Maturity Model level:** [Level 2 – resources + HTTP verbs + status codes; no HATEOAS links. See README.]
2. **Scaling to 3 instances:** [Summarise: separate in-memory caches → Redis; in-process events → message queue; race conditions → unique DB index; stateless backend.]

## 6. Declaration

I confirm that the screenshots and measurements in this report come from my own run of the project.

Signature: ____________________
