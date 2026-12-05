export const SESSION_STATUSES = [
  'CREATED',
  'STEP_1_PENDING',
  'STEP_1_APPROVED',
  'STEP_2_PENDING',
  'STEP_2_APPROVED',
  'VERIFICATION_PENDING',
  'RETRY_REQUIRED',
  'REJECTED',
  'SUCCESS',
  'EXPIRED',
  'CANCELLED',
] as const;

export type SessionStatus = (typeof SESSION_STATUSES)[number];

export type AdminDecision =
  | 'APPROVE'
  | 'REJECT'
  | 'REQUEST_CORRECTION'
  | 'CANCEL_SESSION';

export const TERMINAL_STATUSES: ReadonlySet<SessionStatus> = new Set([
  'REJECTED',
  'SUCCESS',
  'EXPIRED',
  'CANCELLED',
]);

export const ACTIVE_STATUSES: ReadonlySet<SessionStatus> = new Set([
  'CREATED',
  'STEP_1_PENDING',
  'STEP_1_APPROVED',
  'STEP_2_PENDING',
  'STEP_2_APPROVED',
  'VERIFICATION_PENDING',
  'RETRY_REQUIRED',
]);

export const SESSION_TRANSITIONS: Record<SessionStatus, readonly SessionStatus[]> = {
  CREATED: ['STEP_1_PENDING', 'EXPIRED', 'CANCELLED'],
  STEP_1_PENDING: ['STEP_1_APPROVED', 'RETRY_REQUIRED', 'REJECTED', 'EXPIRED', 'CANCELLED'],
  STEP_1_APPROVED: ['STEP_2_PENDING', 'VERIFICATION_PENDING', 'EXPIRED', 'CANCELLED'],
  STEP_2_PENDING: ['STEP_2_APPROVED', 'RETRY_REQUIRED', 'REJECTED', 'EXPIRED', 'CANCELLED'],
  STEP_2_APPROVED: ['STEP_2_PENDING', 'VERIFICATION_PENDING', 'EXPIRED', 'CANCELLED'],
  VERIFICATION_PENDING: ['SUCCESS', 'RETRY_REQUIRED', 'REJECTED', 'EXPIRED', 'CANCELLED'],
  RETRY_REQUIRED: [
    'STEP_1_PENDING',
    'STEP_2_PENDING',
    'VERIFICATION_PENDING',
    'SUCCESS',
    'REJECTED',
    'EXPIRED',
    'CANCELLED',
  ],
  REJECTED: [],
  SUCCESS: [],
  EXPIRED: [],
  CANCELLED: [],
};

export function isTerminalStatus(status: SessionStatus): boolean {
  return TERMINAL_STATUSES.has(status);
}

export function isActiveStatus(status: SessionStatus): boolean {
  return ACTIVE_STATUSES.has(status);
}

export function canTransition(from: SessionStatus, to: SessionStatus): boolean {
  return SESSION_TRANSITIONS[from].includes(to);
}

export class StateTransitionError extends Error {
  public readonly from: SessionStatus;
  public readonly to: SessionStatus;

  constructor(from: SessionStatus, to: SessionStatus, message?: string) {
    super(message ?? `Cannot move from ${from} to ${to}.`);
    this.name = 'StateTransitionError';
    this.from = from;
    this.to = to;
  }
}

export function assertTransition(from: SessionStatus, to: SessionStatus): void {
  if (!canTransition(from, to)) {
    throw new StateTransitionError(from, to);
  }
}

/**
 * Determines which UI step (step-1 = Date suplimentare, step-2 = Verificare cod,
 * confirmation = Confirmare finală, terminal = Respinsă/Expirată/Anulată) is authorized.
 */
export function getAuthorizedViewForSession(
  status: SessionStatus,
  currentStep: number,
  correctionTargetStep?: number | null
): 'step-1' | 'step-2' | 'confirmation' | 'terminal' {
  switch (status) {
    case 'CREATED':
    case 'STEP_1_PENDING':
      return 'step-1';
    case 'STEP_1_APPROVED':
    case 'STEP_2_PENDING':
    case 'STEP_2_APPROVED':
    case 'VERIFICATION_PENDING':
      return 'step-2';
    case 'RETRY_REQUIRED': {
      const target = correctionTargetStep ?? currentStep;
      return target <= 1 ? 'step-1' : 'step-2';
    }
    case 'SUCCESS':
      return 'confirmation';
    case 'REJECTED':
    case 'EXPIRED':
    case 'CANCELLED':
      return 'terminal';
  }
}

export function canAccessStep(
  requestedView: 'step-1' | 'step-2' | 'confirmation',
  status: SessionStatus,
  currentStep: number,
  correctionTargetStep?: number | null
): boolean {
  const authorized = getAuthorizedViewForSession(status, currentStep, correctionTargetStep);
  return authorized === requestedView;
}

/**
 * Resolves the target status for an admin decision based on current session status.
 * Admins approve both Step 1 (Date suplimentare) and Step 2 (Verificare cod).
 */
export function resolveAdminDecisionTransition(
  currentStatus: SessionStatus,
  decision: AdminDecision,
  currentStep = 1,
  totalSteps = 2
): { nextStatus: SessionStatus; nextStep: number; correctionTargetStep: number | null } {
  if (isTerminalStatus(currentStatus)) {
    throw new StateTransitionError(
      currentStatus,
      currentStatus,
      'This session has ended and cannot be changed.'
    );
  }

  const normalizedTotal = Math.max(1, totalSteps);
  const normalizedStep = Math.max(1, currentStep);

  switch (decision) {
    case 'APPROVE': {
      if (currentStatus === 'STEP_1_PENDING') {
        if (normalizedTotal <= 1) {
          return { nextStatus: 'SUCCESS', nextStep: 1, correctionTargetStep: null };
        }
        return { nextStatus: 'STEP_1_APPROVED', nextStep: 2, correctionTargetStep: null };
      }
      if (currentStatus === 'STEP_2_PENDING') {
        if (normalizedStep >= normalizedTotal) {
          return { nextStatus: 'SUCCESS', nextStep: normalizedStep, correctionTargetStep: null };
        }
        return {
          nextStatus: 'STEP_2_APPROVED',
          nextStep: normalizedStep + 1,
          correctionTargetStep: null,
        };
      }
      if (currentStatus === 'VERIFICATION_PENDING') {
        return {
          nextStatus: 'SUCCESS',
          nextStep: Math.max(2, normalizedStep),
          correctionTargetStep: null,
        };
      }
      throw new StateTransitionError(
        currentStatus,
        'SUCCESS',
        'Only sessions awaiting review can be approved.'
      );
    }
    case 'REQUEST_CORRECTION': {
      if (currentStatus === 'STEP_1_PENDING') {
        return { nextStatus: 'RETRY_REQUIRED', nextStep: 1, correctionTargetStep: 1 };
      }
      if (currentStatus === 'STEP_2_PENDING') {
        const target = normalizedStep >= 2 ? normalizedStep : 1;
        return { nextStatus: 'RETRY_REQUIRED', nextStep: target, correctionTargetStep: target };
      }
      if (currentStatus === 'VERIFICATION_PENDING') {
        const target = Math.max(2, normalizedStep);
        return { nextStatus: 'RETRY_REQUIRED', nextStep: target, correctionTargetStep: target };
      }
      throw new StateTransitionError(
        currentStatus,
        'RETRY_REQUIRED',
        'Corrections can only be requested while a step is under review.'
      );
    }
    case 'REJECT': {
      assertTransition(currentStatus, 'REJECTED');
      return { nextStatus: 'REJECTED', nextStep: 0, correctionTargetStep: null };
    }
    case 'CANCEL_SESSION': {
      assertTransition(currentStatus, 'CANCELLED');
      return { nextStatus: 'CANCELLED', nextStep: 0, correctionTargetStep: null };
    }
  }
}

export interface StatusMetadata {
  label: string;
  tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger';
  description: string;
}

export const STATUS_META: Record<SessionStatus, StatusMetadata> = {
  CREATED: {
    label: 'Created',
    tone: 'neutral',
    description: 'The session is ready for submission.',
  },
  STEP_1_PENDING: {
    label: 'Details pending',
    tone: 'warning',
    description: 'The details have been submitted for review.',
  },
  STEP_1_APPROVED: {
    label: 'Details approved',
    tone: 'info',
    description: 'The details have been approved. Enter the confirmation reference.',
  },
  STEP_2_PENDING: {
    label: 'Step 2 pending',
    tone: 'warning',
    description: 'The details are under review.',
  },
  STEP_2_APPROVED: {
    label: 'Step 2 approved',
    tone: 'info',
    description: 'The session is awaiting a confirmation reference.',
  },
  VERIFICATION_PENDING: {
    label: 'Confirmation pending',
    tone: 'warning',
    description: 'The confirmation has been submitted for review.',
  },
  RETRY_REQUIRED: {
    label: 'Correction required',
    tone: 'warning',
    description: 'Please update the details or confirmation reference.',
  },
  REJECTED: {
    label: 'Declined',
    tone: 'danger',
    description: 'The session was declined.',
  },
  SUCCESS: {
    label: 'Completed',
    tone: 'success',
    description: 'Verification is complete.',
  },
  EXPIRED: {
    label: 'Expired',
    tone: 'neutral',
    description: 'The session has expired.',
  },
  CANCELLED: {
    label: 'Cancelled',
    tone: 'neutral',
    description: 'The session was cancelled.',
  },
};
