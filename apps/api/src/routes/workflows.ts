import { Router, Response } from 'express';
import { prisma } from '@nonstop/database';
import { z } from 'zod';
import type { AuthRequest } from '../middleware/auth';
import type { WorkflowEngine } from '@nonstop/workflow-engine';

export const workflowsRouter = Router();

// List workflows
workflowsRouter.get('/', async (req: AuthRequest, res: Response) => {
  const workflows = await prisma.workflow.findMany({
    where: { organizationId: req.organizationId! },
    include: { _count: { select: { executions: true } } },
    orderBy: { updatedAt: 'desc' },
  });
  res.json(workflows);
});

// Get workflow with recent executions
workflowsRouter.get('/:id', async (req: AuthRequest, res: Response) => {
  const workflow = await prisma.workflow.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
    include: {
      executions: {
        take: 20,
        orderBy: { startedAt: 'desc' },
        include: {
          contact: { select: { id: true, firstName: true, lastName: true } },
          logs: { orderBy: { executedAt: 'asc' } },
        },
      },
    },
  });
  if (!workflow) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Workflow not found' } });
  res.json(workflow);
});

// Create workflow
workflowsRouter.post('/', async (req: AuthRequest, res: Response) => {
  const schema = z.object({
    name: z.string().min(1),
    description: z.string().optional(),
    trigger: z.object({
      type: z.string(),
      config: z.record(z.unknown()).optional(),
    }),
    steps: z.array(z.object({
      id: z.string(),
      action: z.string(),
      config: z.record(z.unknown()),
      delay: z.object({
        value: z.number(),
        unit: z.enum(['minutes', 'hours', 'days']),
      }).optional(),
    })),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: parsed.error.message } });
  }

  const workflow = await prisma.workflow.create({
    data: {
      ...parsed.data,
      trigger: parsed.data.trigger as any,
      steps: parsed.data.steps as any,
      organizationId: req.organizationId!,
    },
  });

  res.status(201).json(workflow);
});

// Update workflow
workflowsRouter.patch('/:id', async (req: AuthRequest, res: Response) => {
  const existing = await prisma.workflow.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  if (!existing) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Workflow not found' } });

  const workflow = await prisma.workflow.update({
    where: { id: req.params.id },
    data: req.body,
  });

  // Re-register workflows if activation status changed
  if (req.body.isActive !== undefined) {
    const engine = req.app.get('workflowEngine') as WorkflowEngine;
    const allWorkflows = await prisma.workflow.findMany({
      where: { organizationId: req.organizationId! },
    });
    engine.registerWorkflows(
      req.organizationId!,
      allWorkflows.map((w) => ({
        id: w.id,
        organizationId: w.organizationId,
        trigger: w.trigger as any,
        steps: (w.steps as any) ?? [],
        isActive: w.isActive,
      }))
    );
  }

  res.json(workflow);
});

// Manually trigger workflow for a contact
workflowsRouter.post('/:id/trigger', async (req: AuthRequest, res: Response) => {
  const { contactId } = req.body;
  if (!contactId) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: 'contactId required' } });
  }

  const workflow = await prisma.workflow.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  if (!workflow) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Workflow not found' } });

  const engine = req.app.get('workflowEngine') as WorkflowEngine;
  const executionIds = await engine.handleTrigger({
    type: 'manual',
    organizationId: req.organizationId!,
    contactId,
    data: {},
  });

  res.json({ executionIds });
});

// Delete workflow
workflowsRouter.delete('/:id', async (req: AuthRequest, res: Response) => {
  await prisma.workflow.deleteMany({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  res.status(204).send();
});
