import express from 'express';
import {
  createChatSession,
  sendMessage,
  getUserChatSessions,
  getChatSession,
  deleteChatSession,
  togglePinChatSession
} from '../controllers/chatController.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

// All chat routes require authentication
router.use(authMiddleware);

// Create or get chat session
router.post('/sessions', createChatSession);

// Send message and get AI response
router.post('/messages', sendMessage);

// Get user's chat sessions
router.get('/sessions', getUserChatSessions);

// Get single chat session with all messages
router.get('/sessions/:sessionId', getChatSession);

// Pin/Unpin chat session
router.patch('/sessions/:sessionId/pin', togglePinChatSession);

// Delete chat session
router.delete('/sessions/:sessionId', deleteChatSession);

export default router;
