import { Router, Response } from 'express';
import { prisma } from '@nonstop/database';
import { z } from 'zod';
import type { AuthRequest } from '../middleware/auth';
import { CalendarService } from '../services/calendar.service';

export const calendarRouter = Router();

// Get appointments for a date range
calendarRouter.get('/appointments', async (req: AuthRequest, res: Response) => {
  const start = req.query.start ? new Date(req.query.start as string) : new Date();
  const end = req.query.end ? new Date(req.query.end as string) : new Date(Date.now() + 30 * 86400000);

  const appointments = await prisma.appointment.findMany({
    where: {
      organizationId: req.organizationId!,
      startTime: { gte: start },
      endTime: { lte: end },
    },
    include: {
      contact: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
      assignedTo: { select: { id: true, name: true } },
    },
    orderBy: { startTime: 'asc' },
  });
  res.json(appointments);
});

// Create appointment
calendarRouter.post('/appointments', async (req: AuthRequest, res: Response) => {
  const schema = z.object({
    contactId: z.string(),
    title: z.string().min(1),
    description: z.string().optional(),
    startTime: z.string().datetime(),
    endTime: z.string().datetime(),
    assignedToId: z.string().optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: parsed.error.message } });
  }

  // Check availability
  const calendarService = new CalendarService();
  const isAvailable = await calendarService.checkAvailability(
    req.organizationId!,
    new Date(parsed.data.startTime),
    new Date(parsed.data.endTime)
  );

  if (!isAvailable) {
    return res.status(409).json({ error: { code: 'SLOT_UNAVAILABLE', message: 'Time slot is not available' } });
  }

  const appointment = await prisma.appointment.create({
    data: {
      ...parsed.data,
      startTime: new Date(parsed.data.startTime),
      endTime: new Date(parsed.data.endTime),
      organizationId: req.organizationId!,
    },
    include: { contact: true },
  });

  // Trigger workflow
  const engine = req.app.get('workflowEngine');
  if (engine) {
    await engine.handleTrigger({
      type: 'appointment.scheduled',
      organizationId: req.organizationId!,
      contactId: parsed.data.contactId,
      data: { appointmentId: appointment.id, ...appointment },
    });
  }

  res.status(201).json(appointment);
});

// Update appointment status
calendarRouter.patch('/appointments/:id', async (req: AuthRequest, res: Response) => {
  const appointment = await prisma.appointment.findFirst({
    where: { id: req.params.id, organizationId: req.organizationId! },
  });
  if (!appointment) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Appointment not found' } });

  const updated = await prisma.appointment.update({
    where: { id: req.params.id },
    data: req.body,
    include: { contact: true },
  });

  // Trigger workflows based on status changes
  const engine = req.app.get('workflowEngine');
  if (engine && req.body.status) {
    const triggerMap: Record<string, string> = {
      COMPLETED: 'appointment.completed',
      NO_SHOW: 'appointment.no_show',
      CANCELLED: 'appointment.cancelled',
    };
    const triggerType = triggerMap[req.body.status];
    if (triggerType) {
      await engine.handleTrigger({
        type: triggerType,
        organizationId: req.organizationId!,
        contactId: appointment.contactId,
        data: { appointmentId: updated.id, ...updated },
      });
    }
  }

  res.json(updated);
});

// Get available slots (public-facing)
calendarRouter.get('/available-slots', async (req: AuthRequest, res: Response) => {
  const date = req.query.date ? new Date(req.query.date as string) : new Date();
  const duration = parseInt(req.query.duration as string) || 60;

  const calendarService = new CalendarService();
  const slots = await calendarService.getAvailableSlots(req.organizationId!, date, duration);
  res.json(slots);
});

// Calendar config
calendarRouter.get('/config', async (req: AuthRequest, res: Response) => {
  const config = await prisma.calendarConfig.findUnique({
    where: { organizationId: req.organizationId! },
  });
  res.json(config ?? { timezone: 'America/New_York', bufferMinutes: 15, availability: {} });
});

calendarRouter.put('/config', async (req: AuthRequest, res: Response) => {
  const config = await prisma.calendarConfig.upsert({
    where: { organizationId: req.organizationId! },
    create: { organizationId: req.organizationId!, ...req.body },
    update: req.body,
  });
  res.json(config);
});
