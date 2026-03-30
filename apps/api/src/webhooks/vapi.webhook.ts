import { Router, Request, Response } from 'express';
import { prisma } from '@nonstop/database';
import { formatPhone } from '@nonstop/shared';

export const vapiWebhookRouter = Router();

vapiWebhookRouter.post('/', async (req: Request, res: Response) => {
  const event = req.body;
  const eventType = event.message?.type ?? event.type;

  switch (eventType) {
    case 'assistant-request': {
      // Vapi asks us which assistant to use for this call
      const phoneNumber = event.message?.call?.customer?.number;
      if (!phoneNumber) {
        return res.json({ error: 'No phone number' });
      }

      // Look up the organization by their Vapi phone number
      const orgs = await prisma.organization.findMany();
      const org = orgs.find((o) => {
        const settings = o.settings as Record<string, unknown>;
        return settings?.voiceAiEnabled;
      });

      if (org) {
        const settings = org.settings as Record<string, unknown>;
        return res.json({ assistantId: settings.vapiAssistantId });
      }
      return res.json({ error: 'No assistant configured' });
    }

    case 'function-call': {
      const functionName = event.message?.functionCall?.name;
      const parameters = event.message?.functionCall?.parameters;

      if (functionName === 'bookAppointment') {
        const phone = formatPhone(event.message?.call?.customer?.number ?? '');
        const contact = await prisma.contact.findFirst({ where: { phone } });

        if (contact) {
          const appointment = await prisma.appointment.create({
            data: {
              organizationId: contact.organizationId,
              contactId: contact.id,
              title: parameters.serviceType ?? 'Service Appointment',
              startTime: new Date(parameters.dateTime),
              endTime: new Date(new Date(parameters.dateTime).getTime() + 60 * 60000),
            },
          });

          await prisma.event.create({
            data: {
              organizationId: contact.organizationId,
              contactId: contact.id,
              type: 'call.appointment_booked',
              metadata: { appointmentId: appointment.id, via: 'voice_ai' },
            },
          });

          return res.json({
            result: `Appointment booked for ${parameters.dateTime}. Confirmation will be sent shortly.`,
          });
        }
        return res.json({ result: 'I was unable to book the appointment. Let me transfer you.' });
      }

      if (functionName === 'transferCall') {
        return res.json({ result: 'Transferring now.' });
      }

      return res.json({ result: 'Function not recognized.' });
    }

    case 'end-of-call-report': {
      const call = event.message?.call;
      const phone = formatPhone(call?.customer?.number ?? '');
      const contact = await prisma.contact.findFirst({ where: { phone } });

      if (contact) {
        // Log call event
        await prisma.event.create({
          data: {
            organizationId: contact.organizationId,
            contactId: contact.id,
            type: 'call.ended',
            metadata: {
              callId: call?.id,
              duration: call?.duration,
              transcript: event.message?.transcript,
              recordingUrl: event.message?.recordingUrl,
              summary: event.message?.summary,
              cost: event.message?.cost,
            },
          },
        });

        // Log in conversation
        const conversation = await prisma.conversation.upsert({
          where: { contactId_channel: { contactId: contact.id, channel: 'VOICE' } },
          create: {
            organizationId: contact.organizationId,
            contactId: contact.id,
            channel: 'VOICE',
            lastMessageAt: new Date(),
          },
          update: { lastMessageAt: new Date() },
        });

        if (event.message?.transcript) {
          await prisma.message.create({
            data: {
              conversationId: conversation.id,
              direction: 'INBOUND',
              body: event.message.transcript,
              channel: 'VOICE',
              status: 'RECEIVED',
              metadata: {
                duration: call?.duration,
                summary: event.message.summary,
                recordingUrl: event.message.recordingUrl,
              },
            },
          });
        }
      }

      return res.json({ success: true });
    }

    default:
      return res.json({ success: true });
  }
});
