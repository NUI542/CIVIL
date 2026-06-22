import express from 'express';
import {
  getCategories,
  createCategory,
  deleteCategory
} from '../controllers/categoryController.js';
import { adminAuthMiddleware } from '../middleware/adminAuth.js';

const router = express.Router();

// Get all categories (public)
router.get('/', getCategories);

// Create category (admin only)
router.post('/', adminAuthMiddleware, createCategory);

// Delete category (admin only)
router.delete('/:categoryId', adminAuthMiddleware, deleteCategory);

export default router;
