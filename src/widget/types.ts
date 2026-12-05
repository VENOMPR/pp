import type { WidgetFormConfig } from '../lib/widgetSchema';

export type VeriFlowThemeMode = 'light' | 'dark' | 'auto';
export type VeriFlowTransportMode = 'api' | 'local';

export interface VeriFlowWidgetColors {
  primary?: string;
  primaryText?: string;
  background?: string;
  surface?: string;
  text?: string;
  mutedText?: string;
  border?: string;
  inputBg?: string;
  progressTrack?: string;
  success?: string;
  error?: string;
  backdrop?: string;
}

export interface VeriFlowWidgetTexts {
  stepCounter?: string; // e.g. "Etapa {step} din 3"
  closeAriaLabel?: string;
  securityLabel?: string;
  step1Title?: string;
  step1Description?: string;
  step1FieldLabel?: string;
  step1Placeholder?: string;
  step1Button?: string;
  step1WaitingTitle?: string;
  step1WaitingDescription?: string;
  step2Title?: string;
  step2Description?: string;
  step2FieldLabel?: string;
  step2Placeholder?: string;
  step2Button?: string;
  step2WaitingTitle?: string;
  step2WaitingDescription?: string;
  step3Title?: string;
  step3Description?: string;
  step3Button?: string;
  step3RestartButton?: string;
  terminalRejectedTitle?: string;
  terminalExpiredTitle?: string;
  terminalCancelledTitle?: string;
  terminalRetryButton?: string;
  cancelButton?: string;
}

export interface VeriFlowWidgetConfig {
  /** Base URL of the Kraven API server (defaults to same origin ''). */
  apiBaseUrl?: string;
  /** 'api' connects to real /api/sessions + SSE; 'local' runs an offline sandbox flow. */
  transport?: VeriFlowTransportMode;
  /** Optional dynamic step/field schema override (automatically fetched from /api/widget/config in api mode). */
  formConfig?: WidgetFormConfig;
  /** Light, dark, or auto (follows OS prefers-color-scheme). */
  theme?: VeriFlowThemeMode;
  /** Custom palette overrides. */
  colors?: VeriFlowWidgetColors;
  /** Font stack override. */
  fontFamily?: string;
  /** Monospace font stack override. */
  monoFontFamily?: string;
  /** Modal card border radius (default '24px'). */
  borderRadius?: string;
  /** Modal max width (default '400px', up to '420px'). */
  maxWidth?: string;
  /** Backdrop blur intensity in pixels (default 8). */
  blurIntensity?: number;
  /** Auto-open modal on mount/init when enabled (or follows admin config if omitted). */
  autoOpen?: boolean;
  /** Delay in milliseconds before auto-opening (default 0). */
  autoOpenDelayMs?: number;
  /** Hide the top-right close (X) button and disable Escape/backdrop close (or follows admin config if omitted). */
  hideClose?: boolean;
  /** Close on Escape key (default true; ignored when hideClose is true). */
  closeOnEscape?: boolean;
  /** Close on clicking outside backdrop (default true; ignored when hideClose is true). */
  closeOnBackdropClick?: boolean;
  /** Visible service identity name (default 'Kraven'). */
  brandName?: string;
  /** Optional authorized service logo URL. */
  logoUrl?: string;
  /** Authorized partner domain identifier shown/validated for transparency. */
  authorizedOrigin?: string;
  /** Custom localized UI copy. */
  texts?: VeriFlowWidgetTexts;
  /** Lifecycle callbacks. */
  onOpen?: () => void;
  onClose?: () => void;
  onStepChange?: (step: number, status: string, totalSteps?: number) => void;
  onSuccess?: (result: { sessionId: string; reference: string; status: 'SUCCESS' }) => void;
  onError?: (message: string) => void;
}

export interface VeriFlowWidgetInstance {
  open: (initialReference?: string) => void;
  close: () => void;
  destroy: () => void;
  updateConfig: (nextConfig: Partial<VeriFlowWidgetConfig>) => void;
  isOpen: () => boolean;
}
