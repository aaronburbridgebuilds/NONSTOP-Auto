import { Worker, Queue } from 'bullmq';
import type IORedis from 'ioredis';
import { prisma } from '@nonstop/database';
import { delayToMs } from '@nonstop/shared';

const CAMPAIGN_QUEUE = 'campaign-steps';

export function campaignProcessor(redis: IORedis) {
  const campaignQueue = new Queue(CAMPAIGN_QUEUE, { connection: redis });

  // Enrollment processor — when a contact is enrolled, queue their first step
  const enrollmentWorker = new Worker(
    'campaign-enrollment',
    async (job) => {
      const { campaignId, contactId } = job.data;

      const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
      if (!campaign || campaign.status !== 'ACTIVE') return;

      const steps = campaign.steps as Array<{
        id: string;
        action: string;
        config: Record<string, unknown>;
        delay: { value: number; unit: 'minutes' | 'hours' | 'days' };
      }>;

      if (steps.length > 0) {
        const firstStep = steps[0];
        const delayMs = delayToMs(firstStep.delay.value, firstStep.delay.unit);

        await campaignQueue.add(
          `campaign-${campaignId}-${contactId}-step-0`,
          { campaignId, contactId, stepIndex: 0 },
          { delay: delayMs, attempts: 3, backoff: { type: 'exponential', delay: 5000 } }
        );
      }
    },
    { connection: redis, concurrency: 20 }
  );

  // Step processor — executes each campaign step
  const stepWorker = new Worker(
    CAMPAIGN_QUEUE,
    async (job) => {
      const { campaignId, contactId, stepIndex } = job.data;

      const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
      if (!campaign || campaign.status !== 'ACTIVE') return;

      const enrollment = await prisma.campaignEnrollment.findUnique({
        where: { campaignId_contactId: { campaignId, contactId } },
      });
      if (!enrollment || enrollment.status !== 'ACTIVE') return;

      const steps = campaign.steps as Array<{
        id: string;
        action: string;
        config: Record<string, unknown>;
        delay: { value: number; unit: 'minutes' | 'hours' | 'days' };
      }>;

      const step = steps[stepIndex];
      if (!step) return;

      console.log(`Campaign ${campaignId}: executing step ${stepIndex} (${step.action}) for contact ${contactId}`);

      // Update enrollment progress
      await prisma.campaignEnrollment.update({
        where: { campaignId_contactId: { campaignId, contactId } },
        data: { currentStep: stepIndex },
      });

      // Queue next step if available
      const nextIndex = stepIndex + 1;
      if (nextIndex < steps.length) {
        const nextStep = steps[nextIndex];
        const delayMs = delayToMs(nextStep.delay.value, nextStep.delay.unit);

        await campaignQueue.add(
          `campaign-${campaignId}-${contactId}-step-${nextIndex}`,
          { campaignId, contactId, stepIndex: nextIndex },
          { delay: delayMs }
        );
      } else {
        // Campaign complete for this contact
        await prisma.campaignEnrollment.update({
          where: { campaignId_contactId: { campaignId, contactId } },
          data: { status: 'COMPLETED', completedAt: new Date() },
        });
      }
    },
    { connection: redis, concurrency: 10 }
  );

  enrollmentWorker.on('failed', (job, err) => {
    console.error(`Campaign enrollment job failed:`, err.message);
  });

  stepWorker.on('failed', (job, err) => {
    console.error(`Campaign step job failed:`, err.message);
  });

  return { enrollmentWorker, stepWorker };
}
