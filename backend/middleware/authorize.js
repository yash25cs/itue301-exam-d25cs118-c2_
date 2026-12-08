// middleware/authorize.js
// Role-based access control. Usage in a route:
//   router.post('/', authGuard, authorize('patient'), controllerFn)
// authorize(...roles) RETURNS a middleware function (a "middleware factory"),
// so the same code can protect routes for different roles.
function authorize(...allowedRoles) {
  return function checkRole(req, res, next) {
    // authGuard must run first; without it we do not know who the user is.
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required. Please log in.' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. This action is only allowed for: ${allowedRoles.join(', ')}.`,
      });
    }

    next();
  };
}

module.exports = authorize;
