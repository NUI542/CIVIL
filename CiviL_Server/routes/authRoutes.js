import express from 'express';
import passport from 'passport';
import { 
  signup, 
  login, 
  googleCallback, 
  completeProfile, 
  getCurrentUser 
} from '../controllers/authController.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

// Manual Authentication Routes
router.post('/signup', signup);
router.post('/login', login);

// Google OAuth Routes
router.get('/google',
  passport.authenticate('google', { 
    scope: ['profile', 'email'],
    session: false 
  })
);

router.get('/google/callback',
  passport.authenticate('google', { 
    failureRedirect: '/login',
    session: false 
  }),
  googleCallback
);

// Protected Routes
router.post('/complete-profile', authMiddleware, completeProfile);
router.get('/me', authMiddleware, getCurrentUser);

export default router;
