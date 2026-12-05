import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewDetails, summarizeReviewInput } from './reviewSummary';
import type { WidgetContentRule, WidgetFieldConfig } from './widgetSchema';

const field = (id: string, rule: WidgetContentRule = 'any'): WidgetFieldConfig => ({
  id, label: id, rule, placeholder: '', required: false, minLength: 0, maxLength: 64,
});

test('review metadata preserves input values for every field rule across JSON transport', () => {
  const cases: Array<[WidgetFieldConfig, string]> = [
    [field('request_name', 'text'), 'Office supplies'],
    [field('camp_p1_brwk_2', 'digits'), '001234'],
    [field('notes'), 'Șuruburi & piulițe <M8>'],
    [field('reference', 'alphanumeric'), 'REF-001'],
    [field('email', 'email'), 'user@example.test'],
    [field('date', 'date_mmyy'), '12/28'],
    [field('selected_date', 'month_year'), '03/2036'],
    [field('internal_confirmation', 'regex'), 'VF-0123456789ABCDEF'],
    [field('internal_id', 'digits'), '0000123456789012'],
    [field('batch_code', 'digits'), '0042'],
    [field('issue_month', 'digits'), '01'],
    [field('issue_year', 'digits'), '2028'],
    [field('optional'), ''],
    [field('zero', 'digits'), '0'],
  ];
  const values = Object.fromEntries(cases.map(([config, value]) => [config.id, value]));
  const payload = JSON.parse(JSON.stringify(summarizeReviewInput(values)));
  const stored = JSON.parse(JSON.stringify({ reviewDetails: reviewDetails(payload, cases.map(([config]) => config)) }));
  assert.deepEqual(stored.reviewDetails, cases.map(([config, value]) => ({
    id: config.id, label: config.label, value,
  })));
});

test('review metadata still supports submissions from older widgets', () => {
  assert.deepEqual(reviewDetails({
    requestName: 'Office supplies',
    'presence.request_name': 'Provided',
    'presence.notes': 'Provided',
    'presence.optional': 'Empty',
  }, [field('request_name'), field('notes'), field('optional')]), [
    { id: 'request_name', label: 'request_name', value: 'Office supplies' },
    { id: 'notes', label: 'notes', value: 'Provided' },
    { id: 'optional', label: 'optional', value: 'Empty' },
  ]);
});

test('only configured fields are saved and explicit empty values override legacy summaries', () => {
  assert.deepEqual(reviewDetails({
    ...summarizeReviewInput({ notes: '', extra: 'Ignore this' }),
    'presence.notes': 'Provided',
  }, [field('notes')]), [{ id: 'notes', label: 'notes', value: '' }]);
});

test('direct API fields are saved using their configured labels', () => {
  assert.deepEqual(reviewDetails({ request_name: 'Office supplies', custom_number: '0012', notes: '', extra: 'ignored' },
    [field('request_name'), field('custom_number'), field('notes')]), [
    { id: 'request_name', label: 'request_name', value: 'Office supplies' },
    { id: 'custom_number', label: 'custom_number', value: '0012' },
    { id: 'notes', label: 'notes', value: '' },
  ]);
});
