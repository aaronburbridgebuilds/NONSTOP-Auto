import { Router, Response } from 'express';
import { prisma } from '@nonstop/database';
import { z } from 'zod';
import type { AuthRequest } from '../middleware/auth';
import { generateSlug } from '@nonstop/shared';

export const funnelsRouter = Router();

// List funnels
funnelsRouter.get('/', async (req: AuthRequest, res: Response) => {
  const funnels = await prisma.funnel.findMany({
    where: { organizationId: req.organizationId! },
    include: {
      pages: { select: { id: true, name: true, slug: true, order: true } },
      _count: { select: { pages: true } },
    },
    orderBy: { updatedAt: 'desc' },
  });
  res.json(funnels);
});

// Get funnel with pages
funnelsRouter.get('/:id', async (req: AuthRequest, res: Response) => {
  const funnel = await prisma.funnel.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
    include: {
      pages: {
        orderBy: { order: 'asc' },
        include: { _count: { select: { submissions: true } } },
      },
    },
  });
  if (!funnel) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Funnel not found' } });
  res.json(funnel);
});

// Create funnel
funnelsRouter.post('/', async (req: AuthRequest, res: Response) => {
  const schema = z.object({
    name: z.string().min(1),
    slug: z.string().optional(),
    pages: z.array(z.object({
      name: z.string().min(1),
      slug: z.string().optional(),
      content: z.record(z.unknown()).optional(),
    })).optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: parsed.error.message } });
  }

  const slug = parsed.data.slug ?? generateSlug(parsed.data.name);
  const funnel = await prisma.funnel.create({
    data: {
      name: parsed.data.name,
      slug,
      organizationId: req.organizationId!,
      pages: parsed.data.pages ? {
        createMany: {
          data: parsed.data.pages.map((p, i) => ({
            name: p.name,
            slug: p.slug ?? generateSlug(p.name),
            content: p.content ?? {},
            order: i,
          })),
        },
      } : undefined,
    },
    include: { pages: true },
  });

  res.status(201).json(funnel);
});

// Update funnel page content
funnelsRouter.put('/pages/:pageId', async (req: AuthRequest, res: Response) => {
  const page = await prisma.funnelPage.findFirst({
    where: { id: req.params.pageId },
    include: { funnel: true },
  });
  if (!page || page.funnel.organizationId !== req.organizationId!) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Page not found' } });
  }

  const updated = await prisma.funnelPage.update({
    where: { id: req.params.pageId },
    data: { content: req.body.content, name: req.body.name },
  });
  res.json(updated);
});

// Submit funnel form (public endpoint handled separately)
funnelsRouter.post('/submit/:funnelSlug/:pageSlug', async (req: AuthRequest, res: Response) => {
  const funnel = await prisma.funnel.findFirst({
    where: { slug: req.params.funnelSlug, organizationId: req.organizationId!, isPublished: true },
    include: { pages: { where: { slug: req.params.pageSlug } } },
  });

  if (!funnel || funnel.pages.length === 0) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Funnel page not found' } });
  }

  const page = funnel.pages[0];
  const formData = req.body;

  // Create or find contact from submission
  let contact = null;
  if (formData.email || formData.phone) {
    contact = await prisma.contact.findFirst({
      where: {
        organizationId: req.organizationId!,
        OR: [
          formData.email ? { email: formData.email } : {},
          formData.phone ? { phone: formData.phone } : {},
        ].filter((o) => Object.keys(o).length > 0),
      },
    });

    if (!contact) {
      contact = await prisma.contact.create({
        data: {
          organizationId: req.organizationId!,
          firstName: formData.firstName ?? formData.name?.split(' ')[0] ?? 'Unknown',
          lastName: formData.lastName ?? formData.name?.split(' ').slice(1).join(' ') ?? '',
          email: formData.email,
          phone: formData.phone,
          source: `funnel:${funnel.slug}`,
          tags: ['funnel-lead'],
        },
      });
    }
  }

  const submission = await prisma.funnelSubmission.create({
    data: {
      funnelPageId: page.id,
      contactId: contact?.id,
      data: formData,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    },
  });

  // Trigger workflow
  const engine = req.app.get('workflowEngine');
  if (engine && contact) {
    await engine.handleTrigger({
      type: 'funnel.submitted',
      organizationId: req.organizationId!,
      contactId: contact.id,
      data: { funnelId: funnel.id, pageId: page.id, formData },
    });
  }

  res.status(201).json({ success: true, submissionId: submission.id });
});

// Publish/unpublish funnel
funnelsRouter.patch('/:id/publish', async (req: AuthRequest, res: Response) => {
  const funnel = await prisma.funnel.updateMany({
    where: { id: req.params.id, organizationId: req.organizationId! },
    data: { isPublished: req.body.published ?? true },
  });
  res.json({ success: true });
});

// Delete funnel
funnelsRouter.delete('/:id', async (req: AuthRequest, res: Response) => {
  await prisma.funnel.deleteMany({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  res.status(204).send();
});
