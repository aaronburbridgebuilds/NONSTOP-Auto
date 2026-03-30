import { Router, Response } from 'express';
import { prisma } from '@nonstop/database';
import { z } from 'zod';
import type { AuthRequest } from '../middleware/auth';

export const campaignsRouter = Router();

// List campaigns
campaignsRouter.get('/', async (req: AuthRequest, res: Response) => {
  const campaigns = await prisma.campaign.findMany({
    where: { organizationId: req.organizationId! },
    include: { _count: { select: { enrollments: true } } },
    orderBy: { updatedAt: 'desc' },
  });
  res.json(campaigns);
});

// Get campaign with enrollment stats
campaignsRouter.get('/:id', async (req: AuthRequest, res: Response) => {
  const campaign = await prisma.campaign.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
    include: {
      enrollments: {
        take: 50,
        orderBy: { enrolledAt: 'desc' },
      },
    },
  });
  if (!campaign) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Campaign not found' } });
  res.json(campaign);
});

// Create campaign
campaignsRouter.post('/', async (req: AuthRequest, res: Response) => {
  const schema = z.object({
    name: z.string().min(1),
    type: z.enum(['NURTURE', 'REACTIVATION', 'REVIEW_REQUEST', 'REFERRAL', 'MEMBERSHIP', 'CUSTOM']),
    targetFilter: z.record(z.unknown()).optional(),
    steps: z.array(z.object({
      id: z.string(),
      action: z.string(),
      config: z.record(z.unknown()),
      delay: z.object({
        value: z.number(),
        unit: z.enum(['minutes', 'hours', 'days']),
      }),
    })),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: parsed.error.message } });
  }

  const campaign = await prisma.campaign.create({
    data: {
      ...parsed.data,
      targetFilter: (parsed.data.targetFilter as any) ?? {},
      steps: parsed.data.steps as any,
      organizationId: req.organizationId!,
    },
  });
  res.status(201).json(campaign);
});

// Activate/pause campaign
campaignsRouter.patch('/:id/status', async (req: AuthRequest, res: Response) => {
  const { status } = req.body;
  if (!['ACTIVE', 'PAUSED'].includes(status)) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: 'Status must be ACTIVE or PAUSED' } });
  }

  await prisma.campaign.updateMany({
    where: { id: req.params.id, organizationId: req.organizationId! },
    data: { status },
  });
  res.json({ success: true });
});

// Enroll contacts in campaign
campaignsRouter.post('/:id/enroll', async (req: AuthRequest, res: Response) => {
  const { contactIds } = req.body;
  if (!Array.isArray(contactIds) || contactIds.length === 0) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: 'contactIds array required' } });
  }

  const campaign = await prisma.campaign.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  if (!campaign) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Campaign not found' } });

  const enrollments = await Promise.all(
    contactIds.map(async (contactId: string) => {
      try {
        return await prisma.campaignEnrollment.create({
          data: { campaignId: campaign.id, contactId },
        });
      } catch {
        return null; // Skip duplicates
      }
    })
  );

  // Trigger workflow for each enrollment
  const engine = req.app.get('workflowEngine');
  if (engine) {
    for (const enrollment of enrollments.filter(Boolean)) {
      await engine.handleTrigger({
        type: 'campaign.enrolled',
        organizationId: req.organizationId!,
        contactId: enrollment!.contactId,
        data: { campaignId: campaign.id, campaignType: campaign.type },
      });
    }
  }

  res.json({ enrolled: enrollments.filter(Boolean).length, skipped: enrollments.filter((e) => !e).length });
});

// Delete campaign
campaignsRouter.delete('/:id', async (req: AuthRequest, res: Response) => {
  await prisma.campaign.deleteMany({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  res.status(204).send();
});
