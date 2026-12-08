// events/appointmentEvents.js
// A custom event emitter used to run work "in the background" after a booking.
// The controller only emits an event; listeners decide what to do with it.
const EventEmitter = require('events');

class AppointmentEventEmitter extends EventEmitter {}

// Event names are kept as constants so we never mistype them.
const APPOINTMENT_BOOKED = 'appointment-booked';

// Export ONE shared instance. Every file that requires this module gets the same
// object (Node caches modules), so emit() and on() talk to the same emitter.
const appointmentEvents = new AppointmentEventEmitter();

module.exports = { appointmentEvents, APPOINTMENT_BOOKED };
