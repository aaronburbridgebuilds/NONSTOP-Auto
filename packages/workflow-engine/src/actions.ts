import type { ActionHandler, ActionContext, ActionResult } from './types';

export class ActionExecutor {
  private handlers: Map<string, ActionHandler> = new Map();

  register(type: string, handler: ActionHandler): void {
    this.handlers.set(type, handler);
  }

  async execute(
    type: string,
    config: Record<string, unknown>,
    context: ActionContext
  ): Promise<ActionResult> {
    const handler = this.handlers.get(type);
    if (!handler) {
      return { success: false, error: `No handler registered for action type: ${type}` };
    }

    try {
      return await handler(config, context);
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  getRegisteredActions(): string[] {
    return Array.from(this.handlers.keys());
  }
}
