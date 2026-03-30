import { Router, Response } from 'express';
import { prisma } from '@nonstop/database';
import type { AuthRequest } from '../middleware/auth';

export const analyticsRouter = Router();

// Dashboard overview stats
analyticsRouter.get('/dashboard', async (req: AuthRequest, res: Response) => {
  const orgId = req.organizationId!;
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);

  const [
    totalContacts,
    newContacts30d,
    totalAppointments30d,
    completedAppointments30d,
    messagesSent30d,
    activeWorkflows,
    activeCampaigns,
  ] = await Promise.all([
    prisma.contact.count({ where: { organizationId: orgId } }),
    prisma.contact.count({ where: { organizationId: orgId, createdAt: { gte: thirtyDaysAgo } } }),
    prisma.appointment.count({ where: { organizationId: orgId, startTime: { gte: thirtyDaysAgo } } }),
    prisma.appointment.count({ where: { organizationId: orgId, status: 'COMPLETED', startTime: { gte: thirtyDaysAgo } } }),
    prisma.message.count({
      where: {
        direction: 'OUTBOUND',
        sentAt: { gte: thirtyDaysAgo },
        conversation: { organizationId: orgId },
      },
    }),
    prisma.workflow.count({ where: { organizationId: orgId, isActive: true } }),
    prisma.campaign.count({ where: { organizationId: orgId, status: 'ACTIVE' } }),
  ]);

  res.json({
    totalContacts,
    newContacts30d,
    totalAppointments30d,
    completedAppointments30d,
    appointmentCompletionRate: totalAppointments30d > 0 ? (completedAppointments30d / totalAppointments30d * 100).toFixed(1) : 0,
    messagesSent30d,
    activeWorkflows,
    activeCampaigns,
  });
});

// Lead source breakdown
analyticsRouter.get('/lead-sources', async (req: AuthRequest, res: Response) => {
  const orgId = req.organizationId!;
  const contacts = await prisma.contact.groupBy({
    by: ['source'],
    where: { organizationId: orgId },
    _count: true,
    orderBy: { _count: { source: 'desc' } },
  });

  res.json(contacts.map((c) => ({
    source: c.source ?? 'unknown',
    count: c._count,
  })));
});

// Pipeline conversion funnel
analyticsRouter.get('/pipeline-funnel', async (req: AuthRequest, res: Response) => {
  const orgId = req.organizationId!;
  const pipelineId = req.query.pipelineId as string;

  const where: Record<string, unknown> = { organizationId: orgId };
  if (pipelineId) where.id = pipelineId;

  const pipelines = await prisma.pipeline.findMany({
    where: where as any,
    include: {
      stages: {
        orderBy: { order: 'asc' },
        include: { _count: { select: { contacts: true } } },
      },
    },
  });

  res.json(pipelines.map((p) => ({
    pipeline: p.name,
    stages: p.stages.map((s) => ({
      name: s.name,
      count: s._count.contacts,
      color: s.color,
    })),
  })));
});

// Track event
analyticsRouter.post('/events', async (req: AuthRequest, res: Response) => {
  const { type, contactId, metadata } = req.body;
  if (!type) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: 'Event type is required' } });
  }

  const event = await prisma.event.create({
    data: {
      organizationId: req.organizationId!,
      type,
      contactId,
      metadata: metadata ?? {},
    },
  });
  res.status(201).json(event);
});

// Get events timeline
analyticsRouter.get('/events', async (req: AuthRequest, res: Response) => {
  const contactId = req.query.contactId as string;
  const type = req.query.type as string;

  const where: Record<string, unknown> = { organizationId: req.organizationId! };
  if (contactId) where.contactId = contactId;
  if (type) where.type = type;

  const events = await prisma.event.findMany({
    where: where as any,
    include: { contact: { select: { id: true, firstName: true, lastName: true } } },
    orderBy: { timestamp: 'desc' },
    take: 100,
  });
  res.json(events);
});
