import { Worker } from 'bullmq';
import type IORedis from 'ioredis';
import { prisma } from '@nonstop/database';
import { WORKFLOW_QUEUE_NAME, WorkflowEngine } from '@nonstop/workflow-engine';
import type { ExecutionState } from '@nonstop/workflow-engine';
import type { WorkflowStep } from '@nonstop/shared';

export function workflowProcessor(redis: IORedis) {
  const engine = new WorkflowEngine(redis);

  const worker = new Worker(
    WORKFLOW_QUEUE_NAME,
    async (job) => {
      const { state, step, steps } = job.data as {
        state: ExecutionState;
        step: WorkflowStep;
        steps: WorkflowStep[];
      };

      console.log(`Processing workflow step: ${step.action} for execution ${state.executionId}`);

      // Create execution record if first step
      if (state.currentStep === 0) {
        await prisma.workflowExecution.create({
          data: {
            id: state.executionId,
            workflowId: state.workflowId,
            contactId: state.contactId,
            status: 'RUNNING',
          },
        });
      }

      try {
        await engine.processStep(state, step, steps);

        // Log success
        await prisma.workflowExecutionLog.create({
          data: {
            executionId: state.executionId,
            stepIndex: state.currentStep,
            action: step.action,
            status: 'success',
            input: step.config as any,
          },
        });

        // Mark complete if last step
        if (state.currentStep >= steps.length - 1) {
          await prisma.workflowExecution.update({
            where: { id: state.executionId },
            data: { status: 'COMPLETED', completedAt: new Date() },
          });
        }
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        console.error(`Workflow step failed: ${errorMsg}`);

        await prisma.workflowExecutionLog.create({
          data: {
            executionId: state.executionId,
            stepIndex: state.currentStep,
            action: step.action,
            status: 'failed',
            error: errorMsg,
            input: step.config as any,
          },
        });

        // Mark execution as failed if max retries exceeded
        if ((job.attemptsMade ?? 0) >= (job.opts?.attempts ?? 3) - 1) {
          await prisma.workflowExecution.update({
            where: { id: state.executionId },
            data: { status: 'FAILED' },
          });
        }

        throw error; // Let BullMQ handle retry
      }
    },
    { connection: redis, concurrency: 10 }
  );

  worker.on('failed', (job, err) => {
    console.error(`Workflow job ${job?.id} failed:`, err.message);
  });

  return worker;
}
