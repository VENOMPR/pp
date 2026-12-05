export const internalCodeFields = ['internal_id', 'batch_code', 'issue_year', 'issue_month'] as const;

export function ticketInput(values: Record<string, string>): string {
  return JSON.stringify(['veriflow-ticket-v1', ...internalCodeFields.map(key => values[key])]);
}

export function confirmationInput(value: string): string {
  return 'veriflow-confirmation-v1/' + value.trim().toUpperCase();
}
