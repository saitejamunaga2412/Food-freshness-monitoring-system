const multer = require('multer');

function formatServerError(err, fallbackMessage = 'An unexpected server error occurred.') {
  if (process.env.NODE_ENV === 'production') {
    return { message: fallbackMessage };
  }
  return {
    message: fallbackMessage,
    error: err?.message
  };
}

function globalErrorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        message: 'File too large. Maximum allowed image size is 5 MB.'
      });
    }
    return res.status(400).json({
      message: 'Invalid file upload.'
    });
  }

  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      message: 'Malformed JSON request body.'
    });
  }

  if (err && typeof err.message === 'string' && err.message.includes('CORS')) {
    return res.status(403).json({
      message: err.message
    });
  }

  const status = err?.statusCode || err?.status || 500;
  if (status >= 500) {
    console.error('Unhandled server error:', err?.message || err);
  }

  const message =
    status >= 500 && process.env.NODE_ENV === 'production'
      ? 'An unexpected server error occurred. Please try again later.'
      : err?.message || 'An unexpected server error occurred.';

  return res.status(status).json({ message });
}

module.exports = {
  formatServerError,
  globalErrorHandler
};
