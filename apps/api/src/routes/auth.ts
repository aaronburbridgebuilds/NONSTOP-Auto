import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '@nonstop/database';
import { z } from 'zod';
import { generateSlug } from '@nonstop/shared';
import { authLimiter } from '../middleware/rateLimit';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  organizationName: z.string().min(1),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

authRouter.post('/register', authLimiter, async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: parsed.error.message } });
  }

  const { email, password, name, organizationName } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return res.status(409).json({ error: { code: 'EMAIL_EXISTS', message: 'Email already registered' } });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const slug = generateSlug(organizationName) + '-' + Date.now().toString(36);

  const org = await prisma.organization.create({
    data: {
      name: organizationName,
      slug,
      users: {
        create: { email, name, passwordHash, role: 'OWNER' },
      },
      pipelines: {
        create: {
          name: 'Sales Pipeline',
          isDefault: true,
          stages: {
            createMany: {
              data: [
                { name: 'New Lead', order: 0, color: '#6366f1' },
                { name: 'Contacted', order: 1, color: '#3b82f6' },
                { name: 'Qualified', order: 2, color: '#0ea5e9' },
                { name: 'Appointment Set', order: 3, color: '#14b8a6' },
                { name: 'Proposal Sent', order: 4, color: '#eab308' },
                { name: 'Won', order: 5, color: '#22c55e' },
                { name: 'Lost', order: 6, color: '#ef4444' },
              ],
            },
          },
        },
      },
    },
    include: { users: true },
  });

  const user = org.users[0];
  const token = jwt.sign(
    { userId: user.id, organizationId: org.id },
    process.env.NEXTAUTH_SECRET ?? 'dev-secret',
    { expiresIn: '7d' }
  );

  res.status(201).json({
    token,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    organization: { id: org.id, name: org.name, slug: org.slug },
  });
});

authRouter.post('/login', authLimiter, async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: parsed.error.message } });
  }

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { email },
    include: { organization: true },
  });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } });
  }

  const token = jwt.sign(
    { userId: user.id, organizationId: user.organizationId },
    process.env.NEXTAUTH_SECRET ?? 'dev-secret',
    { expiresIn: '7d' }
  );

  res.json({
    token,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    organization: { id: user.organization.id, name: user.organization.name, slug: user.organization.slug },
  });
});

authRouter.get('/me', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing token' } });
  }

  try {
    const payload = jwt.verify(authHeader.slice(7), process.env.NEXTAUTH_SECRET ?? 'dev-secret') as {
      userId: string;
    };
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: { organization: true },
    });
    if (!user) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
    res.json({
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      organization: { id: user.organization.id, name: user.organization.name, slug: user.organization.slug },
    });
  } catch {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid token' } });
  }
});
