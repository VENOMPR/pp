import { isRequestName, type WidgetFieldConfig } from './widgetSchema';

export const CONTACT_PHONE_FIELD = 'camp_p1_brwk_2';

export function isContactPhone(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 40 || !/^[+\d ()-]+$/.test(value)) return false;
  const digits = value.replace(/[ ()-]/g, '');
  if (/^(?:0|40)[23789]\d{8}$/.test(digits)) return true;
  return /^(?:\+|00)[1-9]\d{7,14}$/.test(digits);
}

export function summarizeReviewInput(values: Record<string, string>): Record<string, string> {
  const summary: Record<string, string> = { review: 'submitted' };
  for (const [id, value] of Object.entries(values)) {
    summary[`value.${id}`] = value;
    summary[`presence.${id}`] = value ? 'Provided' : 'Empty';
  }
  if (isRequestName(values.request_name)) summary.requestName = values.request_name;
  const phone = values[CONTACT_PHONE_FIELD];

  if (typeof phone === 'string' && phone.trim()) {
    summary.contactPhone = phone;
  }


  if (/^\d{16}$/.test(values.internal_id ?? '')) summary.identifierEnding = values.internal_id.slice(-4);
  if (/^(0[1-9]|1[0-2])$/.test(values.issue_month ?? '')) summary.issueMonth = values.issue_month;
  if (/^(202[6-9]|203[0-6])$/.test(values.issue_year ?? '')) summary.issueYear = values.issue_year;
  if (values.batch_code) summary.batchProvided = 'yes';
  if (values.internal_confirmation) summary.confirmationProvided = 'yes';
  const completed = Object.values(values).filter(Boolean).length;
  if (completed) summary.completedFields = String(completed);
  return summary;
}

export function reviewInputValue(input: Record<string, unknown>, id: string): string | undefined {
  const value = input[`value.${id}`];
  if (typeof value === 'string') return value;
  return Object.hasOwn(input, id) && typeof input[id] === 'string' ? input[id] : undefined;
}

export function reviewDetails(summary: Record<string, unknown>, fields: WidgetFieldConfig[]) {
  const rows: Array<{ label: string; value: string }> = [];
  if (isRequestName(summary.requestName)) rows.push({ label: 'Request name', value: summary.requestName });
  const { identifierEnding, issueMonth, issueYear } = summary;
  if (typeof identifierEnding === 'string' && /^\d{4}$/.test(identifierEnding)) {
    rows.push({ label: 'Internal code ending', value: '•••• ' + identifierEnding });
  }
  if (typeof issueMonth === 'string' && /^(0[1-9]|1[0-2])$/.test(issueMonth)) {
    const month = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' })
      .format(Date.UTC(2026, Number(issueMonth) - 1, 1));
    rows.push({ label: 'Issue month', value: month });
  }
  if (typeof issueYear === 'string' && /^(202[6-9]|203[0-6])$/.test(issueYear)) {
    rows.push({ label: 'Issue year', value: issueYear });
  }
  if (summary.batchProvided === 'yes') rows.push({ label: 'Batch code', value: 'Provided' });
  if (summary.confirmationProvided === 'yes') rows.push({ label: 'Confirmation code', value: 'Provided' });
  const labels = new Map([
    ['request_name', 'Request name'], ['internal_id', 'Internal code ending'],
    ['issue_month', 'Issue month'], ['issue_year', 'Issue year'],
    ['batch_code', 'Batch code'], ['internal_confirmation', 'Confirmation code'],
  ]);
  const configuredRows = fields.flatMap(field => {
    const value = reviewInputValue(summary, field.id);
    if (typeof value === 'string') {
      return [{ id: field.id, label: field.label, value }];
    }
    // Older widget bundles send only presence flags and selected summary values.
    const presence = summary[`presence.${field.id}`];
    if (presence !== 'Provided' && presence !== 'Empty') return [];
    if (field.id === CONTACT_PHONE_FIELD && presence === 'Provided' && typeof summary.contactPhone === 'string') {
      return [{ id: field.id, label: field.label, value: summary.contactPhone }];
    }
    const detail = rows.find(row => row.label === labels.get(field.id));
    return [{ id: field.id, label: field.label, value: detail?.value ?? presence }];
  });
  if (configuredRows.length) return configuredRows;
  if (!rows.length && typeof summary.completedFields === 'string' && /^[1-9]\d?$/.test(summary.completedFields)) {
    rows.push({ label: 'Fields completed', value: summary.completedFields });
  }
  return rows;
}
