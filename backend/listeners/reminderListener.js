// listeners/reminderListener.js
// Simulates sending an SMS reminder after an appointment is booked.
// It waits 2 seconds (like a slow SMS gateway) WITHOUT blocking the HTTP response.
const { appointmentEvents, APPOINTMENT_BOOKED } = require('../events/appointmentEvents');

// Small helper: a Promise that resolves after `ms` milliseconds.
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendSmsReminder(details) {
  try {
    console.log(
      `[${new Date().toISOString()}] [Reminder] START  SMS for ${details.appointmentNo} ` +
        `(${details.doctorName}, ${details.date} at ${details.timeSlot})`
    );

    await wait(2000); // pretend we are calling an SMS provider

    console.log(`[${new Date().toISOString()}] [Reminder] DONE   SMS sent for ${details.appointmentNo}`);
  } catch (error) {
    // An error here must never crash the server or affect the booking API.
    console.error(`[${new Date().toISOString()}] [Reminder] FAILED for ${details.appointmentNo}:`, error.message);
  }
}

let isRegistered = false;

// Called ONCE from server.js during startup. The flag guarantees we never add
// the same listener twice (which would send two SMS for every booking).
function registerReminderListener() {
  if (isRegistered) return;
  appointmentEvents.on(APPOINTMENT_BOOKED, sendSmsReminder);
  isRegistered = true;
  console.log('Reminder listener registered for event:', APPOINTMENT_BOOKED);
}

module.exports = { registerReminderListener };
