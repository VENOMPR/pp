import { validateMonthYear } from './luhn';

export type WidgetContentRule =
  | 'any'
  | 'text'
  | 'digits'
  | 'alphanumeric'
  | 'email'
  | 'date_mmyy'
  | 'month_year'
  | 'regex';

export interface WidgetFieldConfig {
  id: string;
  label: string;
  placeholder: string;
  required: boolean;
  rule: WidgetContentRule;
  minLength: number;
  maxLength: number;
  exactLength?: number | null;
  uppercase?: boolean;
  pattern?: string;
  errorMessage?: string;
  yearStart?: number;
  yearsAhead?: number;
}

export const MAX_WAITING_ICON_BYTES = 128 * 1024;
export const WAITING_ICONS = ['spinner', 'clipboardCheck', 'shieldCheck', 'none', 'upload'] as const;

export function isWaitingIconImage(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > Math.ceil(MAX_WAITING_ICON_BYTES / 3) * 4 + 30) return false;
  const match = /^data:image\/(png|svg\+xml);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return false;
  const data = match[2];
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  return data.length % 4 === 0 && data.length / 4 * 3 - padding <= MAX_WAITING_ICON_BYTES;
}

export interface WidgetStepConfig {
  title: string;
  description: string;
  buttonText: string;
  waitingTitle: string;
  waitingDescription: string;
  waitingIcon?: typeof WAITING_ICONS[number];
  waitingIconImage?: string;
  waitingCancelText?: string;
  fields: WidgetFieldConfig[];
}

export interface WidgetStep3Config {
  title: string;
  description: string;
  buttonText: string;
  restartButtonText: string;
}

export interface WidgetFormConfig {
  brandName: string;
  autoOpen?: boolean;
  autoOpenDelayMs?: number;
  hideClose?: boolean;
  steps: WidgetStepConfig[];
  step1: WidgetStepConfig;
  step2: WidgetStepConfig;
  step3: WidgetStep3Config;
  updatedAt?: string;
}

export const CONTENT_RULE_LABELS: Record<WidgetContentRule, string> = {
  any: 'General text (non-sensitive)',
  text: 'Letters only',
  digits: 'Digits only',
  alphanumeric: 'Letters, digits and hyphens',
  email: 'Email address',
  date_mmyy: 'Date (MM/YY)',
  month_year: 'Month and year (dropdowns)',
  regex: 'Regular expression',
};

export function getMonthYearRange(field: Pick<WidgetFieldConfig, 'yearStart' | 'yearsAhead'>) {
  const yearStart = Number.isFinite(field.yearStart)
    ? Math.max(1000, Math.min(9999, Math.floor(field.yearStart!))) : 2026;
  const yearsAhead = Number.isFinite(field.yearsAhead)
    ? Math.max(0, Math.min(9999 - yearStart, Math.floor(field.yearsAhead!)))
    : Math.min(10, 9999 - yearStart);
  return { yearStart, yearsAhead };
}

export function getMonthYearOptions(field: Pick<WidgetFieldConfig, 'yearStart' | 'yearsAhead'>) {
  const { yearStart, yearsAhead } = getMonthYearRange(field);
  return Array.from({ length: yearsAhead + 1 }, (_, index) => {
    const year = String(yearStart + index);
    return { value: year, label: year };
  });
}

export const MONTH_YEAR_YEARS = getMonthYearOptions({});

export const MONTH_YEAR_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
].map((label, index) => ({ value: String(index + 1).padStart(2, '0'), label }));

const DEFAULT_STEP_1: WidgetStepConfig = {
  title: 'Internal request',
  description: 'Give your request a name.',
  buttonText: 'Continue',
  waitingTitle: 'Review in progress',
  waitingDescription: 'Your request is being reviewed. This page will update automatically.',
  fields: [
    { id: 'request_name', label: 'Request name', placeholder: 'Office supplies', required: true, rule: 'text', minLength: 1, maxLength: 64 },
  ],
};

const DEFAULT_STEP_2: WidgetStepConfig = {
  title: 'Confirm your request',
  description: 'Enter the internal confirmation reference for this request.',
  buttonText: 'Submit confirmation',
  waitingTitle: 'Awaiting confirmation',
  waitingDescription: 'Your confirmation is being reviewed. This page will update automatically.',
  fields: [
    {
      id: 'internal_confirmation',
      label: 'Kraven confirmation code',
      placeholder: 'VF-…',
      required: true,
      rule: 'regex',
      pattern: '^VF-[A-F0-9]{16}$',
      minLength: 19,
      maxLength: 19,
      exactLength: 19,
      uppercase: true,
      errorMessage: '',
    },
  ],
};

export const DEFAULT_WIDGET_FORM_CONFIG: WidgetFormConfig = {
  brandName: 'Kraven',
  autoOpen: false,
  autoOpenDelayMs: 0,
  hideClose: false,
  steps: [DEFAULT_STEP_1, DEFAULT_STEP_2],
  step1: DEFAULT_STEP_1,
  step2: DEFAULT_STEP_2,
  step3: {
    title: 'Success',
    description: 'Your request has been reviewed and approved.',
    buttonText: 'Done',
    restartButtonText: 'Start another request',
  },
};

export function createDefaultStepConfig(stepNumber: number): WidgetStepConfig {
  if (stepNumber === 1) return structuredClone(DEFAULT_STEP_1);
  if (stepNumber === 2) return structuredClone(DEFAULT_STEP_2);
  return {
    title: `Review step ${stepNumber}`,
    description: 'Enter the non-sensitive information for this step.',
    buttonText: 'Continue',
    waitingTitle: `Reviewing step ${stepNumber}`,
    waitingDescription: 'Your details have been submitted for review.',
    fields: [
      {
        id: `camp_p${stepNumber}_1`,
        label: `Step ${stepNumber} details`,
        placeholder: 'Enter a value',
        required: true,
        rule: 'any',
        minLength: 2,
        maxLength: 32,
        exactLength: null,
        uppercase: false,
        errorMessage: '',
      },
    ],
  };
}

export function isSafeRegexPattern(pattern: string): boolean {
  if (!pattern || pattern.length > 80) return false;
  // Reject obvious nested quantifiers to prevent catastrophic backtracking
  if (/(\+|\*|\{)\s*\)(\+|\*|\{)/.test(pattern)) return false;
  try {
    new RegExp(pattern);
    return true;
  } catch {
    return false;
  }
}

function sanitizeFieldSlug(rawId: string, fallbackIndex: number): string {
  const cleaned = rawId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return cleaned || `field_${fallbackIndex + 1}`;
}

function normalizeFields(rawFields: unknown, fallback: WidgetFieldConfig[]): WidgetFieldConfig[] {
  if (!Array.isArray(rawFields) || rawFields.length === 0) {
    return fallback.map((f) => ({ ...f }));
  }

  const seenIds = new Set<string>();
  const normalized: WidgetFieldConfig[] = [];

  for (let i = 0; i < Math.min(rawFields.length, 4); i++) {
    const item = rawFields[i] as Partial<WidgetFieldConfig> | null;
    if (!item || typeof item !== 'object') continue;

    let id = sanitizeFieldSlug(typeof item.id === 'string' ? item.id : `camp_${i + 1}`, i);
    while (seenIds.has(id)) {
      id = `${id.slice(0, 28)}_${i + 1}`;
    }
    seenIds.add(id);

    const allowedRules: WidgetContentRule[] = [
      'any',
      'text',
      'digits',
      'alphanumeric',
      'email',
      'date_mmyy',
      'month_year',
      'regex',
    ];
    const rule: WidgetContentRule = allowedRules.includes(item.rule as WidgetContentRule)
      ? (item.rule as WidgetContentRule)
      : 'any';

    const minLength = Math.max(0, Math.min(64, Math.floor(Number(item.minLength ?? 1) || 0)));
    const rawMax = Math.floor(Number(item.maxLength ?? 32) || 32);
    const maxLength = Math.max(Math.max(1, minLength), Math.min(64, rawMax));
    const exactLenRaw =
      item.exactLength !== null && item.exactLength !== undefined && Number(item.exactLength) > 0
        ? Math.max(1, Math.min(64, Math.floor(Number(item.exactLength))))
        : null;

    const pattern =
      rule === 'regex' && typeof item.pattern === 'string' && isSafeRegexPattern(item.pattern.trim())
        ? item.pattern.trim()
        : undefined;

    normalized.push({
      id,
      label: (typeof item.label === 'string' ? item.label.trim() : '').slice(0, 60) || `Field ${i + 1}`,
      placeholder: (typeof item.placeholder === 'string' ? item.placeholder.trim() : '').slice(0, 80),
      required: item.required !== false,
      rule: rule === 'regex' && !pattern ? 'any' : rule,
      minLength: rule === 'month_year' ? 7 : exactLenRaw ? exactLenRaw : minLength,
      maxLength: rule === 'month_year' ? 7 : exactLenRaw ? exactLenRaw : maxLength,
      exactLength: rule === 'month_year' ? 7 : exactLenRaw,
      ...(rule === 'month_year' ? getMonthYearRange(item) : {}),
      uppercase: Boolean(item.uppercase),
      pattern,
      errorMessage:
        typeof item.errorMessage === 'string' ? item.errorMessage.trim().slice(0, 140) : '',
    });
  }

  return normalized.length > 0 ? normalized : fallback.map((f) => ({ ...f }));
}

function normalizeSingleStep(
  rawStep: unknown,
  fallbackStep: WidgetStepConfig
): WidgetStepConfig {
  const s = (rawStep && typeof rawStep === 'object' ? rawStep : {}) as Partial<WidgetStepConfig>;
  const waitingIconImage = isWaitingIconImage(s.waitingIconImage) ? s.waitingIconImage : undefined;
  return {
    title:
      (typeof s.title === 'string' ? s.title.trim() : '').slice(0, 80) || fallbackStep.title,
    description:
      (typeof s.description === 'string' ? s.description.trim() : '').slice(0, 180) ||
      fallbackStep.description,
    buttonText:
      (typeof s.buttonText === 'string' ? s.buttonText.trim() : '').slice(0, 40) ||
      fallbackStep.buttonText,
    waitingTitle:
      (typeof s.waitingTitle === 'string' ? s.waitingTitle.trim() : '').slice(0, 80) ||
      fallbackStep.waitingTitle,
    waitingDescription:
      (typeof s.waitingDescription === 'string' ? s.waitingDescription.trim() : '').slice(0, 180) ||
      fallbackStep.waitingDescription,
    waitingIcon: s.waitingIcon && WAITING_ICONS.includes(s.waitingIcon) && (s.waitingIcon !== 'upload' || waitingIconImage)
      ? s.waitingIcon : 'spinner',
    waitingIconImage,
    waitingCancelText: typeof s.waitingCancelText === 'string' ? s.waitingCancelText.trim().slice(0, 40) : '',
    fields: normalizeFields(s.fields, fallbackStep.fields),
  };
}

export function sanitizeWidgetFormConfig(input: unknown): WidgetFormConfig {
  if (!input || typeof input !== 'object') {
    return structuredClone(DEFAULT_WIDGET_FORM_CONFIG);
  }
  const obj = input as Partial<WidgetFormConfig>;
  const s3 = (obj.step3 ?? {}) as Partial<WidgetStep3Config>;

  let normalizedSteps: WidgetStepConfig[];
  if (Array.isArray(obj.steps) && obj.steps.length > 0) {
    normalizedSteps = obj.steps
      .slice(0, 5)
      .map((rawStep, idx) => normalizeSingleStep(rawStep, createDefaultStepConfig(idx + 1)));
  } else {
    normalizedSteps = [
      normalizeSingleStep(obj.step1, DEFAULT_STEP_1),
      normalizeSingleStep(obj.step2, DEFAULT_STEP_2),
    ];
  }

  const rawDelay = Number(obj.autoOpenDelayMs ?? 0);
  const autoOpenDelayMs = Number.isFinite(rawDelay)
    ? Math.max(0, Math.min(10000, Math.floor(rawDelay)))
    : 0;
  const brandName = (typeof obj.brandName === 'string' ? obj.brandName.trim() : '').slice(0, 40);

  return {
    brandName: !brandName || brandName === 'VeriFlow' ? DEFAULT_WIDGET_FORM_CONFIG.brandName : brandName,
    autoOpen: Boolean(obj.autoOpen),
    autoOpenDelayMs,
    hideClose: Boolean(obj.hideClose),
    steps: normalizedSteps,
    step1: normalizedSteps[0],
    step2: normalizedSteps[1] ?? structuredClone(DEFAULT_STEP_2),
    step3: {
      title:
        (typeof s3.title === 'string' ? s3.title.trim() : '').slice(0, 80) ||
        DEFAULT_WIDGET_FORM_CONFIG.step3.title,
      description:
        (typeof s3.description === 'string' ? s3.description.trim() : '').slice(0, 180) ||
        DEFAULT_WIDGET_FORM_CONFIG.step3.description,
      buttonText:
        (typeof s3.buttonText === 'string' ? s3.buttonText.trim() : '').slice(0, 40) ||
        DEFAULT_WIDGET_FORM_CONFIG.step3.buttonText,
      restartButtonText:
        (typeof s3.restartButtonText === 'string' ? s3.restartButtonText.trim() : '').slice(0, 50) ||
        DEFAULT_WIDGET_FORM_CONFIG.step3.restartButtonText,
    },
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}

export function getStepConfigByNumber(
  config: WidgetFormConfig,
  stepNumber: number
): WidgetStepConfig {
  if (Array.isArray(config.steps) && config.steps.length > 0) {
    const idx = Math.max(0, Math.min(config.steps.length - 1, stepNumber - 1));
    return config.steps[idx];
  }
  return stepNumber <= 1 ? config.step1 : config.step2;
}

export function usesInternalReview(config: WidgetFormConfig) {
  return config.steps.some(step => step.fields.some(field => field.id === 'internal_id' || field.id === 'request_name'));
}

export function isRequestName(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 64 && /^\p{L}[\p{L}\p{M} -]*$/u.test(value);
}

export function validateSingleFieldValue(
  field: WidgetFieldConfig,
  rawValue: string
): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  let value = (rawValue ?? '').trim();
  if (field.uppercase) {
    value = value.toUpperCase();
  }

  if (!value) {
    if (field.required) {
      return {
        valid: false,
        normalized: '',
        error: field.errorMessage || `${field.label} is required.`,
      };
    }
    return { valid: true, normalized: '' };
  }

  if (field.rule === 'month_year') {
    const [month, year, extra] = value.split('/');
    const { yearStart, yearsAhead } = getMonthYearRange(field);
    const yearEnd = yearStart + yearsAhead;
    const valid = extra === undefined && MONTH_YEAR_MONTHS.some(option => option.value === month) &&
      /^\d{4}$/.test(year ?? '') && Number(year) >= yearStart && Number(year) <= yearEnd;
    return valid ? { valid: true, normalized: value } : {
      valid: false, normalized: value,
      error: field.errorMessage || `Select a month and a year from ${yearStart} to ${yearEnd}.`,
    };
  }

  if (field.id === 'request_name' && !isRequestName(value)) {
    return { valid: false, normalized: value, error: 'Use letters, spaces or hyphens for the request name.' };
  }
  if (field.id === 'internal_id' && !/^0000\d{12}$/.test(value)) {
    return { valid: false, normalized: value, error: 'Enter the 16-digit internal code issued by Kraven (starting with 0000).' };
  }
  if (field.exactLength && field.exactLength > 0) {
    if (value.length !== field.exactLength) {
      return {
        valid: false,
        normalized: value,
        error:
          field.errorMessage ||
          `${field.label} must contain exactly ${field.exactLength} characters.`,
      };
    }
  } else {
    if (value.length < field.minLength) {
      return {
        valid: false,
        normalized: value,
        error:
          field.errorMessage ||
          `Enter at least ${field.minLength} characters for ${field.label}.`,
      };
    }
    if (value.length > field.maxLength) {
      return {
        valid: false,
        normalized: value,
        error:
          field.errorMessage ||
          `Use at most ${field.maxLength} characters for ${field.label}.`,
      };
    }
  }

  switch (field.rule) {
    case 'digits':
      if (!/^\d+$/.test(value)) {
        return {
          valid: false,
          normalized: value,
          error: field.errorMessage || `Use only digits for ${field.label}.`,
        };
      }
      break;
    case 'text':
      if (field.id !== 'request_name' && !/^[A-Za-zăâîșțĂÂÎȘȚ\s-]+$/u.test(value)) {
        return {
          valid: false,
          normalized: value,
          error: field.errorMessage || `Use only letters for ${field.label}.`,
        };
      }
      break;
    case 'alphanumeric':
      if (!/^[A-Za-z0-9-]+$/.test(value)) {
        return {
          valid: false,
          normalized: value,
          error:
            field.errorMessage ||
            `Use only letters, digits and hyphens for ${field.label}.`,
        };
      }
      break;
    case 'email':
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
        return {
          valid: false,
          normalized: value,
          error: field.errorMessage || `Enter a valid email address for ${field.label}.`,
        };
      }
      break;
    case 'date_mmyy': {
      const dateCheck = validateMonthYear(value);
      if (!dateCheck.valid) {
        return {
          valid: false,
          normalized: value,
          error: field.errorMessage || dateCheck.error || 'Enter a valid date in MM/YY format.',
        };
      }
      break;
    }
    case 'regex':
      if (field.pattern && isSafeRegexPattern(field.pattern)) {
        const re = new RegExp(field.pattern);
        if (!re.test(value)) {
          return {
            valid: false,
            normalized: value,
            error:
              field.errorMessage ||
              `Check the required format for ${field.label}.`,
          };
        }
      }
      break;
    case 'any':
    default:
      break;
  }

  return { valid: true, normalized: value };
}

export function validateDynamicStepValues(
  stepConfig: WidgetStepConfig,
  rawValues: Record<string, string>,
  validateField = validateSingleFieldValue
): {
  valid: boolean;
  normalizedValues: Record<string, string>;
  fieldErrors: Record<string, string | undefined>;
  validationResults: Array<{ ruleName: string; passed: boolean; summary: string }>;
} {
  const normalizedValues: Record<string, string> = {};
  const fieldErrors: Record<string, string | undefined> = {};
  const validationResults: Array<{ ruleName: string; passed: boolean; summary: string }> = [];
  let allValid = true;

  for (const field of stepConfig.fields) {
    const raw = typeof rawValues?.[field.id] === 'string' ? rawValues[field.id] : '';
    const check = validateField(field, raw);
    normalizedValues[field.id] = check.normalized;
    if (!check.valid) {
      allValid = false;
      fieldErrors[field.id] = check.error;
    }
    if (check.normalized || field.required) {
      const ruleTag = `FIELD_${field.id.toUpperCase()}_${field.rule.toUpperCase()}`;
      validationResults.push({
        ruleName: ruleTag.slice(0, 48),
        passed: check.valid,
        summary: check.valid
          ? `${field.label} passed the ${field.rule} rule (${field.exactLength ? `exactly ${field.exactLength}` : `${field.minLength}-${field.maxLength}`} characters).`
          : check.error || `Validation failed for ${field.label}.`,
      });
    }
  }

  return {
    valid: allValid,
    normalizedValues,
    fieldErrors,
    validationResults,
  };
}
