import { Response, NextFunction } from 'express';
import type { AuthRequest } from './auth';

export function tenantMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.organizationId) {
    return res.status(403).json({ error: { code: 'NO_TENANT', message: 'No organization context' } });
  }
  next();
}
