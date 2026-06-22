import express from 'express';
import { adminLogin, getCurrentAdmin } from '../controllers/adminAuthController.js';
import { adminAuthMiddleware } from '../middleware/adminAuth.js';

const router = express.Router();

// Admin login
router.post('/login', adminLogin);

// Get current admin (protected route)
router.get('/me', adminAuthMiddleware, getCurrentAdmin);

export default router;
