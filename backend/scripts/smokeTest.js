// scripts/smokeTest.js
// End-to-end API test. It calls the RUNNING server over HTTP and checks every
// mandatory endpoint and business rule. Run it after `npm run seed` and `npm start`:
//   npm run test:api
// Uses Node's built-in fetch (Node 18+). Prints PASS/FAIL for each check.
require('dotenv').config({ quiet: true });
const jwt = require('jsonwebtoken');

const BASE_URL = process.env.TEST_API_URL || `http://localhost:${process.env.PORT || 5000}/api/v1`;

let passed = 0;
let failed = 0;

function check(description, condition, details = '') {
  if (condition) {
    passed++;
    console.log(`  PASS  ${description}`);
  } else {
    failed++;
    console.log(`  FAIL  ${description} ${details}`);
  }
}

// Small wrapper around fetch that returns { status, headers, body, ms }.
async function request(method, path, { token, body, rawBody } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const start = performance.now();
  const response = await fetch(BASE_URL + path, {
    method,
    headers,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const ms = performance.now() - start;
  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }
  return { status: response.status, headers: response.headers, body: json, ms };
}

// A random future date (YYYY-MM-DD) so the test can be re-run without clashing with old bookings.
function randomFutureDate() {
  const daysAhead = 30 + Math.floor(Math.random() * 900);
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

async function run() {
  console.log(`Testing ${BASE_URL}\n`);
  const unique = Date.now();
  const bookingDate = randomFutureDate();

  console.log('Auth');
  const registerRes = await request('POST', '/auth/register', {
    body: { name: 'Test Patient', email: `Test${unique}@Example.com`, password: 'secret123', phone: '9000000000', role: 'admin' },
  });
  check('register -> 201', registerRes.status === 201, JSON.stringify(registerRes.body));
  check('register ignores client role (role is patient)', registerRes.body?.user?.role === 'patient');
  check('register response has no password', !JSON.stringify(registerRes.body).includes('password'));
  check('email stored lowercase', registerRes.body?.user?.email === `test${unique}@example.com`);
  const decoded = jwt.decode(registerRes.body?.token || '');
  check('JWT contains id and role, expires in 1 hour', decoded?.id && decoded?.role === 'patient' && decoded.exp - decoded.iat === 3600);

  const dupRes = await request('POST', '/auth/register', {
    body: { name: 'Again', email: `test${unique}@example.com`, password: 'secret123' },
  });
  check('duplicate email -> 409', dupRes.status === 409, JSON.stringify(dupRes.body));

  const badPhoneRes = await request('POST', '/auth/register', {
    body: { name: 'Bad Phone', email: `phone${unique}@example.com`, password: 'secret123', phone: '12345' },
  });
  check('invalid phone -> 400 Mongoose ValidationError', badPhoneRes.status === 400 && badPhoneRes.body?.errors?.length > 0, JSON.stringify(badPhoneRes.body));

  const wrongLogin = await request('POST', '/auth/login', { body: { email: 'patient@medislot.com', password: 'wrong' } });
  check('wrong password -> 401', wrongLogin.status === 401);

  const patientLogin = await request('POST', '/auth/login', { body: { email: 'patient@medislot.com', password: 'Patient@123' } });
  check('patient login -> 200', patientLogin.status === 200);
  const patientToken = patientLogin.body?.token;

  const patient2Token = (await request('POST', '/auth/login', { body: { email: 'patient2@medislot.com', password: 'Patient@123' } })).body?.token;

  const doctorLogin = await request('POST', '/auth/login', { body: { email: 'asha.mehta@medislot.com', password: 'Doctor@123' } });
  check('doctor login -> 200 with doctorId', doctorLogin.status === 200 && !!doctorLogin.body?.user?.doctorId);
  const doctorToken = doctorLogin.body?.token;
  const ownDoctorId = doctorLogin.body?.user?.doctorId;
  const otherDoctorToken = (await request('POST', '/auth/login', { body: { email: 'rohan.patel@medislot.com', password: 'Doctor@123' } })).body?.token;

  console.log('\nDoctors + cache');
  // Invalidate first so the next GET is guaranteed to be a MISS.
  await request('PATCH', `/doctors/${ownDoctorId}`, { token: doctorToken, body: { isAvailable: true } });
  const missRes = await request('GET', '/doctors');
  check('GET /doctors -> 200, X-Cache: MISS', missRes.status === 200 && missRes.headers.get('x-cache') === 'MISS', missRes.headers.get('x-cache'));
  const hitRes = await request('GET', '/doctors');
  check('second GET /doctors -> X-Cache: HIT', hitRes.headers.get('x-cache') === 'HIT', hitRes.headers.get('x-cache'));
  check('at least 3 doctors, one unavailable', hitRes.body?.count >= 3 && hitRes.body.data.some((d) => d.isAvailable === false));

  const doctors = hitRes.body.data;
  const asha = doctors.find((d) => d._id === ownDoctorId);
  const unavailableDoctor = doctors.find((d) => !d.isAvailable);

  console.log('\nAuthorization');
  check('PATCH /doctors/:id without token -> 401', (await request('PATCH', `/doctors/${ownDoctorId}`, { body: { isAvailable: false } })).status === 401);
  check('PATCH /doctors/:id as patient -> 403', (await request('PATCH', `/doctors/${ownDoctorId}`, { token: patientToken, body: { isAvailable: false } })).status === 403);
  check('PATCH another doctor profile -> 403', (await request('PATCH', `/doctors/${ownDoctorId}`, { token: otherDoctorToken, body: { isAvailable: false } })).status === 403);
  check('invalid token -> 401', (await request('GET', '/appointments/my', { token: 'abc.def.ghi' })).status === 401);
  const expiredToken = jwt.sign({ id: decoded?.id, role: 'patient', exp: Math.floor(Date.now() / 1000) - 10 }, process.env.JWT_SECRET);
  check('expired token -> 401', (await request('GET', '/appointments/my', { token: expiredToken })).status === 401);
  check('doctor booking (wrong role) -> 403', (await request('POST', '/appointments', { token: doctorToken, body: { doctorId: ownDoctorId, date: bookingDate, timeSlot: '09:00' } })).status === 403);

  console.log('\nBooking validation');
  const invalidRes = await request('POST', '/appointments', { token: patientToken, body: { doctorId: '123', date: 'not-a-date', timeSlot: '08:00', visitType: 'phone' } });
  check('invalid body -> 400 with 4 errors', invalidRes.status === 400 && invalidRes.body?.errors?.length === 4, JSON.stringify(invalidRes.body));
  const pastRes = await request('POST', '/appointments', { token: patientToken, body: { doctorId: ownDoctorId, date: '2020-01-01', timeSlot: '09:00' } });
  check('past date -> 400', pastRes.status === 400);
  const unavailRes = await request('POST', '/appointments', { token: patientToken, body: { doctorId: unavailableDoctor._id, date: bookingDate, timeSlot: '09:00' } });
  check('unavailable doctor -> 400', unavailRes.status === 400, JSON.stringify(unavailRes.body));
  const missingDocRes = await request('POST', '/appointments', { token: patientToken, body: { doctorId: '000000000000000000000000', date: bookingDate, timeSlot: '09:00' } });
  check('nonexistent doctor -> 404', missingDocRes.status === 404);

  console.log('\nBooking');
  const bookRes = await request('POST', '/appointments', {
    token: patientToken,
    body: { doctorId: ownDoctorId, date: `${bookingDate}T15:45:00.000Z`, timeSlot: '10:30', visitType: 'video', fee: 1 },
  });
  check('booking -> 201', bookRes.status === 201, JSON.stringify(bookRes.body));
  const appointment = bookRes.body?.data;
  check('appointmentNo starts with MS', appointment?.appointmentNo?.startsWith('MS'));
  check('client fee ignored; video fee = 80% rounded', appointment?.fee === Math.round(asha.consultationFee * 0.8), `fee=${appointment?.fee}`);
  check('date normalized to midnight UTC', appointment?.date === `${bookingDate}T00:00:00.000Z`, appointment?.date);
  check('status defaults to booked', appointment?.status === 'booked');

  const doubleRes = await request('POST', '/appointments', { token: patient2Token, body: { doctorId: ownDoctorId, date: bookingDate, timeSlot: '10:30' } });
  check('double booking -> 409', doubleRes.status === 409, JSON.stringify(doubleRes.body));

  // Race condition: 5 parallel requests for one slot -> exactly one 201.
  const raceResults = await Promise.all(
    [1, 2, 3, 4, 5].map(() => request('POST', '/appointments', { token: patientToken, body: { doctorId: ownDoctorId, date: bookingDate, timeSlot: '12:30' } }))
  );
  const raceCreated = raceResults.filter((r) => r.status === 201).length;
  const raceConflicts = raceResults.filter((r) => r.status === 409).length;
  check('5 concurrent bookings of one slot -> 1x201 + 4x409', raceCreated === 1 && raceConflicts === 4, `201=${raceCreated} 409=${raceConflicts}`);

  console.log('\nMy appointments');
  const myRes = await request('GET', '/appointments/my', { token: patientToken });
  check('GET /appointments/my -> 200', myRes.status === 200);
  check('populated doctor name + specialization', !!myRes.body?.data?.[0]?.doctorId?.name && !!myRes.body?.data?.[0]?.doctorId?.specialization);
  const dates = myRes.body.data.map((a) => a.date);
  check('sorted newest date first', dates.every((d, i) => i === 0 || dates[i - 1] >= d));
  const otherPatientList = await request('GET', '/appointments/my', { token: patient2Token });
  check("patient2 cannot see patient1's appointment", !otherPatientList.body.data.some((a) => a._id === appointment._id));

  console.log('\nCancellation');
  check('cancel by another patient -> 403', (await request('PATCH', `/appointments/${appointment._id}/cancel`, { token: patient2Token })).status === 403);
  check('cancel with invalid id -> 400 (CastError)', (await request('PATCH', '/appointments/not-an-id/cancel', { token: patientToken })).status === 400);
  check('cancel unknown id -> 404', (await request('PATCH', '/appointments/000000000000000000000000/cancel', { token: patientToken })).status === 404);
  const cancelRes = await request('PATCH', `/appointments/${appointment._id}/cancel`, { token: patientToken });
  check('cancel by owner -> 200, status cancelled', cancelRes.status === 200 && cancelRes.body?.data?.status === 'cancelled');
  check('cancel response keeps doctor name (for state update)', !!cancelRes.body?.data?.doctorId?.name);
  check('cancel again -> 400 (only booked can be cancelled)', (await request('PATCH', `/appointments/${appointment._id}/cancel`, { token: patientToken })).status === 400);
  const rebookRes = await request('POST', '/appointments', { token: patient2Token, body: { doctorId: ownDoctorId, date: bookingDate, timeSlot: '10:30' } });
  check('cancelled slot can be booked again -> 201', rebookRes.status === 201, JSON.stringify(rebookRes.body));
  const rebooked = rebookRes.body?.data;

  console.log('\nStatus progression');
  const statusUrl = `/appointments/${rebooked?._id}/status`;
  check('status update as patient -> 403', (await request('PATCH', statusUrl, { token: patientToken, body: { status: 'checked-in' } })).status === 403);
  check('status update by other doctor -> 403', (await request('PATCH', statusUrl, { token: otherDoctorToken, body: { status: 'checked-in' } })).status === 403);
  check('invalid status value -> 400', (await request('PATCH', statusUrl, { token: doctorToken, body: { status: 'flying' } })).status === 400);
  check('skip booked -> completed -> 400', (await request('PATCH', statusUrl, { token: doctorToken, body: { status: 'completed' } })).status === 400);
  check('booked -> checked-in -> 200', (await request('PATCH', statusUrl, { token: doctorToken, body: { status: 'checked-in' } })).status === 200);
  check('backward checked-in -> booked -> 400', (await request('PATCH', statusUrl, { token: doctorToken, body: { status: 'booked' } })).status === 400);
  check('checked-in -> in-consultation -> 200', (await request('PATCH', statusUrl, { token: doctorToken, body: { status: 'in-consultation' } })).status === 200);
  check('in-consultation -> completed -> 200', (await request('PATCH', statusUrl, { token: doctorToken, body: { status: 'completed' } })).status === 200);
  check('completed -> cancelled via status -> 400', (await request('PATCH', statusUrl, { token: doctorToken, body: { status: 'cancelled' } })).status === 400);
  check('cancel a completed appointment -> 400', (await request('PATCH', `/appointments/${rebooked?._id}/cancel`, { token: patient2Token })).status === 400);
  const doctorList = await request('GET', '/appointments/doctor', { token: doctorToken });
  check('GET /appointments/doctor (extra) -> 200 with patient names', doctorList.status === 200 && !!doctorList.body?.data?.[0]?.patientId?.name);

  console.log('\nCache invalidation + DB validation');
  await request('GET', '/doctors'); // make sure the cache is filled
  const feeRes = await request('PATCH', `/doctors/${ownDoctorId}`, { token: doctorToken, body: { consultationFee: 50 } });
  check('consultationFee 50 -> 400 ValidationError', feeRes.status === 400 && feeRes.body?.errors?.length === 1, JSON.stringify(feeRes.body));
  const toggleRes = await request('PATCH', `/doctors/${ownDoctorId}`, { token: doctorToken, body: { isAvailable: false } });
  check('PATCH availability -> 200', toggleRes.status === 200 && toggleRes.body?.data?.isAvailable === false);
  const afterToggle = await request('GET', '/doctors');
  check('GET /doctors after update -> MISS with fresh data', afterToggle.headers.get('x-cache') === 'MISS' && afterToggle.body.data.find((d) => d._id === ownDoctorId)?.isAvailable === false);
  await request('PATCH', `/doctors/${ownDoctorId}`, { token: doctorToken, body: { isAvailable: true } }); // restore

  console.log('\nGeneral errors');
  const notFoundRes = await request('GET', '/does-not-exist');
  check('unknown route -> 404 JSON', notFoundRes.status === 404 && notFoundRes.body?.success === false);
  const badJsonRes = await request('POST', '/auth/login', { rawBody: '{"email": ' });
  check('invalid JSON -> 400 without stack trace', badJsonRes.status === 400 && !JSON.stringify(badJsonRes.body).includes('at '), JSON.stringify(badJsonRes.body));

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed === 0 ? 0 : 1);
}

run().catch((error) => {
  console.error('Test run crashed:', error.message);
  console.error('Is the server running?  (npm start)');
  process.exit(1);
});
