import { Queue, QueueEvents } from 'bullmq';
import type IORedis from 'ioredis';
import type { WorkflowStep } from '@nonstop/shared';
import { delayToMs } from '@nonstop/shared';
import { TriggerRegistry } from './triggers';
import { ActionExecutor } from './actions';
import { ConditionEvaluator } from './conditions';
import type {
  TriggerPayload,
  WorkflowDefinition,
  ExecutionState,
  ActionContext,
  ActionHandler,
} from './types';

export const WORKFLOW_QUEUE_NAME = 'workflow-steps';

export class WorkflowEngine {
  private queue: Queue;
  private triggerRegistry: TriggerRegistry;
  private actionExecutor: ActionExecutor;
  private conditionEvaluator: ConditionEvaluator;
  private workflowStore: Map<string, WorkflowDefinition[]> = new Map();

  constructor(private redis: IORedis) {
    this.queue = new Queue(WORKFLOW_QUEUE_NAME, { connection: redis });
    this.triggerRegistry = new TriggerRegistry();
    this.actionExecutor = new ActionExecutor();
    this.conditionEvaluator = new ConditionEvaluator();
  }

  registerAction(type: string, handler: ActionHandler): void {
    this.actionExecutor.register(type, handler);
  }

  registerWorkflows(orgId: string, workflows: WorkflowDefinition[]): void {
    const active = workflows.filter((w) => w.isActive);
    this.workflowStore.set(orgId, active);
  }

  async handleTrigger(payload: TriggerPayload): Promise<string[]> {
    const workflows = this.workflowStore.get(payload.organizationId) ?? [];
    const matched = workflows.filter((w) => w.trigger.type === payload.type);
    const executionIds: string[] = [];

    for (const workflow of matched) {
      const shouldRun = this.triggerRegistry.evaluate(workflow.trigger, payload);
      if (!shouldRun) continue;

      const executionId = `exec_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      executionIds.push(executionId);

      await this.enqueueStep(
        {
          executionId,
          workflowId: workflow.id,
          contactId: payload.contactId ?? '',
          organizationId: payload.organizationId,
          currentStep: 0,
          variables: {
            ...Object.fromEntries(
              Object.entries(payload.data).map(([k, v]) => [k, String(v)])
            ),
          },
          status: 'running',
        },
        workflow.steps,
        0
      );
    }

    return executionIds;
  }

  async enqueueStep(
    state: ExecutionState,
    steps: WorkflowStep[],
    stepIndex: number
  ): Promise<void> {
    if (stepIndex >= steps.length) return;

    const step = steps[stepIndex];
    const delayMs = step.delay ? delayToMs(step.delay.value, step.delay.unit) : 0;

    await this.queue.add(
      `step-${state.executionId}-${stepIndex}`,
      {
        state: { ...state, currentStep: stepIndex },
        step,
        steps,
      },
      {
        delay: delayMs,
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      }
    );
  }

  async processStep(
    state: ExecutionState,
    step: WorkflowStep,
    steps: WorkflowStep[]
  ): Promise<void> {
    const context: ActionContext = {
      organizationId: state.organizationId,
      contactId: state.contactId,
      executionId: state.executionId,
      stepIndex: state.currentStep,
      variables: state.variables,
    };

    if (step.action === 'condition_branch') {
      const config = step.config as {
        conditions: Array<{ field: string; operator: string; value: unknown }>;
        logic: 'and' | 'or';
        trueSteps: WorkflowStep[];
        falseSteps: WorkflowStep[];
      };
      const result = this.conditionEvaluator.evaluate(
        config.conditions,
        config.logic,
        state.variables
      );
      const branchSteps = result ? config.trueSteps : config.falseSteps;
      for (let i = 0; i < branchSteps.length; i++) {
        await this.enqueueStep(state, branchSteps, i);
      }
      return;
    }

    const result = await this.actionExecutor.execute(step.action, step.config, context);

    if (result.output) {
      Object.assign(state.variables, result.output);
    }

    if (!result.success) {
      throw new Error(result.error ?? `Action ${step.action} failed`);
    }

    const nextIndex = state.currentStep + 1;
    if (nextIndex < steps.length) {
      await this.enqueueStep(state, steps, nextIndex);
    }
  }

  getQueue(): Queue {
    return this.queue;
  }

  getActionExecutor(): ActionExecutor {
    return this.actionExecutor;
  }
}
