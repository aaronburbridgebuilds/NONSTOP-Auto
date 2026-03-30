import { prisma } from '@nonstop/database';
import type { WorkflowEngine } from '@nonstop/workflow-engine';
import type { ActionContext } from '@nonstop/workflow-engine';
import { TwilioService } from './twilio.service';
import { SendGridService } from './sendgrid.service';
import { AIService } from './ai.service';
import { interpolateTemplate } from '@nonstop/shared';

export function registerActionHandlers(engine: WorkflowEngine): void {
  // Send SMS
  engine.registerAction('send_sms', async (config, context) => {
    const contact = await prisma.contact.findUnique({ where: { id: context.contactId } });
    if (!contact?.phone) return { success: false, error: 'Contact has no phone number' };

    const body = interpolateTemplate(config.template as string, {
      firstName: contact.firstName,
      lastName: contact.lastName,
      ...context.variables,
    });

    const twilio = new TwilioService();
    const result = await twilio.sendSMS(contact.phone, body);

    // Log message
    const conversation = await prisma.conversation.upsert({
      where: { contactId_channel: { contactId: contact.id, channel: 'SMS' } },
      create: { organizationId: context.organizationId, contactId: contact.id, channel: 'SMS', lastMessageAt: new Date() },
      update: { lastMessageAt: new Date() },
    });

    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        direction: 'OUTBOUND',
        body,
        channel: 'SMS',
        status: result.success ? 'SENT' : 'FAILED',
        aiGenerated: true,
        sentAt: new Date(),
      },
    });

    return { success: result.success, error: result.error };
  });

  // Send Email
  engine.registerAction('send_email', async (config, context) => {
    const contact = await prisma.contact.findUnique({ where: { id: context.contactId } });
    if (!contact?.email) return { success: false, error: 'Contact has no email' };

    const variables = { firstName: contact.firstName, lastName: contact.lastName, ...context.variables };
    const subject = interpolateTemplate(config.subject as string, variables);
    const body = interpolateTemplate(config.template as string, variables);

    const sendgrid = new SendGridService();
    const result = await sendgrid.sendEmail(contact.email, subject, body);
    return { success: result.success, error: result.error };
  });

  // Update contact
  engine.registerAction('update_contact', async (config, context) => {
    await prisma.contact.update({
      where: { id: context.contactId },
      data: config.fields as any,
    });
    return { success: true };
  });

  // Move pipeline stage
  engine.registerAction('move_pipeline_stage', async (config, context) => {
    await prisma.contact.update({
      where: { id: context.contactId },
      data: { pipelineStageId: config.stageId as string },
    });
    return { success: true };
  });

  // Add tag
  engine.registerAction('add_tag', async (config, context) => {
    const contact = await prisma.contact.findUnique({ where: { id: context.contactId } });
    if (!contact) return { success: false, error: 'Contact not found' };

    const tag = config.tag as string;
    if (!contact.tags.includes(tag)) {
      await prisma.contact.update({
        where: { id: context.contactId },
        data: { tags: { push: tag } },
      });
    }
    return { success: true };
  });

  // Remove tag
  engine.registerAction('remove_tag', async (config, context) => {
    const contact = await prisma.contact.findUnique({ where: { id: context.contactId } });
    if (!contact) return { success: false, error: 'Contact not found' };

    await prisma.contact.update({
      where: { id: context.contactId },
      data: { tags: contact.tags.filter((t) => t !== (config.tag as string)) },
    });
    return { success: true };
  });

  // AI auto-respond
  engine.registerAction('ai_respond', async (config, context) => {
    const contact = await prisma.contact.findUnique({ where: { id: context.contactId } });
    if (!contact) return { success: false, error: 'Contact not found' };

    const ai = new AIService();
    const response = await ai.generateResponse(
      config.systemPrompt as string,
      context.variables.lastMessage ?? '',
      { contactName: `${contact.firstName} ${contact.lastName}` }
    );

    // Send via the appropriate channel
    const channel = (config.channel as string) ?? 'SMS';
    if (channel === 'SMS' && contact.phone) {
      const twilio = new TwilioService();
      await twilio.sendSMS(contact.phone, response.text);
    } else if (channel === 'EMAIL' && contact.email) {
      const sendgrid = new SendGridService();
      await sendgrid.sendEmail(contact.email, config.subject as string ?? 'Follow-up', response.text);
    }

    return { success: true, output: { aiResponse: response.text } };
  });

  // Create appointment
  engine.registerAction('create_appointment', async (config, context) => {
    const appointment = await prisma.appointment.create({
      data: {
        organizationId: context.organizationId,
        contactId: context.contactId,
        title: (config.title as string) ?? 'Appointment',
        startTime: new Date(config.startTime as string),
        endTime: new Date(config.endTime as string),
        assignedToId: config.assignedToId as string | undefined,
      },
    });
    return { success: true, output: { appointmentId: appointment.id } };
  });

  // Notify team
  engine.registerAction('notify_team', async (config, context) => {
    // Log notification event
    await prisma.event.create({
      data: {
        organizationId: context.organizationId,
        contactId: context.contactId,
        type: 'team.notification',
        metadata: { message: config.message, channel: config.channel },
      },
    });
    return { success: true };
  });

  // Webhook
  engine.registerAction('webhook', async (config, context) => {
    const url = config.url as string;
    const contact = await prisma.contact.findUnique({ where: { id: context.contactId } });

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contact,
        executionId: context.executionId,
        organizationId: context.organizationId,
        variables: context.variables,
        ...(config.payload as Record<string, unknown> ?? {}),
      }),
    });

    return { success: response.ok, output: { statusCode: String(response.status) } };
  });

  // Wait action (handled by BullMQ delay, this is a no-op)
  engine.registerAction('wait', async () => {
    return { success: true };
  });

  // Enroll in campaign
  engine.registerAction('enroll_campaign', async (config, context) => {
    try {
      await prisma.campaignEnrollment.create({
        data: {
          campaignId: config.campaignId as string,
          contactId: context.contactId,
        },
      });
      return { success: true };
    } catch {
      return { success: true }; // Skip if already enrolled
    }
  });
}
