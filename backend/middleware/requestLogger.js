// middleware/requestLogger.js
// Logs every request: method, path, final status code and how long it took.
// We listen for the response's "finish" event, because only then is the
// final status code known (it may be set later by a controller or error handler).
function requestLogger(req, res, next) {
  const startTime = Date.now();

  res.on('finish', () => {
    const durationMs = Date.now() - startTime;
    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs} ms)`
    );
  });

  next(); // hand the request on to the next middleware / route
}

module.exports = requestLogger;
