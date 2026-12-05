import type { Response } from 'express';
import type { SessionStatus } from '../src/lib/stateMachine';

export interface SseSessionPayload {
  sessionId: string;
  status: SessionStatus;
  currentStep: number;
  totalSteps?: number;
  correctionTargetStep: number | null;
  correctionReason: string | null;
  updatedAt: string;
  eventMessage?: string;
}

export interface SseAdminNotification {
  id: string;
  type: 'SESSION_CREATED' | 'STEP_SUBMITTED' | 'VERIFICATION_COMPLETED' | 'ADMIN_DECISION' | 'SESSION_EXPIRED';
  sessionId: string;
  maskedIdentifier: string;
  status: SessionStatus;
  message: string;
  createdAt: string;
}

const sessionListeners = new Map<string, Set<Response>>();
const adminListeners = new Set<Response>();
const widgetListeners = new Set<Response>();

function writeSseEvent(res: Response, event: string, data: unknown): void {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Ignore broken pipe; cleanup handles closed sockets
  }
}

export function subscribeSessionStream(sessionId: string, res: Response): () => void {
  let set = sessionListeners.get(sessionId);
  if (!set) {
    set = new Set<Response>();
    sessionListeners.set(sessionId, set);
  }
  set.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 20_000);

  return () => {
    clearInterval(heartbeat);
    const currentSet = sessionListeners.get(sessionId);
    if (currentSet) {
      currentSet.delete(res);
      if (currentSet.size === 0) {
        sessionListeners.delete(sessionId);
      }
    }
  };
}

function subscribeStream(listeners: Set<Response>, res: Response): () => void {
  listeners.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 20_000);

  return () => {
    clearInterval(heartbeat);
    listeners.delete(res);
  };
}

export function subscribeAdminStream(res: Response): () => void {
  return subscribeStream(adminListeners, res);
}

export function subscribeWidgetConfig(res: Response): () => void {
  return subscribeStream(widgetListeners, res);
}

export function notifyWidgetConfigChanged(): void {
  for (const res of widgetListeners) writeSseEvent(res, 'widget_config_changed', {});
}

export function notifyTestDataCleared(deletedSessions: number): void {
  for (const res of adminListeners) writeSseEvent(res, 'test_data_cleared', { deletedSessions });
}

export function broadcastSessionUpdate(payload: SseSessionPayload): void {
  const listeners = sessionListeners.get(payload.sessionId);
  if (listeners) {
    for (const res of listeners) {
      writeSseEvent(res, 'session_update', payload);
    }
  }
  for (const adminRes of adminListeners) {
    writeSseEvent(adminRes, 'admin_session_update', payload);
  }
}

export function broadcastAdminNotification(notification: SseAdminNotification): void {
  for (const adminRes of adminListeners) {
    writeSseEvent(adminRes, 'admin_notification', notification);
  }
}
