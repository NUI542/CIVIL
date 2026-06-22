import express from 'express';
import {
  createForum,
  getForumByDocument,
  getForumById,
  getAllForums,
  addOpinion,
  voteOpinion,
  generateReport,
  getReport,
  updateForumDetails
} from '../controllers/forumController.js';

const router = express.Router();

// Create new forum
router.post('/', createForum);

// Get all forums
router.get('/', getAllForums);

// Get forum by document ID
router.get('/document/:documentId', getForumByDocument);

// Get forum by ID
router.get('/:forumId', getForumById);

// Update forum details (deadline, concerned, supporting docs)
router.patch('/:forumId/details', updateForumDetails);

// Generate report for forum
router.post('/:forumId/generate-report', generateReport);

// Get forum report
router.get('/:forumId/report', getReport);

// Add opinion to forum
router.post('/:forumId/opinions', addOpinion);

// Vote on opinion
router.post('/:forumId/opinions/:opinionId/vote', voteOpinion);

export default router;
