import { Router } from 'express';
import { analyzeSymptoms, getAnalysisHistory, getAnalysisById, deleteAnalysis, handleFollowUpAnalysis } from '../controllers/analysisController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/', authMiddleware, analyzeSymptoms);
router.post('/follow-up', authMiddleware, handleFollowUpAnalysis);
router.get('/history', authMiddleware, getAnalysisHistory);
router.get('/:id', authMiddleware, getAnalysisById);
router.delete('/:id', authMiddleware, deleteAnalysis);

export default router;
