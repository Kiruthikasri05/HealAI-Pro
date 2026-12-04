import { Router } from 'express';
import { uploadReport, getReports, deleteReport } from '../controllers/reportController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = Router();

router.post('/upload', authMiddleware, upload.single('report_file'), uploadReport);
router.get('/', authMiddleware, getReports);
router.delete('/:id', authMiddleware, deleteReport);

export default router;
