import { Router, Request, Response } from 'express';
import { prisma } from '@nonstop/database';
import { formatPhone } from '@nonstop/shared';

export const twilioWebhookRouter = Router();

// Handle inbound SMS
twilioWebhookRouter.post('/sms', async (req: Request, res: Response) => {
  const { From, Body, MessageSid } = req.body;
  const phone = formatPhone(From);

  // Find contact by phone number
  const contact = await prisma.contact.findFirst({
    where: { phone },
    include: { organization: true },
  });

  if (!contact) {
    // Respond with TwiML
    res.type('text/xml').send('<Response></Response>');
    return;
  }

  // Upsert conversation and log message
  const conversation = await prisma.conversation.upsert({
    where: { contactId_channel: { contactId: contact.id, channel: 'SMS' } },
    create: {
      organizationId: contact.organizationId,
      contactId: contact.id,
      channel: 'SMS',
      lastMessageAt: new Date(),
    },
    update: { lastMessageAt: new Date() },
  });

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      direction: 'INBOUND',
      body: Body,
      channel: 'SMS',
      status: 'RECEIVED',
      externalId: MessageSid,
    },
  });

  // Track event
  await prisma.event.create({
    data: {
      organizationId: contact.organizationId,
      contactId: contact.id,
      type: 'message.received',
      metadata: { channel: 'SMS', body: Body },
    },
  });

  res.type('text/xml').send('<Response></Response>');
});

// Handle SMS status updates
twilioWebhookRouter.post('/status', async (req: Request, res: Response) => {
  const { MessageSid, MessageStatus } = req.body;

  const statusMap: Record<string, string> = {
    sent: 'SENT',
    delivered: 'DELIVERED',
    failed: 'FAILED',
    undelivered: 'FAILED',
  };

  const status = statusMap[MessageStatus];
  if (status && MessageSid) {
    await prisma.message.updateMany({
      where: { externalId: MessageSid },
      data: {
        status: status as any,
        deliveredAt: status === 'DELIVERED' ? new Date() : undefined,
      },
    });
  }

  res.sendStatus(200);
});
