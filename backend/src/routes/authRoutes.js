import express from 'express';
import { githubLogin, githubCallback, getCurrentUser, logout } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// GitHub OAuth
router.get('/github/login', githubLogin);
router.get('/github/callback', githubCallback);

// Current authenticated user (session-based)
router.get('/me', requireAuth, getCurrentUser);

// Logout (destroys the session)
router.post('/logout', logout);

export default router;