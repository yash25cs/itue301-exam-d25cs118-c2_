// middleware/authGuard.js
// Protects routes: the request must carry a valid JWT in the header
//   Authorization: Bearer <token>
// If valid, the user's id and role are attached to req.user for later middleware.
const jwt = require('jsonwebtoken');

function authGuard(req, res, next) {
  const authHeader = req.headers.authorization || '';

  // The header must start with "Bearer " followed by the token.
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please log in.',
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    // verify() checks the signature AND the expiry (exp). It throws if either fails.
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.id, role: decoded.role };
    next();
  } catch (error) {
    const message =
      error.name === 'TokenExpiredError'
        ? 'Your session has expired. Please log in again.'
        : 'Invalid token. Please log in again.';
    return res.status(401).json({ success: false, message });
  }
}

module.exports = authGuard;
