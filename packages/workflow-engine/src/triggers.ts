import type { WorkflowTrigger } from '@nonstop/shared';
import type { TriggerPayload } from './types';

export class TriggerRegistry {
  evaluate(trigger: WorkflowTrigger, payload: TriggerPayload): boolean {
    if (trigger.type !== payload.type) return false;

    const config = trigger.config;
    if (!config || Object.keys(config).length === 0) return true;

    // Filter by tags
    if (config.requiredTags && Array.isArray(config.requiredTags)) {
      const contactTags = (payload.data.tags as string[]) ?? [];
      const hasAllTags = (config.requiredTags as string[]).every((t) => contactTags.includes(t));
      if (!hasAllTags) return false;
    }

    // Filter by source
    if (config.source && payload.data.source !== config.source) {
      return false;
    }

    // Filter by channel (for message.received)
    if (config.channel && payload.data.channel !== config.channel) {
      return false;
    }

    // Filter by pipeline stage
    if (config.pipelineStageId && payload.data.pipelineStageId !== config.pipelineStageId) {
      return false;
    }

    // Filter by funnel (for funnel.submitted)
    if (config.funnelId && payload.data.funnelId !== config.funnelId) {
      return false;
    }

    return true;
  }
}
