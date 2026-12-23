const { rateLimit } = require('express-rate-limit');

function parseLimit(envKey, defaultMax) {
  const raw = Number(process.env[envKey]);
  return Number.isFinite(raw) && raw > 0 ? raw : defaultMax;
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: () => parseLimit('RATE_LIMIT_LOGIN_MAX', 20),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Please try again later.' }
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: () => parseLimit('RATE_LIMIT_REGISTER_MAX', 15),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many registration attempts. Please try again later.' }
});

const scanLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: () => parseLimit('RATE_LIMIT_SCAN_MAX', 60),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many scan requests. Please try again later.' }
});

module.exports = {
  loginLimiter,
  registerLimiter,
  scanLimiter
};
