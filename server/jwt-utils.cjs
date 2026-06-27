const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// Get JWT secret from env, generate one only for local development.
const configuredSecret = process.env.JWT_SECRET;
if (!configuredSecret && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET is required in production');
}
if (!configuredSecret) {
  console.warn('⚠️ JWT_SECRET is missing. Development tokens will be invalidated on server restart.');
}

const JWT_SECRET = configuredSecret || crypto.randomBytes(32).toString('hex');
const JWT_EXPIRY = '7d'; // 7 days for session persistence

function generateToken(userId, username) {
  return jwt.sign(
    { userId, username, iat: Math.floor(Date.now() / 1000) },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRY }
  );
}

function verifyToken(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return { valid: true, data: decoded };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

function extractToken(authHeader) {
  if (!authHeader) return null;
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') return null;
  return parts[1];
}

module.exports = {
  JWT_SECRET,
  JWT_EXPIRY,
  generateToken,
  verifyToken,
  extractToken,
};
