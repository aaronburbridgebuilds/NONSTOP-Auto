import 'dotenv/config';
import IORedis from 'ioredis';
import { WorkflowEngine, WORKFLOW_QUEUE_NAME } from '@nonstop/workflow-engine';
import { workflowProcessor } from './processors/workflow.processor';
import { campaignProcessor } from './processors/campaign.processor';
import { syncProcessor } from './processors/sync.processor';
import { nurtureProcessor } from './processors/nurture.processor';
import { setupAppointmentReminders } from './schedules/appointments';
import { setupReportGeneration } from './schedules/reports';

const redis = new IORedis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

console.log('NONSTOP Worker starting...');

// Initialize processors
workflowProcessor(redis);
campaignProcessor(redis);
syncProcessor(redis);
nurtureProcessor(redis);

// Initialize scheduled jobs
setupAppointmentReminders(redis);
setupReportGeneration(redis);

console.log('NONSTOP Worker running. Listening for jobs...');

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Worker shutting down...');
  await redis.quit();
  process.exit(0);
});
