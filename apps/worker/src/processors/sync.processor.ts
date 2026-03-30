import { Worker } from 'bullmq';
import type IORedis from 'ioredis';
import { prisma } from '@nonstop/database';
import { getAdapter } from '../../../api/src/integrations/base.adapter';

export function syncProcessor(redis: IORedis) {
  const worker = new Worker(
    'crm-sync',
    async (job) => {
      const { integrationId, organizationId, provider } = job.data;

      const integration = await prisma.integration.findUnique({
        where: { id: integrationId },
      });
      if (!integration || !integration.syncEnabled) return;

      console.log(`Starting CRM sync: ${provider} for org ${organizationId}`);

      const syncLog = await prisma.integrationSyncLog.create({
        data: {
          integrationId,
          direction: 'inbound',
          recordType: 'contacts',
          status: 'running',
        },
      });

      try {
        const adapter = getAdapter(provider, integration.credentials as Record<string, unknown>);
        if (!adapter) throw new Error(`No adapter for provider: ${provider}`);

        // Sync contacts
        const since = integration.lastSyncAt ?? undefined;
        const contacts = await adapter.syncContacts(since);

        let syncedCount = 0;
        for (const crmContact of contacts) {
          const existing = await prisma.contact.findFirst({
            where: { organizationId, crmExternalId: crmContact.externalId },
          });

          if (existing) {
            await prisma.contact.update({
              where: { id: existing.id },
              data: {
                firstName: crmContact.firstName,
                lastName: crmContact.lastName,
                email: crmContact.email ?? existing.email,
                phone: crmContact.phone ?? existing.phone,
              },
            });
          } else {
            await prisma.contact.create({
              data: {
                organizationId,
                firstName: crmContact.firstName,
                lastName: crmContact.lastName,
                email: crmContact.email,
                phone: crmContact.phone,
                source: `crm:${provider.toLowerCase()}`,
                crmExternalId: crmContact.externalId,
                tags: crmContact.tags ?? [],
              },
            });
          }
          syncedCount++;
        }

        // Update sync status
        await prisma.integration.update({
          where: { id: integrationId },
          data: { lastSyncAt: new Date(), lastSyncStatus: 'success' },
        });

        await prisma.integrationSyncLog.update({
          where: { id: syncLog.id },
          data: { status: 'completed', recordCount: syncedCount, completedAt: new Date() },
        });

        console.log(`CRM sync complete: ${syncedCount} contacts synced from ${provider}`);
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        console.error(`CRM sync failed: ${errorMsg}`);

        await prisma.integration.update({
          where: { id: integrationId },
          data: { lastSyncStatus: `error: ${errorMsg}` },
        });

        await prisma.integrationSyncLog.update({
          where: { id: syncLog.id },
          data: { status: 'failed', error: errorMsg, completedAt: new Date() },
        });

        throw error;
      }
    },
    { connection: redis, concurrency: 3 }
  );

  worker.on('failed', (job, err) => {
    console.error(`CRM sync job failed:`, err.message);
  });

  return worker;
}
