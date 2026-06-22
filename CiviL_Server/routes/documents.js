import express from 'express';
import {
  uploadDocument,
  uploadDocuments,
  getDocuments,
  getDocument,
  deleteDocument,
  downloadDocument
} from '../controllers/documentController.js';
import { adminAuthMiddleware } from '../middleware/adminAuth.js';
import upload from '../config/multer.js';

const router = express.Router();

// Public routes (no authentication required)
// Get all documents (with optional filters)
router.get('/', getDocuments);

// Get single document by ID
router.get('/:id', getDocument);

// Protected routes (require admin authentication)
// Upload single document
router.post('/upload', adminAuthMiddleware, upload.single('document'), uploadDocument);

// Upload multiple documents (batch upload)
router.post('/upload-batch', adminAuthMiddleware, upload.array('documents', 10), uploadDocuments);

// Download document (admin only)
router.get('/:id/download', adminAuthMiddleware, downloadDocument);

// Delete document (admin only)
router.delete('/:id', adminAuthMiddleware, deleteDocument);

export default router;
