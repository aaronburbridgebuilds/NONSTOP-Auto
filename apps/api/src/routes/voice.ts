import { Router, Response } from 'express';
import { prisma } from '@nonstop/database';
import type { AuthRequest } from '../middleware/auth';
import { VapiService } from '../services/vapi.service';

export const voiceRouter = Router();

// Get Voice AI configuration
voiceRouter.get('/config', async (req: AuthRequest, res: Response) => {
  const org = await prisma.organization.findUnique({
    where: { id: req.organizationId! },
  });
  const settings = (org?.settings as Record<string, unknown>) ?? {};
  res.json({
    enabled: settings.voiceAiEnabled ?? false,
    assistantId: settings.vapiAssistantId ?? null,
    phoneNumberId: settings.vapiPhoneNumberId ?? null,
    greeting: settings.voiceGreeting ?? 'Hi, thanks for calling! How can I help you today?',
    transferNumber: settings.voiceTransferNumber ?? null,
  });
});

// Update Voice AI configuration
voiceRouter.put('/config', async (req: AuthRequest, res: Response) => {
  const { enabled, assistantId, phoneNumberId, greeting, transferNumber } = req.body;

  const org = await prisma.organization.findUnique({
    where: { id: req.organizationId! },
  });
  const currentSettings = (org?.settings as Record<string, unknown>) ?? {};

  await prisma.organization.update({
    where: { id: req.organizationId! },
    data: {
      settings: {
        ...currentSettings,
        voiceAiEnabled: enabled,
        vapiAssistantId: assistantId,
        vapiPhoneNumberId: phoneNumberId,
        voiceGreeting: greeting,
        voiceTransferNumber: transferNumber,
      },
    },
  });

  res.json({ success: true });
});

// Get call history
voiceRouter.get('/calls', async (req: AuthRequest, res: Response) => {
  const calls = await prisma.event.findMany({
    where: {
      organizationId: req.organizationId!,
      type: { startsWith: 'call.' },
    },
    include: { contact: { select: { id: true, firstName: true, lastName: true, phone: true } } },
    orderBy: { timestamp: 'desc' },
    take: 50,
  });
  res.json(calls);
});

// Create Vapi assistant
voiceRouter.post('/assistant', async (req: AuthRequest, res: Response) => {
  const { name, greeting, instructions, transferNumber } = req.body;
  const vapi = new VapiService();

  const assistant = await vapi.createAssistant({
    name: name ?? 'NONSTOP AI Assistant',
    greeting: greeting ?? 'Hi, thanks for calling! How can I help you today?',
    instructions: instructions ?? 'You are a helpful assistant for a home services company. Help callers book appointments and answer questions about services.',
    transferNumber,
    organizationId: req.organizationId!,
  });

  res.json(assistant);
});
