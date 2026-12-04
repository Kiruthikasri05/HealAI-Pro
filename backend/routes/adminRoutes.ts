import { Router } from 'express';
import { getAdminDashboardStats } from '../controllers/adminController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { adminMiddleware } from '../middleware/adminMiddleware.js';

const router = Router();

router.get('/dashboard', authMiddleware, adminMiddleware, getAdminDashboardStats);

export default router;
