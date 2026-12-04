import { Response } from 'express';
import { db } from '../config/database.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { chatWithAssistantGemini } from '../services/geminiService.js';

export async function chatWithAssistant(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id || 'usr-demo-001';
    const { message, language = 'en' } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Please enter a message.' });
    }

    // Get recent chat history for context
    const recentHistory = db.chat_history
      .filter(c => c.user_id === userId)
      .slice(-6)
      .map(c => [
        { role: 'user', content: c.message },
        { role: 'model', content: c.response }
      ])
      .flat();

    const responseText = await chatWithAssistantGemini(message, recentHistory, language);

    const chatRecord = {
      id: `ch-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      user_id: userId,
      message,
      response: responseText,
      created_at: new Date().toISOString(),
    };

    db.chat_history.push(chatRecord);
    db.saveToFile();

    return res.json({
      message: 'Response generated',
      chat: chatRecord,
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Chatbot error: ' + err.message });
  }
}

export async function getChatHistory(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    const history = db.chat_history.filter(c => c.user_id === userId);
    return res.json({ history });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to retrieve chat history.' });
  }
}

export async function clearChatHistory(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    db.chat_history = db.chat_history.filter(c => c.user_id !== userId);
    db.saveToFile();
    return res.json({ message: 'Chat history cleared successfully.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to clear chat history.' });
  }
}
