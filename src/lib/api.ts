import type { AdminDecision, SessionStatus } from './stateMachine';

export class ApiError extends Error {
  public readonly status: number;
  public readonly data?: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = { error: text };
    }
  }

  if (!response.ok) {
    const message =
      typeof parsed.error === 'string'
        ? parsed.error
        : `Server error (${response.status}).`;
    throw new ApiError(message, response.status, parsed);
  }

  return parsed as T;
}

export interface UserSessionDTO {
  id: string;
  maskedIdentifier: string;
  currentStep: number;
  totalSteps?: number;
  status: SessionStatus;
  correctionTargetStep: number | null;
  correctionReason: string | null;
  verificationExpiresAt: string | null;
  verificationAttempts: number;
  maxVerificationAttempts: number;
  attemptsRemaining: number;
  expiresAt: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SessionEventDTO {
  id: string;
  type: string;
  fromStatus: SessionStatus | null;
  toStatus: SessionStatus;
  step: number;
  message: string;
  metadataJson?: string | null;
  createdAt: string;
}

export interface AdminUserDTO {
  id: string;
  email: string;
  name: string;
  role: 'SUPER_ADMIN' | 'REVIEWER' | 'AUDITOR';
}

export interface AdminSessionListItem {
  id: string;
  maskedIdentifier: string;
  currentStep: number;
  totalSteps?: number;
  status: SessionStatus;
  correctionTargetStep: number | null;
  correctionReason: string | null;
  verificationAttempts: number;
  maxVerificationAttempts: number;
  expiresAt: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  validationResults: Array<{
    id: string;
    step: number;
    ruleName: string;
    passed: boolean;
    summary: string;
  }>;
}

export interface AdminSessionDetail extends AdminSessionListItem {
  verificationExpiresAt: string | null;
  events: SessionEventDTO[];
  adminActions: Array<{
    id: string;
    action: AdminDecision;
    note: string | null;
    previousStatus: SessionStatus;
    newStatus: SessionStatus;
    createdAt: string;
    admin: AdminUserDTO;
  }>;
}

export interface AdminStatsDTO {
  total: number;
  activeCount: number;
  pendingCount: number;
  successCount: number;
  rejectedCount: number;
  expiredOrCancelled: number;
  successRate: number;
  breakdown: Record<string, number>;
}
