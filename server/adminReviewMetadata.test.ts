import test from 'node:test';
import assert from 'node:assert/strict';
import { adminReviewMetadata } from './adminReviewMetadata';

test('admin metadata preserves text and displays every JSON value type', () => {
  const values = ['001234', 'Șuruburi <M8>', '', 0, 42, false, true, null, ['a', 2], { count: 3 }];
  const rows = values.map((value, i) => ({ id: `field_${i}`, label: `Field ${i}`, value }));
  const result = JSON.parse(adminReviewMetadata(JSON.stringify({ reviewDetails: rows, fields: rows }))!);
  const expected = rows.map(row => ({
    ...row, value: typeof row.value === 'string' ? row.value : JSON.stringify(row.value),
  }));
  assert.deepEqual(result, { reviewDetails: expected, fields: expected });
});

test('admin metadata ignores invalid rows and unrelated metadata', () => {
  assert.deepEqual(JSON.parse(adminReviewMetadata(JSON.stringify({
    reviewDetails: [null, {}, { label: 'Missing value' }, { label: 3, value: 'x' },
      { id: 1, label: 'Valid', value: 'value', extra: 'ignored' }],
    unrelated: 'ignored',
  }))!), { reviewDetails: [{ label: 'Valid', value: 'value' }] });
  for (const raw of [null, '', 'not json', 'null', '{}', '{"fields":{}}']) {
    assert.equal(adminReviewMetadata(raw), null);
  }
});
