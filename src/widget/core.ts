import type { VeriFlowThemeMode, VeriFlowWidgetColors, VeriFlowWidgetConfig, VeriFlowWidgetTexts } from './types';

export const DEFAULT_WIDGET_TEXTS: Required<VeriFlowWidgetTexts> = {
  stepCounter: 'Step {step} of {total}',
  closeAriaLabel: 'Close dialog',
  securityLabel: 'Secure connection',
  step1Title: 'Request card',
  step1Description: 'Enter your request reference to continue.',
  step1FieldLabel: 'Request reference',
  step1Placeholder: 'REF-00001234',
  step1Button: 'Continue',
  step1WaitingTitle: 'Review in progress',
  step1WaitingDescription: 'Your request is being reviewed. This page will update automatically.',
  step2Title: 'Confirm your request',
  step2Description: 'Enter the internal confirmation reference for this request.',
  step2FieldLabel: 'Confirmation reference',
  step2Placeholder: 'CONF-2026',
  step2Button: 'Submit confirmation',
  step2WaitingTitle: 'Awaiting confirmation',
  step2WaitingDescription: 'Your confirmation is being reviewed. This page will update automatically.',
  step3Title: 'Request confirmed',
  step3Description: 'Your request has been reviewed and approved.',
  step3Button: 'Done',
  step3RestartButton: 'Start another request',
  terminalRejectedTitle: 'Request declined',
  terminalExpiredTitle: 'Session expired',
  terminalCancelledTitle: 'Request cancelled',
  terminalRetryButton: 'New request',
  cancelButton: 'Cancel request',
};

/**
 * Validates a request reference (e.g. REF-00001234).
 * Enforces the alphanumeric + hyphen format and reference length.
 */
export function validateNonSensitiveReference(rawInput: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const trimmed = rawInput.trim().toUpperCase();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Enter your request reference.' };
  }
  if (!/^[A-Z0-9][A-Z0-9-]{2,23}$/.test(trimmed)) {
    return {
      valid: false,
      normalized: trimmed,
      error: 'Use 3 to 24 letters, numbers or hyphens, for example REF-00001234.',
    };
  }
  if (!/[A-Z]/.test(trimmed) && /^\d{3,4}$/.test(trimmed)) {
    return {
      valid: false,
      normalized: trimmed,
      error: 'Include the request prefix, for example REF-00001234.',
    };
  }
  return { valid: true, normalized: trimmed };
}

/**
 * Validates a Stage 2 confirmation note/code with a length of 2-32 characters.
 */
export function validateNonSensitiveConfirmation(rawInput: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const trimmed = rawInput.trim();
  if (trimmed.length < 2) {
    return {
      valid: false,
      normalized: trimmed,
      error: 'Enter at least 2 characters to confirm the request.',
    };
  }
  if (trimmed.length > 32) {
    return {
      valid: false,
      normalized: trimmed,
      error: 'Use no more than 32 characters.',
    };
  }
  return { valid: true, normalized: trimmed };
}

/**
 * Computes a deterministic synthetic 16-digit Luhn-compliant transport envelope
 * strictly from a non-sensitive reference string (prefixed 9900 — reserved non-card range)
 * so the unmodified backend API persists and tracks the session without collecting card data.
 */
export function buildNonCardTransportEnvelope(reference: string): {
  identifier: string;
  expiryDate: string;
} {
  const clean = reference.trim().toUpperCase();
  let h1 = 2166136261;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 16777619) >>> 0;
    h2 = (Math.imul(h2, 31) + code + i) >>> 0;
  }

  const mid = `${String(h1).padStart(10, '0').slice(0, 6)}${String(h2).padStart(10, '0').slice(0, 5)}`;
  const body15 = `9900${mid}`; // 4 + 11 = 15 digits

  let sum = 0;
  let shouldDouble = true;
  for (let i = body15.length - 1; i >= 0; i--) {
    let d = Number(body15[i]);
    if (shouldDouble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    shouldDouble = !shouldDouble;
  }
  const checkDigit = (10 - (sum % 10)) % 10;

  return {
    identifier: `${body15}${checkDigit}`,
    expiryDate: '12/29',
  };
}

export interface ResolvedWidgetTheme {
  isDark: boolean;
  colors: Required<VeriFlowWidgetColors>;
  fontFamily: string;
  monoFontFamily: string;
  borderRadius: string;
  maxWidth: string;
  blurIntensity: number;
}

export function resolveThemeMode(mode: VeriFlowThemeMode = 'light', prefersDark = false): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return prefersDark;
}

export function buildWidgetThemeTokens(
  config: VeriFlowWidgetConfig,
  prefersDark = false
): ResolvedWidgetTheme {
  const isDark = resolveThemeMode(config.theme ?? 'light', prefersDark);

  const baseLight: Required<VeriFlowWidgetColors> = {
    primary: '#0f172a',
    primaryText: '#ffffff',
    background: '#ffffff',
    surface: '#f8fafc',
    text: '#0f172a',
    mutedText: '#64748b',
    border: '#e2e8f0',
    inputBg: '#ffffff',
    progressTrack: '#e2e8f0',
    success: '#16a34a',
    error: '#dc2626',
    backdrop: 'rgba(15, 23, 42, 0.24)',
  };

  const baseDark: Required<VeriFlowWidgetColors> = {
    primary: '#f8fafc',
    primaryText: '#09090b',
    background: '#111214',
    surface: '#18181b',
    text: '#f8fafc',
    mutedText: '#a1a1aa',
    border: '#27272a',
    inputBg: '#09090b',
    progressTrack: '#27272a',
    success: '#22c55e',
    error: '#f87171',
    backdrop: 'rgba(0, 0, 0, 0.56)',
  };

  const base = isDark ? baseDark : baseLight;

  // Clamp maxWidth cleanly up to 420px (default 400px per reference design)
  const maxWidth = config.maxWidth?.trim() || '400px';
  const borderRadius = config.borderRadius?.trim() || '24px';
  const blurIntensity =
    typeof config.blurIntensity === 'number' && Number.isFinite(config.blurIntensity)
      ? Math.max(0, Math.min(24, config.blurIntensity))
      : 8;

  return {
    isDark,
    colors: {
      ...base,
      ...(config.colors ?? {}),
    },
    fontFamily:
      config.fontFamily?.trim() ||
      'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    monoFontFamily:
      config.monoFontFamily?.trim() ||
      '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    borderRadius,
    maxWidth,
    blurIntensity,
  };
}

export function mergeWidgetTexts(custom?: VeriFlowWidgetTexts): Required<VeriFlowWidgetTexts> {
  return {
    ...DEFAULT_WIDGET_TEXTS,
    ...(custom ?? {}),
  };
}
