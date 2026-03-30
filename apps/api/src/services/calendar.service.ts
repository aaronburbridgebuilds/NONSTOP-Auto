import { prisma } from '@nonstop/database';

interface TimeSlot {
  start: string;
  end: string;
}

export class CalendarService {
  async checkAvailability(
    organizationId: string,
    startTime: Date,
    endTime: Date,
    excludeAppointmentId?: string
  ): Promise<boolean> {
    const where: Record<string, unknown> = {
      organizationId,
      status: { notIn: ['CANCELLED'] },
      OR: [
        { startTime: { gte: startTime, lt: endTime } },
        { endTime: { gt: startTime, lte: endTime } },
        { startTime: { lte: startTime }, endTime: { gte: endTime } },
      ],
    };
    if (excludeAppointmentId) {
      where.id = { not: excludeAppointmentId };
    }

    const conflicts = await prisma.appointment.count({ where: where as any });
    return conflicts === 0;
  }

  async getAvailableSlots(
    organizationId: string,
    date: Date,
    durationMinutes: number
  ): Promise<TimeSlot[]> {
    const config = await prisma.calendarConfig.findUnique({
      where: { organizationId },
    });

    const availability = (config?.availability as Record<string, unknown>) ?? {};
    const dayOfWeek = date.toLocaleDateString('en-US', { weekday: 'lowercase' as any }).toLowerCase();
    const dayConfig = (availability as Record<string, { start: string; end: string }>)[dayOfWeek];

    if (!dayConfig) return []; // Closed on this day

    const startHour = parseInt(dayConfig.start?.split(':')[0] ?? '9');
    const endHour = parseInt(dayConfig.end?.split(':')[0] ?? '17');
    const bufferMinutes = config?.bufferMinutes ?? 15;

    // Get existing appointments for the day
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setHours(23, 59, 59, 999);

    const existingAppointments = await prisma.appointment.findMany({
      where: {
        organizationId,
        startTime: { gte: dayStart },
        endTime: { lte: dayEnd },
        status: { notIn: ['CANCELLED'] },
      },
      orderBy: { startTime: 'asc' },
    });

    // Generate available slots
    const slots: TimeSlot[] = [];
    const slotDuration = durationMinutes + bufferMinutes;
    const currentTime = new Date();

    for (let hour = startHour; hour < endHour; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const slotStart = new Date(date);
        slotStart.setHours(hour, minute, 0, 0);
        const slotEnd = new Date(slotStart.getTime() + durationMinutes * 60000);

        // Skip past slots
        if (slotStart < currentTime) continue;
        // Skip if slot extends beyond business hours
        if (slotEnd.getHours() >= endHour && slotEnd.getMinutes() > 0) continue;

        // Check for conflicts
        const hasConflict = existingAppointments.some((appt) => {
          const bufferedStart = new Date(appt.startTime.getTime() - bufferMinutes * 60000);
          const bufferedEnd = new Date(appt.endTime.getTime() + bufferMinutes * 60000);
          return slotStart < bufferedEnd && slotEnd > bufferedStart;
        });

        if (!hasConflict) {
          slots.push({
            start: slotStart.toISOString(),
            end: slotEnd.toISOString(),
          });
        }
      }
    }

    return slots;
  }
}
