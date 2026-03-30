export class ConditionEvaluator {
  evaluate(
    conditions: Array<{ field: string; operator: string; value: unknown }>,
    logic: 'and' | 'or',
    variables: Record<string, string>
  ): boolean {
    const results = conditions.map((condition) => this.evaluateSingle(condition, variables));

    if (logic === 'and') return results.every(Boolean);
    return results.some(Boolean);
  }

  private evaluateSingle(
    condition: { field: string; operator: string; value: unknown },
    variables: Record<string, string>
  ): boolean {
    const fieldValue = variables[condition.field];

    switch (condition.operator) {
      case 'equals':
        return fieldValue === String(condition.value);
      case 'not_equals':
        return fieldValue !== String(condition.value);
      case 'contains':
        return fieldValue?.includes(String(condition.value)) ?? false;
      case 'gt':
        return Number(fieldValue) > Number(condition.value);
      case 'lt':
        return Number(fieldValue) < Number(condition.value);
      case 'exists':
        return fieldValue !== undefined && fieldValue !== null && fieldValue !== '';
      case 'not_exists':
        return fieldValue === undefined || fieldValue === null || fieldValue === '';
      default:
        return false;
    }
  }
}
