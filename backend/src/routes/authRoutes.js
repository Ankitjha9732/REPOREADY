import express from 'express';
import { githubLogin, githubCallback, getCurrentUser, logout } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';

const router = express.Router();

// GitHub OAuth (rate limited to blunt login/callback abuse)
router.get('/github/login', authLimiter, githubLogin);
router.get('/github/callback', authLimiter, githubCallback);

// Current authenticated user (session-based)
router.get('/me', requireAuth, getCurrentUser);

// Logout (destroys the session)
router.post('/logout', logout);

export default router;