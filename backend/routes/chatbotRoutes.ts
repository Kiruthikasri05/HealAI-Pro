import { Router } from 'express';
import { chatWithAssistant, getChatHistory, clearChatHistory } from '../controllers/chatbotController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/', authMiddleware, chatWithAssistant);
router.get('/history', authMiddleware, getChatHistory);
router.delete('/history', authMiddleware, clearChatHistory);

export default router;
