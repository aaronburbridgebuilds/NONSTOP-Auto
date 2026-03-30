import { Queue } from 'bullmq';
import type IORedis from 'ioredis';
import { prisma } from '@nonstop/database';

export function setupReportGeneration(redis: IORedis) {
  const reportQueue = new Queue('report-generation', { connection: redis });

  // Daily report generation at midnight check (runs every hour)
  const interval = setInterval(async () => {
    const now = new Date();
    // Only run between midnight and 1am
    if (now.getHours() !== 0) return;

    try {
      const organizations = await prisma.organization.findMany({
        select: { id: true, name: true },
      });

      for (const org of organizations) {
        await reportQueue.add(`daily-report-${org.id}-${now.toISOString().slice(0, 10)}`, {
          organizationId: org.id,
          type: 'daily',
          date: now.toISOString().slice(0, 10),
        });
      }

      // Weekly reports on Monday
      if (now.getDay() === 1) {
        for (const org of organizations) {
          await reportQueue.add(`weekly-report-${org.id}`, {
            organizationId: org.id,
            type: 'weekly',
            date: now.toISOString().slice(0, 10),
          });
        }
      }
    } catch (error) {
      console.error('Report generation scheduling error:', error);
    }
  }, 3600000); // Every hour

  process.on('SIGTERM', () => clearInterval(interval));

  return interval;
}
