/**
 * ─────────────────────────────────────────────
 *  GME Backend │ src/controllers/authController.js
 *  Authentication: Login (Admin + Providers)
 * ─────────────────────────────────────────────
 */

const jwt  = require('jsonwebtoken');
const User = require('../models/User');

// ── Helper: sign JWT ──────────────────────────────────────────────────────
const signToken = (userId, role) => {
  return jwt.sign(
    { id: userId, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

// ── Helper: build and send token response ────────────────────────────────
const sendTokenResponse = (user, statusCode, res) => {
  const token = signToken(user._id, user.role);

  // Strip password from the user object before sending
  const userPayload = {
    id:        user._id,
    name:      user.name,
    email:     user.email,
    role:      user.role,
    isActive:  user.isActive,
    createdAt: user.createdAt,
  };

  res.status(statusCode).json({
    success: true,
    token,
    user: userPayload,
  });
};

// ─────────────────────────────────────────────
//  POST /api/auth/login
// ─────────────────────────────────────────────
/**
 * @desc    Login – Admin or Provider
 * @route   POST /api/auth/login
 * @access  Public
 * @body    { email: string, password: string }
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // ── 1. Basic presence validation ──────────────────────────────────────
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email and password.',
      });
    }

    // ── 2. Find user by email – explicitly select password field ──────────
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!user) {
      // Return same message as wrong password to avoid email enumeration
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials.',
      });
    }

    // ── 3. Check account is active ────────────────────────────────────────
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Your account has been deactivated. Please contact support.',
      });
    }

    // ── 4. Compare password ───────────────────────────────────────────────
    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials.',
      });
    }

    // ── 5. Issue JWT ──────────────────────────────────────────────────────
    sendTokenResponse(user, 200, res);

  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────
//  GET /api/auth/me
// ─────────────────────────────────────────────
/**
 * @desc    Get currently authenticated user
 * @route   GET /api/auth/me
 * @access  Private (isAuth)
 */
const getMe = async (req, res, next) => {
  try {
    // req.user is already attached by isAuth middleware
    res.status(200).json({
      success: true,
      user: req.user,
    });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────
//  POST /api/auth/register  (Admin-only helper)
// ─────────────────────────────────────────────
/**
 * @desc    Register a new Provider account (Admin only)
 * @route   POST /api/auth/register
 * @access  Private (isAuth + isAdmin)
 * @body    { name, email, password, role? }
 */
const registerProvider = async (req, res, next) => {
  try {
    const { name, email, password, role = 'provider' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'name, email, and password are required.',
      });
    }

    // Prevent creating a second admin via this endpoint
    if (role === 'admin') {
      return res.status(400).json({
        success: false,
        message: 'Cannot create admin accounts via this endpoint.',
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'A user with this email already exists.',
      });
    }

    const newUser = await User.create({ name, email, password, role });

    res.status(201).json({
      success: true,
      message: `Provider account created for ${newUser.email}`,
      user: {
        id:    newUser._id,
        name:  newUser.name,
        email: newUser.email,
        role:  newUser.role,
      },
    });

  } catch (err) {
    next(err);
  }
};

module.exports = { login, getMe, registerProvider };
