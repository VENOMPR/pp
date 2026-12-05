import { confirmationInput } from '../lib/internalCodes';
import { summarizeReviewInput } from '../lib/reviewSummary';

export async function buildSubmissionFields(
  values: Record<string, string>,
  internalReview: boolean
): Promise<Record<string, string>> {
  const fields = internalReview ? summarizeReviewInput(values) : { ...values };
  if (typeof values.internal_confirmation === 'string') {
    const buffer = await crypto.subtle.digest(
      'SHA-256', new TextEncoder().encode(confirmationInput(values.internal_confirmation))
    );
    fields.confirmationProof = Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('');
  }
  return fields;
}
