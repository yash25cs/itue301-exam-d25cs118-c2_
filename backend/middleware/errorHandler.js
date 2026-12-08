// middleware/errorHandler.js
// The last two middleware in the pipeline (registered after all routes in server.js).

// 1) notFound: no route matched the request -> 404.
function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

// 2) errorHandler: any error passed with next(error) ends up here.
// Express recognises an error handler because it has FOUR parameters.
// We turn known error types into clear JSON messages and never send the stack trace.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Log the full error on the server console for the developer only.
  console.error(`[${new Date().toISOString()}] Error:`, err.stack || err);

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Something went wrong';
  let errors;

  // Mongoose schema validation failed (required, min, max, enum, match ...).
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Database validation failed';
    errors = Object.values(err.errors).map((fieldError) => fieldError.message);
  }

  // A value could not be converted to the schema type, e.g. "abc" used as an ObjectId.
  else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value "${err.value}" for field "${err.path}"`;
  }

  // Unique index violated (duplicate email, or the same doctor/date/slot booked twice).
  else if (err.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyPattern || err.keyValue || {});
    if (duplicateFields.includes('email')) {
      message = 'An account with this email already exists';
    } else if (duplicateFields.includes('timeSlot')) {
      message = 'This time slot is already booked for the selected doctor. Please choose another slot.';
    } else {
      message = `Duplicate value for: ${duplicateFields.join(', ')}`;
    }
  }

  // The request body was not valid JSON.
  else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Request body contains invalid JSON';
  }

  // Never leak internal details of unexpected 500 errors to the client.
  if (statusCode === 500) {
    message = 'Internal server error. Please try again later.';
  }

  const body = { success: false, message };
  if (errors) body.errors = errors;
  res.status(statusCode).json(body);
}

module.exports = { notFound, errorHandler };
