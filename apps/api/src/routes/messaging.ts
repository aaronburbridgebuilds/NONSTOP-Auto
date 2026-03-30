import { Router, Response } from 'express';
import { prisma } from '@nonstop/database';
import { z } from 'zod';
import type { AuthRequest } from '../middleware/auth';
import { TwilioService } from '../services/twilio.service';
import { SendGridService } from '../services/sendgrid.service';
import { interpolateTemplate } from '@nonstop/shared';

export const messagingRouter = Router();

// List conversations
messagingRouter.get('/conversations', async (req: AuthRequest, res: Response) => {
  const conversations = await prisma.conversation.findMany({
    where: { organizationId: req.organizationId! },
    include: {
      contact: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
      messages: { take: 1, orderBy: { createdAt: 'desc' } },
    },
    orderBy: { lastMessageAt: 'desc' },
    take: 50,
  });
  res.json(conversations);
});

// Get conversation messages
messagingRouter.get('/conversations/:id/messages', async (req: AuthRequest, res: Response) => {
  const conversation = await prisma.conversation.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  if (!conversation) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Conversation not found' } });

  const page = parseInt(req.query.page as string) || 1;
  const messages = await prisma.message.findMany({
    where: { conversationId: req.params.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
    skip: (page - 1) * 50,
  });
  res.json(messages);
});

// Send SMS
messagingRouter.post('/send-sms', async (req: AuthRequest, res: Response) => {
  const schema = z.object({
    contactId: z.string(),
    body: z.string().min(1).max(1600),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: parsed.error.message } });
  }

  const contact = await prisma.contact.findFirst({
    where: { id: parsed.data.contactId, organizationId: req.organizationId! },
  });
  if (!contact?.phone) {
    return res.status(400).json({ error: { code: 'NO_PHONE', message: 'Contact has no phone number' } });
  }

  const twilio = new TwilioService();
  const result = await twilio.sendSMS(contact.phone, parsed.data.body);

  // Create or find conversation
  const conversation = await prisma.conversation.upsert({
    where: { contactId_channel: { contactId: contact.id, channel: 'SMS' } },
    create: {
      organizationId: req.organizationId!,
      contactId: contact.id,
      channel: 'SMS',
      lastMessageAt: new Date(),
    },
    update: { lastMessageAt: new Date() },
  });

  const message = await prisma.message.create({
    data: {
      conversationId: conversation.id,
      direction: 'OUTBOUND',
      body: parsed.data.body,
      channel: 'SMS',
      status: result.success ? 'SENT' : 'FAILED',
      externalId: result.sid,
      sentAt: new Date(),
    },
  });

  res.json(message);
});

// Send Email
messagingRouter.post('/send-email', async (req: AuthRequest, res: Response) => {
  const schema = z.object({
    contactId: z.string(),
    subject: z.string().min(1),
    body: z.string().min(1),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: parsed.error.message } });
  }

  const contact = await prisma.contact.findFirst({
    where: { id: parsed.data.contactId, organizationId: req.organizationId! },
  });
  if (!contact?.email) {
    return res.status(400).json({ error: { code: 'NO_EMAIL', message: 'Contact has no email address' } });
  }

  const sendgrid = new SendGridService();
  const result = await sendgrid.sendEmail(contact.email, parsed.data.subject, parsed.data.body);

  const conversation = await prisma.conversation.upsert({
    where: { contactId_channel: { contactId: contact.id, channel: 'EMAIL' } },
    create: {
      organizationId: req.organizationId!,
      contactId: contact.id,
      channel: 'EMAIL',
      lastMessageAt: new Date(),
    },
    update: { lastMessageAt: new Date() },
  });

  const message = await prisma.message.create({
    data: {
      conversationId: conversation.id,
      direction: 'OUTBOUND',
      body: parsed.data.body,
      channel: 'EMAIL',
      status: result.success ? 'SENT' : 'FAILED',
      metadata: { subject: parsed.data.subject },
      sentAt: new Date(),
    },
  });

  res.json(message);
});

// CRUD message templates
messagingRouter.get('/templates', async (req: AuthRequest, res: Response) => {
  const templates = await prisma.messageTemplate.findMany({
    where: { organizationId: req.organizationId! },
    orderBy: { name: 'asc' },
  });
  res.json(templates);
});

messagingRouter.post('/templates', async (req: AuthRequest, res: Response) => {
  const schema = z.object({
    name: z.string().min(1),
    channel: z.enum(['SMS', 'EMAIL']),
    subject: z.string().optional(),
    body: z.string().min(1),
    variables: z.array(z.string()).optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: parsed.error.message } });
  }

  const template = await prisma.messageTemplate.create({
    data: { ...parsed.data, organizationId: req.organizationId! },
  });
  res.status(201).json(template);
});
