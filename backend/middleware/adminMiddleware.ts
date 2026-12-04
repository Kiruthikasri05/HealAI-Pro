import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './authMiddleware.js';

export function adminMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized access' });
  }

  // Check if user is admin email or has admin role
  if (req.user.email?.includes('admin') || req.user.role === 'admin') {
    return next();
  }

  return res.status(403).json({ error: 'Forbidden: Admin credentials required' });
}
