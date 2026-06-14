/**
 * ─────────────────────────────────────────────
 *  GME Backend │ src/middleware/authMiddleware.js
 *  JWT authentication + role-based authorization
 * ─────────────────────────────────────────────
 */

const jwt  = require('jsonwebtoken');
const User = require('../models/User');

/**
 * isAuth
 * ──────
 * Verifies the Bearer JWT in the Authorization header.
 * On success, attaches the full user document to req.user.
 */
const isAuth = async (req, res, next) => {
  try {
    // ── 1. Extract token ──────────────────────────────────────────────────
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'No token provided. Authorization denied.',
      });
    }

    const token = authHeader.split(' ')[1];

    // ── 2. Verify signature & expiry ─────────────────────────────────────
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      const message =
        err.name === 'TokenExpiredError'
          ? 'Token has expired. Please log in again.'
          : 'Invalid token. Authorization denied.';
      return res.status(401).json({ success: false, message });
    }

    // ── 3. Fetch user from DB (ensures user still exists & is active) ─────
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User belonging to this token no longer exists.',
      });
    }

    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Your account has been deactivated. Contact support.',
      });
    }

    // ── 4. Attach user to request ─────────────────────────────────────────
    req.user = user;
    next();

  } catch (err) {
    console.error('isAuth error:', err);
    res.status(500).json({ success: false, message: 'Server error during authentication.' });
  }
};

/**
 * isAdmin
 * ───────
 * Must be used AFTER isAuth.
 * Restricts access to users with role === 'admin'.
 */
const isAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Not authenticated. Run isAuth before isAdmin.',
    });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admin privileges required.',
    });
  }

  next();
};

/**
 * isProvider
 * ──────────
 * Must be used AFTER isAuth.
 * Restricts access to users with role === 'provider'.
 * Admins are intentionally NOT allowed here.
 */
const isProvider = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Not authenticated.',
    });
  }

  if (req.user.role !== 'provider') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Provider account required.',
    });
  }

  next();
};

module.exports = { isAuth, isAdmin, isProvider };
