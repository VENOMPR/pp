import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { confirmationInput } from '../lib/internalCodes';
import { buildSubmissionFields } from './submission';
import { reviewInputValue } from '../lib/reviewSummary';

for (const internalReview of [false, true]) {
  test(`submission preserves every input alongside the confirmation proof (review=${internalReview})`, async () => {
    const values = { internal_confirmation: 'VF-0123456789ABCDEF', custom_number: '001234', notes: '', email: 'user@example.test' };
    const original = { ...values };
    const fields = await buildSubmissionFields(values, internalReview);
    for (const [id, value] of Object.entries(values)) assert.equal(reviewInputValue(fields, id), value);
    assert.equal(fields.confirmationProof, createHash('sha256').update(confirmationInput(values.internal_confirmation)).digest('hex'));
    assert.deepEqual(values, original);
  });
}
