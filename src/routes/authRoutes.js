/**
 * ─────────────────────────────────────────────
 *  GME Backend │ src/routes/authRoutes.js
 *  Auth endpoints: login, me, register (admin only)
 * ─────────────────────────────────────────────
 */

const express  = require('express');
const router   = express.Router();

const { login, getMe, registerProvider } = require('../controllers/authController');
const { isAuth, isAdmin }                = require('../middleware/authMiddleware');

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user (Admin or Provider) → returns JWT
 * @access  Public
 * @body    { email: string, password: string }
 *
 * Response:
 *   { success: true, token: "eyJ...", user: { id, name, email, role } }
 */
router.post('/login', login);

/**
 * @route   GET /api/auth/me
 * @desc    Get the currently logged-in user's profile
 * @access  Private – requires Bearer token
 *
 * Response:
 *   { success: true, user: { id, name, email, role, isActive, createdAt } }
 */
router.get('/me', isAuth, getMe);

/**
 * @route   POST /api/auth/register
 * @desc    Create a new Provider account (Admin only)
 * @access  Private – Admin only
 * @body    { name: string, email: string, password: string }
 *
 * Response:
 *   { success: true, message: "...", user: { id, name, email, role } }
 */
router.post('/register', isAuth, isAdmin, registerProvider);

module.exports = router;
