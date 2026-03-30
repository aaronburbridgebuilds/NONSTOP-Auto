import { Router, Response } from 'express';
import { prisma } from '@nonstop/database';
import { z } from 'zod';
import type { AuthRequest } from '../middleware/auth';
import { paginationMeta, DEFAULT_PAGE_SIZE } from '@nonstop/shared';

export const contactsRouter = Router();

const createContactSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  source: z.string().optional(),
  tags: z.array(z.string()).optional(),
  customFields: z.record(z.unknown()).optional(),
  pipelineStageId: z.string().optional(),
});

// List contacts with filtering/search
contactsRouter.get('/', async (req: AuthRequest, res: Response) => {
  const orgId = req.organizationId!;
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const pageSize = Math.min(100, parseInt(req.query.pageSize as string) || DEFAULT_PAGE_SIZE);
  const search = req.query.search as string | undefined;
  const tag = req.query.tag as string | undefined;
  const stageId = req.query.stageId as string | undefined;
  const source = req.query.source as string | undefined;

  const where: Record<string, unknown> = { organizationId: orgId };
  if (search) {
    where.OR = [
      { firstName: { contains: search, mode: 'insensitive' } },
      { lastName: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search } },
    ];
  }
  if (tag) where.tags = { has: tag };
  if (stageId) where.pipelineStageId = stageId;
  if (source) where.source = source;

  const [contacts, total] = await Promise.all([
    prisma.contact.findMany({
      where: where as any,
      include: { pipelineStage: true },
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.contact.count({ where: where as any }),
  ]);

  res.json({ data: contacts, ...paginationMeta(total, page, pageSize) });
});

// Get single contact
contactsRouter.get('/:id', async (req: AuthRequest, res: Response) => {
  const contact = await prisma.contact.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
    include: {
      pipelineStage: { include: { pipeline: true } },
      conversations: { include: { messages: { take: 5, orderBy: { createdAt: 'desc' } } } },
      appointments: { take: 5, orderBy: { startTime: 'desc' } },
    },
  });
  if (!contact) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Contact not found' } });
  res.json(contact);
});

// Create contact
contactsRouter.post('/', async (req: AuthRequest, res: Response) => {
  const parsed = createContactSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: parsed.error.message } });
  }

  const contact = await prisma.contact.create({
    data: { ...parsed.data, organizationId: req.organizationId! },
  });

  // Trigger workflow
  const engine = req.app.get('workflowEngine');
  if (engine) {
    await engine.handleTrigger({
      type: 'contact.created',
      organizationId: req.organizationId!,
      contactId: contact.id,
      data: { ...contact, tags: contact.tags },
    });
  }

  res.status(201).json(contact);
});

// Update contact
contactsRouter.patch('/:id', async (req: AuthRequest, res: Response) => {
  const contact = await prisma.contact.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  if (!contact) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Contact not found' } });

  const updated = await prisma.contact.update({
    where: { id: req.params.id },
    data: req.body,
  });

  const engine = req.app.get('workflowEngine');
  if (engine) {
    await engine.handleTrigger({
      type: 'contact.updated',
      organizationId: req.organizationId!,
      contactId: updated.id,
      data: updated,
    });
  }

  res.json(updated);
});

// Delete contact
contactsRouter.delete('/:id', async (req: AuthRequest, res: Response) => {
  await prisma.contact.deleteMany({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  res.status(204).send();
});

// Add tag to contact
contactsRouter.post('/:id/tags', async (req: AuthRequest, res: Response) => {
  const { tag } = req.body;
  if (!tag) return res.status(400).json({ error: { code: 'VALIDATION', message: 'Tag is required' } });

  const contact = await prisma.contact.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  if (!contact) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Contact not found' } });

  const updated = await prisma.contact.update({
    where: { id: req.params.id },
    data: { tags: { push: tag } },
  });

  const engine = req.app.get('workflowEngine');
  if (engine) {
    await engine.handleTrigger({
      type: 'contact.tag_added',
      organizationId: req.organizationId!,
      contactId: updated.id,
      data: { ...updated, addedTag: tag },
    });
  }

  res.json(updated);
});
