import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '@nonstop/database';

export interface AuthRequest extends Request {
  userId?: string;
  organizationId?: string;
}

export async function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing auth token' } });
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, process.env.NEXTAUTH_SECRET ?? 'dev-secret') as {
      userId: string;
      organizationId: string;
    };
    req.userId = payload.userId;
    req.organizationId = payload.organizationId;
    next();
  } catch {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid token' } });
  }
}
