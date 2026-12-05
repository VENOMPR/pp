import { z } from 'zod';
import { isValidLuhn16, sanitizeDigits, validateMonthYear } from './luhn';

export const additionalInfoSchema = z.object({
  identifier: z
    .string()
    .transform((val) => sanitizeDigits(val, 32))
    .refine((val) => isValidLuhn16(val), {
      message: 'Enter a valid 16-digit identifier that passes the Luhn check.',
    }),
  expiryDate: z
    .string()
    .trim()
    .superRefine((val, ctx) => {
      const result = validateMonthYear(val);
      if (!result.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: result.error ?? 'Enter a valid date in MM/YY format.',
        });
      }
    }),
});

export const verificationSubmitSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Enter a confirmation reference.')
    .max(32, 'Use no more than 32 characters for the confirmation reference.'),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(8, 'Use at least 8 characters for the password.'),
});

export const adminBootstrapSchema = z.object({
  name: z.string().trim().min(2, 'Use at least 2 characters for the name.').max(80),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z
    .string()
    .min(10, 'Use at least 10 characters for the initial password.')
    .max(128),
});

export const adminActionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT', 'REQUEST_CORRECTION', 'CANCEL_SESSION']),
  note: z.string().trim().max(300).optional(),
});

export const settingsUpdateSchema = z.object({
  sessionExpirationMinutes: z.number().int().min(5).max(1440),
  verificationExpirationSeconds: z.number().int().min(30).max(1800),
  maxVerificationAttempts: z.number().int().min(1).max(10),
  autoCleanupEnabled: z.boolean(),
  rateLimitPerMinute: z.number().int().min(10).max(1000),
});

export const adminCreateUserSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(10).max(128),
  role: z.enum(['SUPER_ADMIN', 'REVIEWER', 'AUDITOR']),
});
