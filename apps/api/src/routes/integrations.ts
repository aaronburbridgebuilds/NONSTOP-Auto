import { Router, Response } from 'express';
import { prisma } from '@nonstop/database';
import { z } from 'zod';
import type { AuthRequest } from '../middleware/auth';
import { getAdapter } from '../integrations/base.adapter';

export const integrationsRouter = Router();

// List integrations
integrationsRouter.get('/', async (req: AuthRequest, res: Response) => {
  const integrations = await prisma.integration.findMany({
    where: { organizationId: req.organizationId! },
    select: {
      id: true,
      provider: true,
      syncEnabled: true,
      lastSyncAt: true,
      lastSyncStatus: true,
      config: true,
      createdAt: true,
    },
  });
  res.json(integrations);
});

// Connect integration
integrationsRouter.post('/connect', async (req: AuthRequest, res: Response) => {
  const schema = z.object({
    provider: z.enum([
      'SERVICETITAN', 'HOUSECALLPRO', 'JOBBER', 'JOBNIMBUS', 'ACCULYNX',
      'LEAP', 'SALESRABBIT', 'SERVICE_BRIDGE', 'SERVICE_FUSION',
      'IMPROVEIT360', 'JOBTREAD', 'SERA',
    ]),
    credentials: z.record(z.unknown()),
    config: z.record(z.unknown()).optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: parsed.error.message } });
  }

  // Test connection before saving
  const adapter = getAdapter(parsed.data.provider, parsed.data.credentials);
  if (adapter) {
    const connected = await adapter.testConnection();
    if (!connected) {
      return res.status(400).json({ error: { code: 'CONNECTION_FAILED', message: 'Failed to connect to CRM' } });
    }
  }

  const integration = await prisma.integration.upsert({
    where: {
      organizationId_provider: {
        organizationId: req.organizationId!,
        provider: parsed.data.provider as any,
      },
    },
    create: {
      organizationId: req.organizationId!,
      provider: parsed.data.provider as any,
      credentials: parsed.data.credentials as any,
      config: (parsed.data.config as any) ?? {},
    },
    update: {
      credentials: parsed.data.credentials as any,
      config: (parsed.data.config as any) ?? {},
    },
  });

  res.json({ id: integration.id, provider: integration.provider, syncEnabled: integration.syncEnabled });
});

// Trigger manual sync
integrationsRouter.post('/:id/sync', async (req: AuthRequest, res: Response) => {
  const integration = await prisma.integration.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  if (!integration) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Integration not found' } });
  }

  // Queue sync job
  const redis = req.app.get('redis');
  const { Queue } = await import('bullmq');
  const syncQueue = new Queue('crm-sync', { connection: redis });
  await syncQueue.add('sync', {
    integrationId: integration.id,
    organizationId: req.organizationId!,
    provider: integration.provider,
  });

  res.json({ success: true, message: 'Sync queued' });
});

// Toggle sync
integrationsRouter.patch('/:id', async (req: AuthRequest, res: Response) => {
  await prisma.integration.updateMany({
    where: { id: req.params.id, organizationId: req.organizationId! },
    data: { syncEnabled: req.body.syncEnabled },
  });
  res.json({ success: true });
});

// Disconnect integration
integrationsRouter.delete('/:id', async (req: AuthRequest, res: Response) => {
  await prisma.integration.deleteMany({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  res.status(204).send();
});

// Get sync logs
integrationsRouter.get('/:id/logs', async (req: AuthRequest, res: Response) => {
  const integration = await prisma.integration.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  if (!integration) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Integration not found' } });

  const logs = await prisma.integrationSyncLog.findMany({
    where: { integrationId: req.params.id },
    orderBy: { startedAt: 'desc' },
    take: 20,
  });
  res.json(logs);
});
