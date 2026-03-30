import type { WorkflowStep, WorkflowTrigger, WorkflowCondition } from '@nonstop/shared';

export interface TriggerPayload {
  type: string;
  organizationId: string;
  contactId?: string;
  data: Record<string, unknown>;
}

export interface ActionContext {
  organizationId: string;
  contactId: string;
  executionId: string;
  stepIndex: number;
  variables: Record<string, string>;
}

export type ActionHandler = (
  config: Record<string, unknown>,
  context: ActionContext
) => Promise<ActionResult>;

export interface ActionResult {
  success: boolean;
  output?: Record<string, unknown>;
  error?: string;
}

export interface WorkflowDefinition {
  id: string;
  organizationId: string;
  trigger: WorkflowTrigger;
  steps: WorkflowStep[];
  isActive: boolean;
}

export interface ExecutionState {
  executionId: string;
  workflowId: string;
  contactId: string;
  organizationId: string;
  currentStep: number;
  variables: Record<string, string>;
  status: 'running' | 'waiting' | 'completed' | 'failed';
}
