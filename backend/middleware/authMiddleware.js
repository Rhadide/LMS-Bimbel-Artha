// ==============================================================================
// AUTH MIDDLEWARE (backend/middleware/authMiddleware.js)
// Melindungi rute API yang membutuhkan autentikasi pengguna.
// Token ditandatangani (HMAC) & berkedaluwarsa, tidak bisa ditebak/dipalsukan.
// ==============================================================================

const db = require('../config/database');

function resolveUser(req) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return { error: 'Akses ditolak. Token otorisasi tidak disertakan.' };

  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) return { error: 'Format token tidak valid.' };

  if (db.isTokenRevoked(token)) {
    return { error: 'Sesi telah diakhiri (token dibatalkan). Silakan login kembali.' };
  }

  const userId = db.verifyToken(token);
  if (!userId) return { error: 'Token kedaluwarsa atau tidak valid. Silakan login kembali.' };

  const user = db.findUserById(userId);
  if (!user || !user.is_active) return { error: 'Sesi tidak valid atau pengguna tidak aktif.' };

  return { user, token };
}

const authMiddleware = (req, res, next) => {
  const r = resolveUser(req);
  if (r.error) return res.status(401).json({ success: false, message: r.error });
  req.user = r.user;
  req.token = r.token;
  next();
};

// Jika ada header auth yang sah, set req.user; jika tidak, lanjut sebagai tamu.
const optionalAuth = (req, res, next) => {
  const r = resolveUser(req);
  if (!r.error) {
    req.user = r.user;
    req.token = r.token;
  }
  next();
};

// Batasi rute ke role tertentu: requireRole('admin'), requireRole('tentor', 'admin')
const requireRole = (...roles) => (req, res, next) => {
  if (req.user && roles.includes(req.user.role)) return next();
  return res.status(403).json({ success: false, message: 'Akses ditolak untuk peran Anda.' });
};

authMiddleware.authMiddleware = authMiddleware;
authMiddleware.optionalAuth = optionalAuth;
authMiddleware.requireRole = requireRole;

module.exports = authMiddleware;
