import { Router, Response } from 'express';
import { prisma } from '@nonstop/database';
import { z } from 'zod';
import type { AuthRequest } from '../middleware/auth';

export const pipelinesRouter = Router();

// List pipelines with stages and contact counts
pipelinesRouter.get('/', async (req: AuthRequest, res: Response) => {
  const pipelines = await prisma.pipeline.findMany({
    where: { organizationId: req.organizationId! },
    include: {
      stages: {
        orderBy: { order: 'asc' },
        include: { _count: { select: { contacts: true } } },
      },
    },
    orderBy: { createdAt: 'asc' },
  });
  res.json(pipelines);
});

// Get pipeline with contacts per stage
pipelinesRouter.get('/:id', async (req: AuthRequest, res: Response) => {
  const pipeline = await prisma.pipeline.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
    include: {
      stages: {
        orderBy: { order: 'asc' },
        include: {
          contacts: {
            take: 50,
            orderBy: { updatedAt: 'desc' },
          },
        },
      },
    },
  });
  if (!pipeline) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Pipeline not found' } });
  res.json(pipeline);
});

// Create pipeline
pipelinesRouter.post('/', async (req: AuthRequest, res: Response) => {
  const schema = z.object({
    name: z.string().min(1),
    stages: z.array(z.object({
      name: z.string().min(1),
      color: z.string().optional(),
    })),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: parsed.error.message } });
  }

  const pipeline = await prisma.pipeline.create({
    data: {
      name: parsed.data.name,
      organizationId: req.organizationId!,
      stages: {
        createMany: {
          data: parsed.data.stages.map((s, i) => ({
            name: s.name,
            order: i,
            color: s.color ?? '#6366f1',
          })),
        },
      },
    },
    include: { stages: { orderBy: { order: 'asc' } } },
  });

  res.status(201).json(pipeline);
});

// Move contact to different stage
pipelinesRouter.post('/move-contact', async (req: AuthRequest, res: Response) => {
  const { contactId, stageId } = req.body;
  if (!contactId || !stageId) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: 'contactId and stageId required' } });
  }

  const stage = await prisma.pipelineStage.findFirst({
    where: { id: stageId },
    include: { pipeline: true },
  });
  if (!stage || stage.pipeline.organizationId !== req.organizationId!) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Stage not found' } });
  }

  const contact = await prisma.contact.update({
    where: { id: contactId },
    data: { pipelineStageId: stageId },
    include: { pipelineStage: true },
  });

  res.json(contact);
});
