import { Queue } from 'bullmq';
import type IORedis from 'ioredis';
import { prisma } from '@nonstop/database';

export function setupAppointmentReminders(redis: IORedis) {
  const reminderQueue = new Queue('appointment-reminders', { connection: redis });

  // Check every 15 minutes for upcoming appointments
  const interval = setInterval(async () => {
    try {
      const now = new Date();
      const in24Hours = new Date(now.getTime() + 24 * 3600000);
      const in2Hours = new Date(now.getTime() + 2 * 3600000);

      // 24-hour reminders
      const upcoming24h = await prisma.appointment.findMany({
        where: {
          status: 'SCHEDULED',
          startTime: { gte: now, lte: in24Hours },
        },
        include: { contact: true, organization: true },
      });

      for (const appt of upcoming24h) {
        const hoursUntil = (appt.startTime.getTime() - now.getTime()) / 3600000;
        // Only send if between 23-24 hours away (so we don't re-send)
        if (hoursUntil >= 23 && hoursUntil <= 24) {
          await reminderQueue.add(`reminder-24h-${appt.id}`, {
            appointmentId: appt.id,
            contactId: appt.contactId,
            organizationId: appt.organizationId,
            type: '24h',
          });
        }
      }

      // 2-hour reminders
      const upcoming2h = await prisma.appointment.findMany({
        where: {
          status: { in: ['SCHEDULED', 'CONFIRMED'] },
          startTime: { gte: now, lte: in2Hours },
        },
        include: { contact: true },
      });

      for (const appt of upcoming2h) {
        const hoursUntil = (appt.startTime.getTime() - now.getTime()) / 3600000;
        if (hoursUntil >= 1.5 && hoursUntil <= 2) {
          await reminderQueue.add(`reminder-2h-${appt.id}`, {
            appointmentId: appt.id,
            contactId: appt.contactId,
            organizationId: appt.organizationId,
            type: '2h',
          });
        }
      }
    } catch (error) {
      console.error('Appointment reminder check error:', error);
    }
  }, 15 * 60000); // Every 15 minutes

  // Cleanup on process exit
  process.on('SIGTERM', () => clearInterval(interval));

  return interval;
}
