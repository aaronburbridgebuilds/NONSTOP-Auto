import { Router, Request, Response } from 'express';
import { prisma } from '@nonstop/database';

export const crmWebhookRouter = Router();

// Generic webhook handler for CRM push notifications
crmWebhookRouter.post('/:provider/:orgId', async (req: Request, res: Response) => {
  const { provider, orgId } = req.params;
  const payload = req.body;

  // Verify the integration exists
  const integration = await prisma.integration.findFirst({
    where: {
      organizationId: orgId,
      provider: provider.toUpperCase() as any,
    },
  });

  if (!integration) {
    return res.status(404).json({ error: 'Integration not found' });
  }

  // Log the sync event
  await prisma.integrationSyncLog.create({
    data: {
      integrationId: integration.id,
      direction: 'inbound',
      recordType: payload.type ?? 'unknown',
      status: 'received',
    },
  });

  // Process based on event type
  const eventType = payload.type ?? payload.event;

  if (eventType === 'contact.created' || eventType === 'customer.created') {
    const data = payload.data ?? payload;
    await prisma.contact.upsert({
      where: {
        id: data.externalId ?? 'none',
      },
      create: {
        organizationId: orgId,
        firstName: data.firstName ?? data.first_name ?? '',
        lastName: data.lastName ?? data.last_name ?? '',
        email: data.email,
        phone: data.phone,
        source: `crm:${provider}`,
        crmExternalId: data.id ?? data.externalId,
      },
      update: {
        firstName: data.firstName ?? data.first_name,
        lastName: data.lastName ?? data.last_name,
        email: data.email,
        phone: data.phone,
      },
    });
  }

  if (eventType === 'appointment.created' || eventType === 'job.created') {
    const data = payload.data ?? payload;
    const contact = await prisma.contact.findFirst({
      where: { organizationId: orgId, crmExternalId: data.customerId ?? data.contactId },
    });

    if (contact) {
      await prisma.appointment.create({
        data: {
          organizationId: orgId,
          contactId: contact.id,
          title: data.title ?? data.description ?? 'CRM Appointment',
          startTime: new Date(data.startTime ?? data.scheduledDate),
          endTime: new Date(data.endTime ?? new Date(data.scheduledDate).getTime() + 3600000),
          crmExternalId: data.id,
        },
      });
    }
  }

  res.json({ received: true });
});
