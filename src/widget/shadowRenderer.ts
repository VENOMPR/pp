import {
  DEFAULT_WIDGET_FORM_CONFIG,
  MONTH_YEAR_MONTHS,
  MONTH_YEAR_YEARS,
  getMonthYearOptions,
  getStepConfigByNumber,
  sanitizeWidgetFormConfig,
  usesInternalReview,
  validateDynamicStepValues,
  validateSingleFieldValue,
  type WidgetFieldConfig,
  type WidgetFormConfig,
} from '../lib/widgetSchema';
import { CONTACT_PHONE_FIELD, isContactPhone } from '../lib/reviewSummary';
import { buildSubmissionFields } from './submission';
import {
  buildWidgetThemeTokens,
  mergeWidgetTexts,
  type ResolvedWidgetTheme,
} from './core';
import type {
  VeriFlowWidgetConfig,
  VeriFlowWidgetInstance,
  VeriFlowWidgetTexts,
} from './types';

type InternalStage = 'step_input' | 'step_waiting' | 'success' | 'terminal';

interface WidgetSessionState {
  sessionId: string | null;
  activeStep: number;
  stepValues: Record<number, Record<string, string>>;
  stepTouched: Record<number, Record<string, boolean>>;
  status: string;
  correctionReason: string | null;
  submitting: boolean;
  error: string | null;
  stage: InternalStage;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeImageUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') || trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return null;
}

const ICONS = {
  close: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
  clipboardCheck: `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="m9 14 2 2 4-4"></path></svg>`,
  shieldCheck: `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>`,
  successCircle: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m9 12 2 2 4-4"></path></svg>`,
  alertCircle: `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`,
  lock: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>`,
  checkSmall: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
};

function buildShadowStyles(theme: ResolvedWidgetTheme): string {
  const { colors, fontFamily, monoFontFamily, borderRadius, maxWidth, blurIntensity } = theme;
  return `
    :host {
      all: initial;
      font-family: ${fontFamily};
      color: ${colors.text};
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      font-family: inherit;
    }

    .vf-backdrop {
      position: fixed;
      inset: 0;
      z-index: 2147483640;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: ${colors.backdrop};
      backdrop-filter: blur(${blurIntensity}px);
      -webkit-backdrop-filter: blur(${blurIntensity}px);
      opacity: 0;
      transition: opacity 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .vf-backdrop.is-visible {
      opacity: 1;
    }

    .vf-modal {
      width: 100%;
      max-width: ${maxWidth};
      min-height: 416px;
      max-height: calc(100vh - 32px);
      overflow-y: auto;
      background: ${colors.background};
      color: ${colors.text};
      border-radius: ${borderRadius};
      padding: 24px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border: 1px solid ${colors.border};
      box-shadow: 0 24px 60px -15px rgba(15, 23, 42, 0.22), 0 4px 16px -4px rgba(15, 23, 42, 0.08);
      position: relative;
      outline: none;
      opacity: 0;
      transform: translateY(10px) scale(0.985);
      transition:
        opacity 200ms cubic-bezier(0.16, 1, 0.3, 1),
        transform 220ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .vf-backdrop.is-visible .vf-modal {
      opacity: 1;
      transform: translateY(0) scale(1);
    }

    @keyframes vfStageIn {
      from { opacity: 0; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }

    @keyframes vfSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    .vf-top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
    }

    .vf-step-label {
      font-size: 13px;
      font-weight: 500;
      color: ${colors.mutedText};
      letter-spacing: -0.01em;
    }

    .vf-close-btn {
      width: 28px;
      height: 28px;
      border: none;
      background: transparent;
      color: ${colors.mutedText};
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background-color 140ms ease, color 140ms ease;
      padding: 0;
    }

    .vf-close-btn:hover {
      background: ${colors.surface};
      color: ${colors.text};
    }

    .vf-close-btn:focus-visible {
      outline: 2px solid ${colors.primary};
      outline-offset: 2px;
    }

    .vf-progress {
      display: grid;
      grid-template-columns: repeat(var(--vf-segments, 3), 1fr);
      gap: 8px;
      margin-bottom: 22px;
    }

    .vf-progress-seg {
      height: 3px;
      border-radius: 999px;
      background: ${colors.progressTrack};
      transition: background-color 240ms ease;
    }

    .vf-progress-seg.is-active {
      background: ${colors.primary};
    }

    .vf-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }

    .vf-body.is-animating {
      animation: vfStageIn 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .vf-hero {
      text-align: center;
      margin-bottom: 18px;
    }

    .vf-footer:empty { display: none; }
    .vf-waiting-image {
      display: block;
      width: 40px;
      height: 40px;
      object-fit: contain;
      margin: 0 auto 12px;
    }
    .vf-hero-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: ${colors.text};
      margin-bottom: 10px;
    }

    .vf-hero-icon.is-success {
      color: ${colors.success};
    }

    .vf-hero-icon.is-error {
      color: ${colors.error};
    }

    .vf-title {
      margin: 0 0 6px;
      font-size: 20px;
      font-weight: 700;
      line-height: 1.25;
      letter-spacing: -0.02em;
      color: ${colors.text};
      text-align: center;
    }

    .vf-desc {
      margin: 0 auto;
      max-width: 300px;
      font-size: 13.5px;
      line-height: 1.45;
      color: ${colors.mutedText};
      text-align: center;
    }

    .vf-alert {
      border-radius: 12px;
      padding: 10px 12px;
      margin-bottom: 12px;
      font-size: 12px;
      line-height: 1.4;
      background: ${theme.isDark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb'};
      border: 1px solid ${theme.isDark ? 'rgba(245, 158, 11, 0.35)' : '#fde68a'};
      color: ${theme.isDark ? '#fcd34d' : '#92400e'};
      text-align: left;
    }

    .vf-form-error {
      border-radius: 10px;
      padding: 8px 12px;
      margin-bottom: 12px;
      font-size: 12px;
      line-height: 1.4;
      background: ${theme.isDark ? 'rgba(220, 38, 38, 0.14)' : '#fef2f2'};
      border: 1px solid ${theme.isDark ? 'rgba(248, 113, 113, 0.35)' : '#fecaca'};
      color: ${colors.error};
      text-align: center;
    }

    .vf-fields-stack {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }

    .vf-field-wrap {
      margin: 0;
      grid-column: 1 / -1;
    }

    .vf-field-wrap.vf-date-field {
      grid-column: span 1;
    }

    .vf-date-field select.vf-input {
      font-family: inherit;
      cursor: pointer;
      color-scheme: ${theme.isDark ? 'dark' : 'light'};
    }

    .vf-month-year-controls {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .vf-month-year-controls select.vf-input {
      min-width: 0;
      font-family: inherit;
      font-size: 14px;
      cursor: pointer;
      color-scheme: ${theme.isDark ? 'dark' : 'light'};
    }

    @media (max-width: 360px) {
      .vf-field-wrap.vf-date-field { grid-column: 1 / -1; }
    }

    .vf-field-box {
      border: 1px solid ${colors.border};
      border-radius: 14px;
      padding: 10px 14px;
      background: ${colors.inputBg};
      display: flex;
      align-items: center;
      gap: 10px;
      transition: border-color 150ms ease, box-shadow 150ms ease;
    }

    .vf-field-box:focus-within {
      border-color: ${colors.primary};
      box-shadow: 0 0 0 3px ${theme.isDark ? 'rgba(248, 250, 252, 0.14)' : 'rgba(15, 23, 42, 0.08)'};
    }

    .vf-field-box.is-error {
      border-color: ${colors.error};
      box-shadow: 0 0 0 3px ${theme.isDark ? 'rgba(248, 113, 113, 0.18)' : 'rgba(220, 38, 38, 0.1)'};
    }

    .vf-field-box.is-valid {
      border-color: ${colors.success};
    }

    .vf-field-inner {
      flex: 1;
      min-width: 0;
    }

    .vf-field-label {
      display: block;
      font-size: 11.5px;
      font-weight: 500;
      color: ${colors.mutedText};
      margin-bottom: 2px;
      line-height: 1.25;
    }

    .vf-input {
      width: 100%;
      border: none;
      outline: none;
      background: transparent;
      color: ${colors.text};
      font-size: 15px;
      font-weight: 500;
      line-height: 1.35;
      padding: 0;
      margin: 0;
      font-family: ${monoFontFamily};
      letter-spacing: 0.01em;
    }

    .vf-input::placeholder {
      color: ${colors.mutedText};
      opacity: 0.65;
    }

    .vf-valid-tick {
      color: ${colors.success};
      display: inline-flex;
      flex-shrink: 0;
    }

    .vf-field-error {
      min-height: 14px;
      margin: 4px 2px 0;
      font-size: 11.5px;
      font-weight: 500;
      color: ${colors.error};
      line-height: 1.3;
    }

    .vf-field-error:empty {
      display: none;
    }

    .vf-btn-primary {
      width: 100%;
      height: 46px;
      border: none;
      border-radius: 12px;
      background: ${colors.primary};
      color: ${colors.primaryText};
      font-size: 14.5px;
      font-weight: 600;
      letter-spacing: -0.01em;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: opacity 140ms ease, transform 100ms ease;
    }

    .vf-btn-primary:hover:not(:disabled) {
      opacity: 0.9;
    }

    .vf-btn-primary:active:not(:disabled) {
      transform: scale(0.99);
    }

    .vf-btn-primary:disabled {
      opacity: 0.42;
      cursor: not-allowed;
    }

    .vf-btn-secondary {
      width: 100%;
      height: 40px;
      margin-top: 8px;
      border: 1px solid ${colors.border};
      border-radius: 12px;
      background: transparent;
      color: ${colors.mutedText};
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background-color 140ms ease, color 140ms ease;
    }

    .vf-btn-secondary:hover {
      background: ${colors.surface};
      color: ${colors.text};
    }

    .vf-spinner {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 2.5px solid ${colors.progressTrack};
      border-top-color: ${colors.primary};
      animation: vfSpin 0.8s linear infinite;
      margin: 0 auto 12px;
    }

    .vf-summary-box {
      border: 1px solid ${colors.border};
      border-radius: 14px;
      background: ${colors.surface};
      padding: 12px 14px;
      margin-bottom: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .vf-summary-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 12.5px;
    }

    .vf-summary-key {
      color: ${colors.mutedText};
    }

    .vf-summary-val {
      font-family: ${monoFontFamily};
      font-weight: 600;
      color: ${colors.text};
      text-align: right;
      word-break: break-word;
    }

    .vf-summary-val.is-success {
      color: ${colors.success};
    }

    .vf-footer {
      margin-top: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      font-size: 12px;
      color: ${colors.mutedText};
      text-align: center;
      flex-wrap: wrap;
    }

    .vf-brand {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-weight: 600;
      color: ${colors.text};
    }

    .vf-brand-logo {
      height: 14px;
      width: auto;
      max-width: 60px;
      object-fit: contain;
      border-radius: 3px;
    }

    @media (max-width: 440px) {
      .vf-modal {
        padding: 20px;
        min-height: 396px;
      }
      .vf-title {
        font-size: 18.5px;
      }
    }
  `;
}

function getInputAttributesForField(field: WidgetFieldConfig): {
  type: string;
  inputMode: string;
} {
  if (field.rule === 'digits' || field.rule === 'date_mmyy') {
    return { type: 'text', inputMode: 'numeric' };
  }
  if (field.rule === 'email') {
    return { type: 'email', inputMode: 'email' };
  }
  return { type: 'text', inputMode: 'text' };
}

export function createVeriFlowWidget(initialConfig: VeriFlowWidgetConfig = {}): VeriFlowWidgetInstance {
  let config: VeriFlowWidgetConfig = { ...initialConfig };
  let serverFormConfig: WidgetFormConfig | null = null;
  let configSource: EventSource | null = null;
  let configPoll: number | null = null;
  let configRequest: AbortController | null = null;
  let isModalOpen = false;
  let hostEl: HTMLDivElement | null = null;
  let shadowRoot: ShadowRoot | null = null;
  let eventSource: EventSource | null = null;
  let sessionAccess: { api: string; id: string; token: string } | null = null;
  let pollTimer: number | null = null;
  let localTimer: number | null = null;
  let mediaQuery: MediaQueryList | null = null;
  let closeTimer: number | null = null;
  let autoOpenTimer: number | null = null;
  let scheduledDelay = 0;
  let hasAutoOpened = false;
  let previousOverflow = '';
  let previousPaddingRight = '';
  let lastRenderedKey = '';
  let internalReview = false;
  let lastStyleKey = '';

  const state: WidgetSessionState = {
    sessionId: null,
    activeStep: 1,
    stepValues: {},
    stepTouched: {},
    status: 'CREATED',
    correctionReason: null,
    submitting: false,
    error: null,
    stage: 'step_input',
  };

  function getApiBase(): string {
    return (config.apiBaseUrl ?? '').replace(/\/$/, '');
  }

  function isExternalApi(): boolean {
    return new URL(getApiBase() || '/', document.baseURI).origin !== window.location.origin;
  }

  function sessionApi(): string {
    return getApiBase() + (isExternalApi() ? '/api/widget/sessions' : '/api/sessions');
  }

  function requestSession(api: string, path: string, options: RequestInit = {}): Promise<Response> {
    const headers = new Headers(options.headers);
    headers.set('X-Requested-With', 'XMLHttpRequest');
    if (path && sessionAccess?.api === api && sessionAccess.id === state.sessionId) {
      headers.set('Authorization', `Bearer ${sessionAccess.token}`);
    }
    return fetch(api + path, { ...options, headers, credentials: 'same-origin', cache: 'no-store' });
  }

  function getActiveFormConfig(): WidgetFormConfig {
    if (config.formConfig) {
      return sanitizeWidgetFormConfig(config.formConfig);
    }
    return serverFormConfig ?? DEFAULT_WIDGET_FORM_CONFIG;
  }

  function isCloseHidden(fc: WidgetFormConfig): boolean {
    if (config.hideClose !== undefined) {
      return Boolean(config.hideClose);
    }
    return Boolean(fc.hideClose);
  }

  function shouldAutoOpen(fc: WidgetFormConfig): { enabled: boolean; delayMs: number } {
    if (config.autoOpen !== undefined) {
      return {
        enabled: Boolean(config.autoOpen),
        delayMs: Math.max(0, Math.min(10000, Number(config.autoOpenDelayMs ?? fc.autoOpenDelayMs ?? 0) || 0)),
      };
    }
    // Only auto-open from server config when not running in local admin preview
    if (config.transport === 'local') {
      return { enabled: false, delayMs: 0 };
    }
    return {
      enabled: Boolean(fc.autoOpen),
      delayMs: Math.max(0, Math.min(10000, Number(fc.autoOpenDelayMs ?? 0) || 0)),
    };
  }

  function applyAutoOpen(): void {
    if (typeof window === 'undefined') return;
    const { enabled, delayMs } = shouldAutoOpen(getActiveFormConfig());
    if (autoOpenTimer !== null) {
      if (enabled && scheduledDelay === delayMs) return;
      window.clearTimeout(autoOpenTimer);
      autoOpenTimer = null;
    }
    if (!enabled || hasAutoOpened || isModalOpen) return;
    scheduledDelay = delayMs;
    if (delayMs <= 0) {
      open();
    } else {
      autoOpenTimer = window.setTimeout(() => {
        autoOpenTimer = null;
        if (!isModalOpen) {
          open();
        }
      }, delayMs);
    }
  }

  async function refreshFormConfigFromServer(): Promise<void> {
    if (config.transport === 'local' || config.formConfig || typeof fetch === 'undefined') return;
    configRequest?.abort();
    const request = new AbortController();
    configRequest = request;
    try {
      const res = await fetch(`${getApiBase()}/api/widget/config`, {
        credentials: 'same-origin',
        cache: 'no-store',
        signal: request.signal,
      });
      if (!res.ok) return;
      const data = (await res.json()) as { config?: unknown };
      if (!data.config || request.signal.aborted) return;
      const parsed = sanitizeWidgetFormConfig(data.config);
      if (JSON.stringify(parsed) === JSON.stringify(serverFormConfig)) return;
      const autoWasEnabled = shouldAutoOpen(getActiveFormConfig()).enabled;
      serverFormConfig = parsed;
      if (!autoWasEnabled && shouldAutoOpen(parsed).enabled) hasAutoOpened = false;
      if (isModalOpen) render();
      applyAutoOpen();
    } catch {
      // Fall back gracefully to cached/default config
    }
  }

  function stopConfigSync(): void {
    configSource?.close();
    configSource = null;
    configRequest?.abort();
    if (configPoll !== null) window.clearInterval(configPoll);
    configPoll = null;
  }

  function startConfigSync(): void {
    if (typeof window === 'undefined' || config.transport === 'local' || config.formConfig) return;
    void refreshFormConfigFromServer();
    if (typeof EventSource !== 'undefined') {
      configSource = new EventSource(getApiBase() + '/api/widget/config/stream');
      configSource.addEventListener('open', refreshFormConfigFromServer);
      configSource.addEventListener('widget_config_changed', refreshFormConfigFromServer);
    }
    configPoll = window.setInterval(() => {
      if (!configSource || configSource.readyState !== EventSource.OPEN) {
        void refreshFormConfigFromServer();
      }
    }, 5000);
  }

  function getStepValues(stepNum: number): Record<string, string> {
    return state.stepValues[stepNum] ?? {};
  }

  function getStepTouched(stepNum: number): Record<string, boolean> {
    return state.stepTouched[stepNum] ?? {};
  }

  function getPrimaryReferenceDisplay(): string {
    const fc = getActiveFormConfig();
    if (usesInternalReview(fc)) return state.sessionId ?? 'Internal request';
    const s1 = getStepConfigByNumber(fc, 1);
    const v1 = getStepValues(1);
    const vals = s1.fields
      .map((f) => v1[f.id]?.trim())
      .filter((v): v is string => Boolean(v));
    return vals.length > 0 ? vals.slice(0, 2).join(' · ') : '—';
  }

  function cleanupNetwork(): void {
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
    if (localTimer !== null) {
      window.clearTimeout(localTimer);
      localTimer = null;
    }
  }

  function currentStepDisplayNumber(fc: WidgetFormConfig): number {
    const totalFormSteps = Math.max(1, fc.steps.length);
    if (state.stage === 'success' || state.stage === 'terminal') {
      return totalFormSteps + 1;
    }
    return Math.max(1, Math.min(totalFormSteps, state.activeStep));
  }

  function mapServerStatusToStage(
    status: string,
    currentStepFromServer: number | null,
    correctionTargetStep: number | null,
    correctionReason: string | null
  ): void {
    const fc = getActiveFormConfig();
    const maxFormSteps = Math.max(1, fc.steps.length);
    state.status = status;
    state.correctionReason = correctionReason;

    if (status === 'STEP_1_PENDING') {
      state.activeStep = 1;
      state.stage = 'step_waiting';
    } else if (status === 'STEP_1_APPROVED') {
      if (maxFormSteps <= 1) {
        state.activeStep = 1;
        state.stage = 'success';
      } else {
        state.activeStep = 2;
        state.stage = 'step_input';
        state.stepTouched[2] = {};
        state.error = null;
      }
    } else if (status === 'STEP_2_PENDING') {
      state.activeStep = Math.max(2, Math.min(maxFormSteps, currentStepFromServer ?? state.activeStep));
      state.stage = 'step_waiting';
    } else if (status === 'STEP_2_APPROVED') {
      const nextStep = Math.max(
        2,
        Math.min(maxFormSteps, currentStepFromServer ?? state.activeStep + 1)
      );
      state.activeStep = nextStep;
      state.stage = 'step_input';
      state.stepTouched[nextStep] = {};
      state.error = null;
    } else if (status === 'VERIFICATION_PENDING') {
      state.activeStep = Math.max(2, Math.min(maxFormSteps, currentStepFromServer ?? maxFormSteps));
      state.stage = 'step_waiting';
    } else if (status === 'RETRY_REQUIRED') {
      const target = Math.max(1, Math.min(maxFormSteps, correctionTargetStep ?? state.activeStep));
      state.activeStep = target;
      state.stage = 'step_input';
      state.stepTouched[target] = {};
    } else if (status === 'SUCCESS') {
      state.activeStep = maxFormSteps;
      state.stage = 'success';
      cleanupNetwork();
      config.onSuccess?.({
        sessionId: state.sessionId ?? 'local',
        reference: getPrimaryReferenceDisplay(),
        status: 'SUCCESS',
      });
    } else if (status === 'REJECTED' || status === 'EXPIRED' || status === 'CANCELLED') {
      state.stage = 'terminal';
      cleanupNetwork();
    }

    config.onStepChange?.(currentStepDisplayNumber(fc), state.status, maxFormSteps + 1);
  }

  async function syncSessionFromServer(): Promise<void> {
    if (!state.sessionId) return;
    try {
      const res = await requestSession(sessionApi(), `/${state.sessionId}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        session: {
          id: string;
          status: string;
          currentStep: number;
          correctionTargetStep: number | null;
          correctionReason: string | null;
        };
      };
      if (data.session && data.session.id === state.sessionId) {
        const prevSig = `${state.stage}:${state.activeStep}:${state.status}`;
        mapServerStatusToStage(
          data.session.status,
          data.session.currentStep,
          data.session.correctionTargetStep,
          data.session.correctionReason
        );
        const nextSig = `${state.stage}:${state.activeStep}:${state.status}`;
        if (prevSig !== nextSig) {
          render();
        }
      }
    } catch {
      // Transient polling errors ignored while SSE/poll continues
    }
  }

  function subscribeRealtime(sessionId: string): void {
    cleanupNetwork();
    pollTimer = window.setInterval(() => {
      void syncSessionFromServer();
    }, 3000);
    // Native EventSource cannot send the external session's Authorization header.
    if (isExternalApi()) return;

    const sseUrl = `${getApiBase()}/api/sse/sessions/${sessionId}`;
    try {
      const es = new EventSource(sseUrl, { withCredentials: true });
      es.addEventListener('session_update', () => {
        void syncSessionFromServer();
      });
      eventSource = es;
    } catch {
      // Fallback to polling only
    }
  }

  function isLocalReviewNumber(stepNum: number, field: WidgetFieldConfig) {
    return stepNum === 1 && field.id === CONTACT_PHONE_FIELD && field.rule === 'digits' &&
      usesInternalReview(getActiveFormConfig());
  }

  function fieldValidator(stepNum: number) {
    if (stepNum !== 1) return validateSingleFieldValue;
    return (field: WidgetFieldConfig, value: string) => {
      if (isLocalReviewNumber(stepNum, field) && value !== '') {
        return { valid: /^\d+$/.test(value) || isContactPhone(value), normalized: value, error: 'Enter digits or a phone number with its country code.' };
      }
      if (field.id !== 'internal_id') return validateSingleFieldValue(field, value);
      return {
        valid: /^\d{16}$/.test(value),
        normalized: value,
        error: 'Enter exactly 16 digits.',
      };
    };
  }

  async function submitActiveStep(): Promise<void> {
    const fc = getActiveFormConfig();
    const stepNum = Math.max(1, Math.min(fc.steps.length, state.activeStep));
    const stepCfg = getStepConfigByNumber(fc, stepNum);
    const values = getStepValues(stepNum);
    const touched: Record<string, boolean> = { ...getStepTouched(stepNum) };
    for (const f of stepCfg.fields) {
      touched[f.id] = true;
    }
    state.stepTouched[stepNum] = touched;

    const check = validateDynamicStepValues(stepCfg, values, fieldValidator(stepNum));
    if (!check.valid) {
      state.error = Object.values(check.fieldErrors).find(Boolean) || 'Check the highlighted fields.';
      syncStepValidationUI(stepNum);
      return;
    }

    state.stepValues[stepNum] = check.normalizedValues;
    state.submitting = true;
    state.error = null;
    syncStepValidationUI(stepNum);

    if (config.transport === 'local') {
      const isFirst = stepNum === 1;
      const isLast = stepNum >= fc.steps.length;
      if (isFirst) {
        state.sessionId = `local-${Date.now()}`;
      }
      state.status = isFirst
        ? 'STEP_1_PENDING'
        : isLast
          ? 'VERIFICATION_PENDING'
          : 'STEP_2_PENDING';
      state.stage = 'step_waiting';
      state.submitting = false;
      config.onStepChange?.(stepNum, state.status, fc.steps.length + 1);
      render();

      localTimer = window.setTimeout(() => {
        if (isLast) {
          mapServerStatusToStage('SUCCESS', stepNum, null, null);
        } else if (isFirst) {
          mapServerStatusToStage('STEP_1_APPROVED', 2, null, null);
        } else {
          mapServerStatusToStage('STEP_2_APPROVED', stepNum + 1, null, null);
        }
        render();
      }, 850);
      return;
    }

    try {
      const api = sessionApi();
      let path = '';
      if (stepNum === 1) {
        const isCorrection = Boolean(state.sessionId && state.status === 'RETRY_REQUIRED');
        if (isCorrection) path = `/${state.sessionId}/step-1`;
      } else {
        if (!state.sessionId) return;
        path = `/${state.sessionId}/steps/${stepNum}/submit`;
      }

      internalReview = internalReview || usesInternalReview(fc);
      const fields = await buildSubmissionFields(state.stepValues[stepNum], internalReview);
      const res = await requestSession(api, path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields }),
      });

      const payload = (await res.json()) as {
        error?: string;
        sessionToken?: string;
        session?: {
          id: string;
          status: string;
          currentStep: number;
          correctionTargetStep: number | null;
          correctionReason: string | null;
        };
      };

      if (!res.ok || !payload.session) {
        if (payload.session) {
          mapServerStatusToStage(
            payload.session.status,
            payload.session.currentStep,
            payload.session.correctionTargetStep,
            payload.session.correctionReason
          );
        }
        throw new Error(payload.error || 'Your request could not be submitted.');
      }

      state.sessionId = payload.session.id;
      if (payload.sessionToken) {
        sessionAccess = { api, id: payload.session.id, token: payload.sessionToken };
      }
      state.submitting = false;
      mapServerStatusToStage(
        payload.session.status,
        payload.session.currentStep,
        payload.session.correctionTargetStep,
        payload.session.correctionReason
      );
      if (stepNum === 1 && pollTimer === null) {
        subscribeRealtime(payload.session.id);
      }
      render();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not reach the server.';
      state.submitting = false;
      state.error = msg;
      config.onError?.(msg);
      if (state.stage === 'step_input') {
        syncStepValidationUI(stepNum);
      } else {
        render();
      }
    }
  }

  async function cancelSession(): Promise<void> {
    const fc = getActiveFormConfig();
    const closeDisabled = isCloseHidden(fc);
    if (config.transport === 'local' || !state.sessionId) {
      resetFlowState();
      if (closeDisabled) {
        render();
      } else {
        close();
      }
      return;
    }
    try {
      await requestSession(sessionApi(), `/${state.sessionId}/cancel`, {
        method: 'POST',
      });
    } catch {
      // Best-effort cancellation
    } finally {
      cleanupNetwork();
      resetFlowState();
      if (closeDisabled) {
        render();
      } else {
        close();
      }
    }
  }

  function resetFlowState(initialReference?: string): void {
    cleanupNetwork();
    const fc = getActiveFormConfig();
    const firstFieldId = fc.steps[0]?.fields[0]?.id || 'reference';
    state.sessionId = null;
    internalReview = false;
    sessionAccess = null;
    state.activeStep = 1;
    state.stepValues = initialReference ? { 1: { [firstFieldId]: initialReference } } : {};
    state.stepTouched = {};
    state.status = 'CREATED';
    state.correctionReason = null;
    state.submitting = false;
    state.error = null;
    state.stage = 'step_input';
  }

  function renderFieldListHtml(
    stepNum: number,
    fields: WidgetFieldConfig[],
    values: Record<string, string>,
    touchedMap: Record<string, boolean>
  ): string {
    return fields
      .map((field, idx) => {
        const val = values[field.id] ?? '';
        const check = fieldValidator(stepNum)(field, val);
        const touched = Boolean(touchedMap[field.id]);
        const showError = Boolean(touched && (val.length > 0 || field.required) && !check.valid);
        const showValid = Boolean(check.valid && (val.length > 0 || (!field.required && touched)));
        const boxClass = showError ? 'is-error' : showValid ? 'is-valid' : '';
        const errorText = showError ? check.error ?? '' : '';
        const contactNumber = isLocalReviewNumber(stepNum, field);
        const attrs = contactNumber ? { type: 'tel', inputMode: 'tel' } : getInputAttributesForField(field);
        const legacyId = stepNum === 1 ? 'vf-ref-input' : stepNum === 2 ? 'vf-conf-input' : '';
        const inputId = idx === 0 && legacyId ? legacyId : `vf-s${stepNum}-input-${escapeHtml(field.id)}`;
        const options = field.id === 'issue_month' ? MONTH_YEAR_MONTHS : field.id === 'issue_year' ? MONTH_YEAR_YEARS : undefined;
        const controlAttrs = `id="${inputId}" data-vf-step="${stepNum}" data-vf-field="${escapeHtml(field.id)}" class="vf-input" aria-invalid="${showError}"`;
        const isMonthYear = field.rule === 'month_year';
        const dateParts = val.split('/');
        if (isMonthYear) return `
          <div class="vf-field-wrap">
            <div class="vf-month-year-controls" role="group" aria-label="${escapeHtml(field.label)}">
              ${(['month', 'year'] as const).map((part, index) => `
                <div id="vf-s${stepNum}-box-${escapeHtml(field.id)}-${part}" class="vf-field-box ${boxClass}">
                  <div class="vf-field-inner">
                    <label class="vf-field-label" for="${inputId}-${part}">${part === 'month' ? 'Month' : 'Year'}</label>
              <select id="${inputId}-${part}" data-vf-step="${stepNum}" data-vf-field="${escapeHtml(field.id)}"
                data-vf-date-part="${part}" class="vf-input" aria-invalid="${showError}"
                aria-label="${escapeHtml(field.label)}: ${part === 'month' ? 'Month' : 'Year'}"
                aria-describedby="vf-s${stepNum}-err-${escapeHtml(field.id)}" ${field.required ? 'required' : ''}>
                <option value="">${part === 'month' ? 'Month' : 'Year'}</option>
                ${(part === 'month' ? MONTH_YEAR_MONTHS : getMonthYearOptions(field)).map(option =>
                  `<option value="${option.value}"${option.value === dateParts[index] ? ' selected' : ''}>${option.label}</option>`).join('')}
                    </select>
                  </div>
                </div>`).join('')}
            </div>
            <div id="vf-s${stepNum}-err-${escapeHtml(field.id)}" class="vf-field-error" aria-live="polite">${escapeHtml(errorText)}</div>
          </div>`;

        return `
          <div class="vf-field-wrap${options ? ' vf-date-field' : ''}">
            <div id="vf-s${stepNum}-box-${escapeHtml(field.id)}" class="vf-field-box ${boxClass}">
              <div class="vf-field-inner">
                <label class="vf-field-label" for="${inputId}">${escapeHtml(field.label)}</label>
                ${options ? `<select ${controlAttrs} ${field.required ? 'required' : ''}>
                  <option value="">${escapeHtml(field.placeholder || (field.id === 'issue_month' ? 'Month' : 'Year'))}</option>
                  ${options.map(option => `<option value="${option.value}"${option.value === val ? ' selected' : ''}>${option.label}</option>`).join('')}
                </select>` : `<input ${controlAttrs}
                  type="${attrs.type}"
                  inputmode="${attrs.inputMode}"
                  autocomplete="off"
                  spellcheck="false"
                  ${contactNumber ? '' : `maxlength="${field.exactLength || field.maxLength}"`}
                  placeholder="${escapeHtml(field.placeholder)}"
                  value="${escapeHtml(val)}"
                />`}
              </div>
              <span
                id="vf-s${stepNum}-tick-${escapeHtml(field.id)}"
                class="vf-valid-tick"
                ${showValid ? '' : 'style="display:none"'}
              >${ICONS.checkSmall}</span>
            </div>
            ${contactNumber ? '<small>Phone numbers are shared with the reviewer.</small>' : ''}
            ${stepNum === 1 && field.id === 'internal_id' ? '' : `<div id="vf-s${stepNum}-err-${escapeHtml(field.id)}" class="vf-field-error" aria-live="polite">${escapeHtml(errorText)}</div>`}
          </div>
        `;
      })
      .join('');
  }

  function renderSummaryRows(fc: WidgetFormConfig): string {
    const rows: string[] = [];
    for (let sIdx = 0; sIdx < fc.steps.length; sIdx++) {
      const stepCfg = fc.steps[sIdx];
      const vals = getStepValues(sIdx + 1);
      for (const field of stepCfg.fields) {
        const val = vals[field.id]?.trim();
        if (!val) continue;
        rows.push(`
          <div class="vf-summary-row">
            <span class="vf-summary-key">${escapeHtml(field.label)}</span>
            <span class="vf-summary-val">${escapeHtml(val)}</span>
          </div>
        `);
      }
    }
    return rows.join('');
  }

  function renderStageBody(texts: Required<VeriFlowWidgetTexts>, fc: WidgetFormConfig): string {
    const closeHidden = isCloseHidden(fc);
    const stepNum = Math.max(1, Math.min(fc.steps.length, state.activeStep));
    const stepCfg = getStepConfigByNumber(fc, stepNum);

    if (state.stage === 'step_input') {
      const values = getStepValues(stepNum);
      const touched = getStepTouched(stepNum);
      const check = validateDynamicStepValues(stepCfg, values, fieldValidator(stepNum));
      const title =
        stepNum === 1
          ? (config.texts?.step1Title ?? stepCfg.title)
          : stepNum === 2 && fc.steps.length === 2
            ? (config.texts?.step2Title ?? stepCfg.title)
            : stepCfg.title;
      const desc =
        stepNum === 1
          ? (config.texts?.step1Description ?? stepCfg.description)
          : stepNum === 2 && fc.steps.length === 2
            ? (config.texts?.step2Description ?? stepCfg.description)
            : stepCfg.description;
      const btnText =
        stepNum === 1
          ? (config.texts?.step1Button ?? stepCfg.buttonText)
          : stepNum === 2 && fc.steps.length === 2
            ? (config.texts?.step2Button ?? stepCfg.buttonText)
            : stepCfg.buttonText;
      const submitId =
        stepNum === 1
          ? 'vf-step1-submit'
          : stepNum === 2
            ? 'vf-step2-submit'
            : `vf-step${stepNum}-submit`;

      return `
        <div class="vf-hero">
          ${stepNum === 1 ? '' : `<div class="vf-hero-icon">${ICONS.shieldCheck}</div>`}
          <h2 class="vf-title">${escapeHtml(title)}</h2>
          <p class="vf-desc">${escapeHtml(desc)}</p>
        </div>

        ${
          state.correctionReason
            ? `<div class="vf-alert" role="alert">${escapeHtml(state.correctionReason)}</div>`
            : ''
        }

        <div id="vf-s${stepNum}-form-error" class="vf-form-error" ${state.error ? '' : 'style="display:none"'}>${escapeHtml(state.error ?? '')}</div>

        <form id="vf-step-form" data-vf-active-step="${stepNum}" novalidate>
          <div class="vf-fields-stack">
            ${renderFieldListHtml(stepNum, stepCfg.fields, values, touched)}
          </div>

          <button
            id="${submitId}"
            data-vf-submit="true"
            class="vf-btn-primary"
            type="submit"
            ${!check.valid || state.submitting ? 'disabled' : ''}
          >
            ${state.submitting ? 'Submitting…' : escapeHtml(btnText)}
          </button>
        </form>
      `;
    }

    if (state.stage === 'step_waiting') {
      const waitTitle =
        stepNum === 1
          ? (config.texts?.step1WaitingTitle ?? stepCfg.waitingTitle)
          : stepNum === 2 && fc.steps.length === 2
            ? (config.texts?.step2WaitingTitle ?? stepCfg.waitingTitle)
            : stepCfg.waitingTitle;
      const waitDesc =
        stepNum === 1
          ? (config.texts?.step1WaitingDescription ?? stepCfg.waitingDescription)
          : stepNum === 2 && fc.steps.length === 2
            ? (config.texts?.step2WaitingDescription ?? stepCfg.waitingDescription)
            : stepCfg.waitingDescription;

      return `
        <div class="vf-hero">
          ${stepCfg.waitingIcon === 'upload' && stepCfg.waitingIconImage
            ? `<img class="vf-waiting-image" src="${escapeHtml(stepCfg.waitingIconImage)}" alt="">`
            : !stepCfg.waitingIcon || stepCfg.waitingIcon === 'spinner' || stepCfg.waitingIcon === 'upload'
            ? '<div class="vf-spinner" aria-hidden="true"></div>'
            : stepCfg.waitingIcon === 'none' ? '' : `<div class="vf-hero-icon" aria-hidden="true">${ICONS[stepCfg.waitingIcon]}</div>`}
          <h2 class="vf-title">${escapeHtml(waitTitle)}</h2>
          <p class="vf-desc">${escapeHtml(waitDesc)}</p>
        </div>

        ${
          closeHidden
            ? ''
            : `<button id="vf-cancel-btn" class="vf-btn-secondary" type="button">
                ${escapeHtml(stepCfg.waitingCancelText || texts.cancelButton)}
              </button>`
        }
      `;
    }

    if (state.stage === 'success') {
      const title = config.texts?.step3Title ?? fc.step3.title;
      const desc = config.texts?.step3Description ?? fc.step3.description;
      const btnText = config.texts?.step3Button ?? fc.step3.buttonText;
      const restartText = config.texts?.step3RestartButton ?? fc.step3.restartButtonText;

      return `
        <div class="vf-hero">
          <div class="vf-hero-icon is-success">${ICONS.successCircle}</div>
          <h2 class="vf-title">${escapeHtml(title)}</h2>
          <p class="vf-desc">${escapeHtml(desc)}</p>
        </div>

        ${usesInternalReview(fc) ? '' : `<div class="vf-summary-box">
          ${renderSummaryRows(fc)}
          <div class="vf-summary-row">
            <span class="vf-summary-key">Status</span>
            <span class="vf-summary-val is-success">SUCCESS</span>
          </div>
        </div>`}

        ${
          closeHidden
            ? `<button id="vf-restart-btn" class="vf-btn-primary" type="button">
                ${escapeHtml(restartText)}
              </button>`
            : `<button id="vf-done-btn" class="vf-btn-primary" type="button">
                ${escapeHtml(btnText)}
              </button>
              <button id="vf-restart-btn" class="vf-btn-secondary" type="button">
                ${escapeHtml(restartText)}
              </button>`
        }
      `;
    }

    const terminalTitle = state.status === 'REJECTED' && usesInternalReview(fc)
      ? 'Error' :
      state.status === 'EXPIRED'
        ? texts.terminalExpiredTitle
        : state.status === 'CANCELLED'
          ? texts.terminalCancelledTitle
          : texts.terminalRejectedTitle;

    return `
      <div class="vf-hero">
        <div class="vf-hero-icon is-error">${ICONS.alertCircle}</div>
        <h2 class="vf-title">${escapeHtml(terminalTitle)}</h2>
        <p class="vf-desc">${escapeHtml(state.correctionReason || 'This request is no longer active.')}</p>
      </div>

      <button id="vf-restart-btn" class="vf-btn-primary" type="button">
        ${escapeHtml(texts.terminalRetryButton)}
      </button>
    `;
  }

  function syncStepValidationUI(stepNum: number): void {
    if (!shadowRoot) return;
    const fc = getActiveFormConfig();
    const stepCfg = getStepConfigByNumber(fc, stepNum);
    const values = getStepValues(stepNum);
    const touchedMap = getStepTouched(stepNum);
    const validateField = fieldValidator(stepNum);
    const stepCheck = validateDynamicStepValues(stepCfg, values, validateField);

    for (const field of stepCfg.fields) {
      const val = values[field.id] ?? '';
      const check = validateField(field, val);
      const touched = Boolean(touchedMap[field.id]);
      const showError = Boolean(touched && (val.length > 0 || field.required) && !check.valid);
      const showValid = Boolean(check.valid && (val.length > 0 || (!field.required && touched)));

      const boxId = `vf-s${stepNum}-box-${field.id}`;
      const boxes = (field.rule === 'month_year' ? [`${boxId}-month`, `${boxId}-year`] : [boxId])
        .map(id => shadowRoot!.getElementById(id));
      const tick = shadowRoot.getElementById(`vf-s${stepNum}-tick-${field.id}`);
      const errEl = shadowRoot.getElementById(`vf-s${stepNum}-err-${field.id}`);
      const inputElements = shadowRoot.querySelectorAll(
        `[data-vf-step="${stepNum}"][data-vf-field="${field.id}"]`
      );

      for (const box of boxes) {
        if (box) box.className = `vf-field-box ${showError ? 'is-error' : showValid ? 'is-valid' : ''}`;
      }
      if (tick) {
        tick.style.display = showValid ? 'inline-flex' : 'none';
      }
      if (errEl) {
        errEl.textContent = showError ? check.error ?? '' : '';
      }
      for (const inputEl of inputElements) {
        inputEl.setAttribute('aria-invalid', showError ? 'true' : 'false');
      }
    }

    const formErr = shadowRoot.getElementById(`vf-s${stepNum}-form-error`);
    if (formErr) {
      formErr.textContent = state.error ?? '';
      formErr.style.display = state.error ? 'block' : 'none';
    }

    const submitBtn = shadowRoot.querySelector('button[data-vf-submit="true"]') as HTMLButtonElement | null;
    if (submitBtn) {
      const defaultLabel =
        stepNum === 1
          ? config.texts?.step1Button ?? stepCfg.buttonText
          : stepNum === 2 && fc.steps.length === 2
            ? config.texts?.step2Button ?? stepCfg.buttonText
            : stepCfg.buttonText;
      submitBtn.disabled = !stepCheck.valid || state.submitting;
      submitBtn.textContent = state.submitting ? 'Submitting…' : defaultLabel;
    }
  }

  function wireShellListeners(): void {
    if (!shadowRoot) return;
    const closeBtn = shadowRoot.getElementById('vf-close-btn');
    closeBtn?.addEventListener('click', () => {
      if (!isCloseHidden(getActiveFormConfig())) {
        close();
      }
    });

    const backdrop = shadowRoot.getElementById('vf-backdrop');
    backdrop?.addEventListener('click', (e) => {
      if (
        e.target === backdrop &&
        config.closeOnBackdropClick !== false &&
        !isCloseHidden(getActiveFormConfig())
      ) {
        close();
      }
    });
  }

  function wireStageListeners(): void {
    if (!shadowRoot) return;

    const inputs = shadowRoot.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-vf-field]');
    inputs.forEach((input) => {
      const stepNum = Math.max(1, Number(input.getAttribute('data-vf-step')) || 1);
      const fieldId = input.getAttribute('data-vf-field') || '';
      if (!fieldId) return;

      input.addEventListener(input.tagName === 'SELECT' ? 'change' : 'input', () => {
        let value = input.value;
        const datePart = input.getAttribute('data-vf-date-part');
        if (datePart) {
          const parts = (state.stepValues[stepNum]?.[fieldId] ?? '').split('/');
          parts[datePart === 'month' ? 0 : 1] = input.value;
          value = parts[0] || parts[1] ? `${parts[0] ?? ''}/${parts[1] ?? ''}` : '';
        }
        state.stepValues[stepNum] = { ...(state.stepValues[stepNum] ?? {}), [fieldId]: value };
        const editingInternalId = stepNum === 1 && fieldId === 'internal_id';
        state.stepTouched[stepNum] = { ...(state.stepTouched[stepNum] ?? {}), [fieldId]: !editingInternalId || input.value.length >= 16 };
        state.error = null;
        syncStepValidationUI(stepNum);
      });
      if (stepNum === 1 && fieldId === 'internal_id') {
        input.addEventListener('blur', () => {
          state.stepTouched[stepNum] = { ...getStepTouched(stepNum), [fieldId]: input.value.length > 0 };
          syncStepValidationUI(stepNum);
        });
      }
    });

    const stepForm = shadowRoot.getElementById('vf-step-form');
    stepForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      void submitActiveStep();
    });

    const cancelBtn = shadowRoot.getElementById('vf-cancel-btn');
    cancelBtn?.addEventListener('click', () => {
      void cancelSession();
    });

    const doneBtn = shadowRoot.getElementById('vf-done-btn');
    doneBtn?.addEventListener('click', () => {
      close();
    });

    const restartBtn = shadowRoot.getElementById('vf-restart-btn');
    restartBtn?.addEventListener('click', () => {
      resetFlowState();
      render();
    });
  }

  function formatStepCounterLabel(
    template: string,
    step: number,
    totalSegments: number
  ): string {
    if (template.includes('{total}')) {
      return template.replace('{step}', String(step)).replace('{total}', String(totalSegments));
    }
    if (template === 'Step {step} of {total}') {
      return `Step ${step} of ${totalSegments}`;
    }
    return template.replace('{step}', String(step));
  }

  function renderProgressSegmentsHtml(totalSegments: number, activeStepNum: number): string {
    const items: string[] = [];
    for (let i = 1; i <= totalSegments; i++) {
      items.push(`<div class="vf-progress-seg ${activeStepNum >= i ? 'is-active' : ''}"></div>`);
    }
    return items.join('');
  }

  function render(): void {
    if (!shadowRoot || !isModalOpen) return;
    const prefersDark =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const theme = buildWidgetThemeTokens(config, prefersDark);
    const texts = mergeWidgetTexts(config.texts);
    const fc = getActiveFormConfig();
    const totalSegments = Math.max(2, fc.steps.length + 1);
    const step = currentStepDisplayNumber(fc);
    const stepLabel = formatStepCounterLabel(texts.stepCounter, step, totalSegments);
    const closeHidden = isCloseHidden(fc);
    const brandName = (config.brandName?.trim() || fc.brandName || 'Kraven').replace(/^VeriFlow$/, 'Kraven');
    const logoUrl = sanitizeImageUrl(config.logoUrl);
    const footer = state.stage === 'step_waiting' ? '' : `
      ${ICONS.lock}
      <span>${escapeHtml(texts.securityLabel)}</span>
      <span aria-hidden="true">·</span>
      <span class="vf-brand">
        ${logoUrl ? `<img class="vf-brand-logo" src="${escapeHtml(logoUrl)}" alt="${escapeHtml(brandName)}" />` : ''}
        <span>${escapeHtml(brandName)}</span>
      </span>`;

    const styleKey = JSON.stringify({
      theme,
      brandName,
      logoUrl,
      closeHidden,
      totalSegments,
      closeLabel: texts.closeAriaLabel,
      sec: texts.securityLabel,
      waiting: state.stage === 'step_waiting',
    });
    let backdrop = shadowRoot.getElementById('vf-backdrop');

    if (!backdrop) {
      shadowRoot.innerHTML = `
        <style id="vf-style">${buildShadowStyles(theme)}</style>
        <div id="vf-backdrop" class="vf-backdrop" role="presentation">
          <div
            id="vf-modal"
            class="vf-modal"
            role="dialog"
            aria-modal="true"
            aria-label="${escapeHtml(brandName)}"
            tabindex="-1"
          >
            <div>
              <div class="vf-top-row">
                <span id="vf-step-label" class="vf-step-label">${escapeHtml(stepLabel)}</span>
                ${
                  closeHidden
                    ? ''
                    : `<button
                        id="vf-close-btn"
                        class="vf-close-btn"
                        type="button"
                        aria-label="${escapeHtml(texts.closeAriaLabel)}"
                      >
                        ${ICONS.close}
                      </button>`
                }
              </div>

              <div
                id="vf-progress"
                class="vf-progress"
                style="--vf-segments:${totalSegments}"
                aria-hidden="true"
              >
                ${renderProgressSegmentsHtml(totalSegments, step)}
              </div>
            </div>

            <div id="vf-body" class="vf-body">
              ${renderStageBody(texts, fc)}
            </div>

            <div id="vf-footer" class="vf-footer">${footer}</div>
          </div>
        </div>
      `;
      lastStyleKey = styleKey;
      lastRenderedKey = `${state.stage}:${state.activeStep}`;
      wireShellListeners();
      wireStageListeners();

      backdrop = shadowRoot.getElementById('vf-backdrop');
      if (backdrop) {
        void backdrop.offsetWidth;
        requestAnimationFrame(() => {
          backdrop?.classList.add('is-visible');
        });
      }
      return;
    }

    if (!backdrop.classList.contains('is-visible')) {
      requestAnimationFrame(() => {
        backdrop?.classList.add('is-visible');
      });
    }

    if (styleKey !== lastStyleKey) {
      const styleEl = shadowRoot.getElementById('vf-style');
      if (styleEl) {
        styleEl.textContent = buildShadowStyles(theme);
      }
      const modalEl = shadowRoot.getElementById('vf-modal');
      modalEl?.setAttribute('aria-label', brandName);

      const topRow = shadowRoot.querySelector('.vf-top-row');
      if (topRow) {
        const existingClose = shadowRoot.getElementById('vf-close-btn');
        if (closeHidden && existingClose) {
          existingClose.remove();
        } else if (!closeHidden && !existingClose) {
          topRow.insertAdjacentHTML(
            'beforeend',
            `<button
              id="vf-close-btn"
              class="vf-close-btn"
              type="button"
              aria-label="${escapeHtml(texts.closeAriaLabel)}"
            >${ICONS.close}</button>`
          );
          shadowRoot.getElementById('vf-close-btn')?.addEventListener('click', () => {
            if (!isCloseHidden(getActiveFormConfig())) {
              close();
            }
          });
        } else if (existingClose) {
          existingClose.setAttribute('aria-label', texts.closeAriaLabel);
        }
      }

      const progressEl = shadowRoot.getElementById('vf-progress');
      if (progressEl) {
        progressEl.style.setProperty('--vf-segments', String(totalSegments));
        progressEl.innerHTML = renderProgressSegmentsHtml(totalSegments, step);
      }

      const footerEl = shadowRoot.getElementById('vf-footer');
      if (footerEl) {
        footerEl.innerHTML = footer;
      }
      lastStyleKey = styleKey;
    }

    const stepLabelEl = shadowRoot.getElementById('vf-step-label');
    if (stepLabelEl) {
      stepLabelEl.textContent = stepLabel;
    }

    const segs = shadowRoot.querySelectorAll('#vf-progress .vf-progress-seg');
    segs.forEach((seg, idx) => {
      seg.classList.toggle('is-active', step >= idx + 1);
    });

    const bodyEl = shadowRoot.getElementById('vf-body');
    if (bodyEl) {
      const renderKey = `${state.stage}:${state.activeStep}`;
      const stageChanged = lastRenderedKey !== renderKey;
      bodyEl.classList.remove('is-animating');
      bodyEl.innerHTML = renderStageBody(texts, fc);
      if (stageChanged) {
        void bodyEl.offsetWidth;
        bodyEl.classList.add('is-animating');
      }
      lastRenderedKey = renderKey;
      wireStageListeners();
    }
  }

  function handleKeyDown(e: KeyboardEvent): void {
    if (!isModalOpen) return;
    if (
      e.key === 'Escape' &&
      config.closeOnEscape !== false &&
      !isCloseHidden(getActiveFormConfig())
    ) {
      e.preventDefault();
      close();
    }
  }

  function handleSystemThemeChange(): void {
    if (isModalOpen && config.theme === 'auto') {
      render();
    }
  }

  function ensureHostMounted(): void {
    if (hostEl && shadowRoot) return;
    hostEl = document.createElement('div');
    hostEl.setAttribute('data-veriflow-widget-host', 'true');
    shadowRoot = hostEl.attachShadow({ mode: 'open' });
    document.body.appendChild(hostEl);
  }

  // Handle initial autoOpen prop or preload live admin widget schema
  if (typeof window !== 'undefined') {
    applyAutoOpen();
    startConfigSync();
  }

  function open(initialReference?: string): void {
    if (typeof document === 'undefined') return;
    hasAutoOpened = true;
    if (autoOpenTimer !== null) {
      window.clearTimeout(autoOpenTimer);
      autoOpenTimer = null;
    }
    if (closeTimer !== null) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
    }
    if (typeof initialReference === 'string') {
      resetFlowState(initialReference);
    }
    ensureHostMounted();
    if (!isModalOpen) {
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
      previousOverflow = document.body.style.overflow;
      previousPaddingRight = document.body.style.paddingRight;
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`;
      }
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
      if (window.matchMedia) {
        mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        mediaQuery.addEventListener('change', handleSystemThemeChange);
      }
      isModalOpen = true;
      config.onOpen?.();
    }
    render();
    void refreshFormConfigFromServer();

    const activeInput = shadowRoot?.querySelector('input') as HTMLInputElement | null;
    if (activeInput) {
      activeInput.focus({ preventScroll: true });
    } else {
      const modal = shadowRoot?.getElementById('vf-modal');
      modal?.focus({ preventScroll: true });
    }
  }

  function close(): void {
    if (!isModalOpen) return;
    isModalOpen = false;
    window.removeEventListener('keydown', handleKeyDown);
    mediaQuery?.removeEventListener('change', handleSystemThemeChange);
    mediaQuery = null;

    const finishClose = () => {
      closeTimer = null;
      if (typeof document !== 'undefined') {
        document.body.style.overflow = previousOverflow;
        document.body.style.paddingRight = previousPaddingRight;
      }
      if (!isModalOpen && shadowRoot) {
        shadowRoot.innerHTML = '';
        lastRenderedKey = '';
        lastStyleKey = '';
      }
    };

    const backdrop = shadowRoot?.getElementById('vf-backdrop');
    if (backdrop) {
      backdrop.classList.remove('is-visible');
      closeTimer = window.setTimeout(finishClose, 180);
    } else {
      finishClose();
    }
    config.onClose?.();
  }

  function destroy(): void {
    stopConfigSync();
    if (autoOpenTimer !== null) {
      window.clearTimeout(autoOpenTimer);
      autoOpenTimer = null;
    }
    if (closeTimer !== null) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
    }
    isModalOpen = false;
    window.removeEventListener('keydown', handleKeyDown);
    mediaQuery?.removeEventListener('change', handleSystemThemeChange);
    mediaQuery = null;
    if (typeof document !== 'undefined') {
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
    }
    cleanupNetwork();
    if (hostEl && hostEl.parentNode) {
      hostEl.parentNode.removeChild(hostEl);
    }
    hostEl = null;
    shadowRoot = null;
  }

  function updateConfig(nextConfig: Partial<VeriFlowWidgetConfig>): void {
    const previousBase = getApiBase();
    const wasLive = config.transport !== 'local' && !config.formConfig;
    const prevKey = JSON.stringify({
      colors: config.colors ?? {},
      texts: config.texts ?? {},
      formConfig: config.formConfig ?? null,
      theme: config.theme ?? 'light',
      fontFamily: config.fontFamily ?? '',
      monoFontFamily: config.monoFontFamily ?? '',
      borderRadius: config.borderRadius ?? '',
      maxWidth: config.maxWidth ?? '',
      blurIntensity: config.blurIntensity ?? 8,
      hideClose: config.hideClose ?? null,
      brandName: config.brandName ?? '',
      logoUrl: config.logoUrl ?? '',
    });

    config = {
      ...config,
      ...nextConfig,
      colors: { ...(config.colors ?? {}), ...(nextConfig.colors ?? {}) },
      texts: { ...(config.texts ?? {}), ...(nextConfig.texts ?? {}) },
    };

    const nextKey = JSON.stringify({
      colors: config.colors ?? {},
      texts: config.texts ?? {},
      formConfig: config.formConfig ?? null,
      theme: config.theme ?? 'light',
      fontFamily: config.fontFamily ?? '',
      monoFontFamily: config.monoFontFamily ?? '',
      borderRadius: config.borderRadius ?? '',
      maxWidth: config.maxWidth ?? '',
      blurIntensity: config.blurIntensity ?? 8,
      hideClose: config.hideClose ?? null,
      brandName: config.brandName ?? '',
      logoUrl: config.logoUrl ?? '',
    });

    const isLive = config.transport !== 'local' && !config.formConfig;
    if (previousBase !== getApiBase() || wasLive !== isLive) {
      stopConfigSync();
      serverFormConfig = null;
      resetFlowState();
      startConfigSync();
    }
    applyAutoOpen();

    if (isModalOpen && prevKey !== nextKey) {
      render();
    }
  }

  return {
    open,
    close,
    destroy,
    updateConfig,
    isOpen: () => isModalOpen,
  };
}
