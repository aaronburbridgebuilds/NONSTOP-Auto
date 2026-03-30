import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import IORedis from 'ioredis';
import { prisma } from '@nonstop/database';
import { WorkflowEngine } from '@nonstop/workflow-engine';
import { authRouter } from './routes/auth';
import { contactsRouter } from './routes/contacts';
import { pipelinesRouter } from './routes/pipelines';
import { workflowsRouter } from './routes/workflows';
import { messagingRouter } from './routes/messaging';
import { voiceRouter } from './routes/voice';
import { calendarRouter } from './routes/calendar';
import { funnelsRouter } from './routes/funnels';
import { integrationsRouter } from './routes/integrations';
import { campaignsRouter } from './routes/campaigns';
import { analyticsRouter } from './routes/analytics';
import { twilioWebhookRouter } from './webhooks/twilio.webhook';
import { vapiWebhookRouter } from './webhooks/vapi.webhook';
import { crmWebhookRouter } from './webhooks/crm.webhook';
import { authMiddleware } from './middleware/auth';
import { tenantMiddleware } from './middleware/tenant';
import { registerActionHandlers } from './services/action-handlers';

const app = express();
const PORT = process.env.API_PORT ?? 4000;

// Redis connection
const redis = new IORedis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

// Initialize workflow engine
const workflowEngine = new WorkflowEngine(redis);
registerActionHandlers(workflowEngine);

// Make workflow engine available to routes
app.set('workflowEngine', workflowEngine);
app.set('redis', redis);

// Global middleware
app.use(helmet());
app.use(cors({ origin: process.env.APP_URL ?? 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '10mb' }));

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Public webhook routes (no auth)
app.use('/webhooks/twilio', twilioWebhookRouter);
app.use('/webhooks/vapi', vapiWebhookRouter);
app.use('/webhooks/crm', crmWebhookRouter);

// Auth routes (partially public)
app.use('/api/auth', authRouter);

// Protected routes
app.use('/api', authMiddleware, tenantMiddleware);
app.use('/api/contacts', contactsRouter);
app.use('/api/pipelines', pipelinesRouter);
app.use('/api/workflows', workflowsRouter);
app.use('/api/messaging', messagingRouter);
app.use('/api/voice', voiceRouter);
app.use('/api/calendar', calendarRouter);
app.use('/api/funnels', funnelsRouter);
app.use('/api/integrations', integrationsRouter);
app.use('/api/campaigns', campaignsRouter);
app.use('/api/analytics', analyticsRouter);

// Error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' } });
});

app.listen(PORT, () => {
  console.log(`NONSTOP API running on port ${PORT}`);
});

export { app, workflowEngine };
