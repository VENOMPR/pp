import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertTransition,
  canAccessStep,
  canTransition,
  resolveAdminDecisionTransition,
  SESSION_STATUSES,
  StateTransitionError,
} from './stateMachine';

test('state machine defines all 11 required statuses', () => {
  assert.equal(SESSION_STATUSES.length, 11);
});

test('allows valid forward transitions and blocks skipping steps', () => {
  assert.equal(canTransition('CREATED', 'STEP_1_PENDING'), true);
  assert.equal(canTransition('STEP_1_PENDING', 'STEP_1_APPROVED'), true);
  assert.equal(canTransition('STEP_1_APPROVED', 'VERIFICATION_PENDING'), true);
  assert.equal(canTransition('VERIFICATION_PENDING', 'SUCCESS'), true);
  assert.equal(canTransition('CREATED', 'SUCCESS'), false);
  assert.equal(canTransition('STEP_1_PENDING', 'VERIFICATION_PENDING'), false);
  assert.throws(() => assertTransition('SUCCESS', 'STEP_1_PENDING'), StateTransitionError);
});

test('step access guard enforces 2-stage flow (Date suplimentare -> Verificare cod)', () => {
  assert.equal(canAccessStep('step-1', 'STEP_1_PENDING', 1), true);
  assert.equal(canAccessStep('step-2', 'STEP_1_PENDING', 1), false);
  assert.equal(canAccessStep('step-2', 'STEP_1_APPROVED', 2), true);
  assert.equal(canAccessStep('step-2', 'VERIFICATION_PENDING', 2), true);
  assert.equal(canAccessStep('confirmation', 'VERIFICATION_PENDING', 2), false);
  assert.equal(canAccessStep('confirmation', 'SUCCESS', 2), true);
});

test('admin approves both Step 1 (Date suplimentare) and Step 2 (Verificare cod)', () => {
  assert.deepEqual(resolveAdminDecisionTransition('STEP_1_PENDING', 'APPROVE'), {
    nextStatus: 'STEP_1_APPROVED',
    nextStep: 2,
    correctionTargetStep: null,
  });
  assert.deepEqual(resolveAdminDecisionTransition('VERIFICATION_PENDING', 'APPROVE'), {
    nextStatus: 'SUCCESS',
    nextStep: 2,
    correctionTargetStep: null,
  });
  assert.deepEqual(resolveAdminDecisionTransition('VERIFICATION_PENDING', 'REQUEST_CORRECTION'), {
    nextStatus: 'RETRY_REQUIRED',
    nextStep: 2,
    correctionTargetStep: 2,
  });
  assert.throws(
    () => resolveAdminDecisionTransition('STEP_1_APPROVED', 'APPROVE'),
    StateTransitionError
  );
});
