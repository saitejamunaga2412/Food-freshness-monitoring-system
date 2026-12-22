const jwt = require('jsonwebtoken');

function isPresentationModeEnabled() {
  return (
    process.env.NODE_ENV !== 'production' &&
    String(process.env.ALLOW_PRESENTATION_MODE).toLowerCase() === 'true'
  );
}

function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length > 0) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable is required in production');
  }
  return 'freshdetect-dev-secret-key';
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Authentication required. Please sign in.',
      code: 'NO_TOKEN'
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      message: 'Authentication token is missing.',
      code: 'NO_TOKEN'
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = {
      id: decoded.id,
      role: decoded.role || 'Staff',
      email: decoded.email || '',
      name: decoded.name || 'User'
    };
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        message: 'Your session has expired. Please sign in again.',
        code: 'TOKEN_EXPIRED'
      });
    }
    return res.status(401).json({
      message: 'Invalid authentication token.',
      code: 'TOKEN_INVALID'
    });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'You do not have permission to perform this action.'
      });
    }
    return next();
  };
}

module.exports = {
  authMiddleware,
  requireRole,
  getJwtSecret,
  isPresentationModeEnabled
};
