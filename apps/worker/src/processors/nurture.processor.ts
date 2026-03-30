import { Worker, Queue } from 'bullmq';
import type IORedis from 'ioredis';
import { prisma } from '@nonstop/database';

const NURTURE_QUEUE = 'nurture-sequence';

export function nurtureProcessor(redis: IORedis) {
  const nurtureQueue = new Queue(NURTURE_QUEUE, { connection: redis });

  const worker = new Worker(
    NURTURE_QUEUE,
    async (job) => {
      const { contactId, organizationId, sequenceId, stepIndex, templateSteps } = job.data;

      const contact = await prisma.contact.findUnique({ where: { id: contactId } });
      if (!contact) return;

      const step = templateSteps[stepIndex];
      if (!step) return;

      console.log(`Nurture sequence: step ${stepIndex + 1}/${templateSteps.length} for ${contact.firstName} ${contact.lastName}`);

      // Log the touchpoint event
      await prisma.event.create({
        data: {
          organizationId,
          contactId,
          type: 'nurture.touchpoint',
          metadata: {
            sequenceId,
            stepIndex,
            stepType: step.type,
            stepName: step.name,
          },
        },
      });

      // Queue next step
      const nextIndex = stepIndex + 1;
      if (nextIndex < templateSteps.length) {
        const nextStep = templateSteps[nextIndex];
        const delayMs = (nextStep.delayHours ?? 24) * 3600000;

        await nurtureQueue.add(
          `nurture-${sequenceId}-${contactId}-step-${nextIndex}`,
          { contactId, organizationId, sequenceId, stepIndex: nextIndex, templateSteps },
          { delay: delayMs }
        );
      }
    },
    { connection: redis, concurrency: 10 }
  );

  worker.on('failed', (job, err) => {
    console.error(`Nurture job failed:`, err.message);
  });

  return worker;
}
