/**
 * Pure validation, formatting, and masking utilities for demonstrative 16-digit identifiers,
 * 3-digit non-sensitive reference codes, and MM/YY (LL/AA) dates.
 */

export function sanitizeDigits(input: string, maxLength = 16): string {
  return input.replace(/\D/g, '').slice(0, maxLength);
}

export function formatIdentifierGroups(input: string): string {
  const digits = sanitizeDigits(input, 16);
  const groups = digits.match(/.{1,4}/g);
  return groups ? groups.join(' ') : '';
}

export function formatMonthYear(input: string): string {
  const digits = sanitizeDigits(input, 4);
  if (digits.length <= 2) {
    return digits;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}`;
}

/**
 * Standard Luhn checksum validation for 16-digit demonstrative identifiers.
 * Rejects all-zero sequences and non-16-digit strings.
 */
export function isValidLuhn16(rawInput: string): boolean {
  const digits = sanitizeDigits(rawInput, 32);
  if (!/^\d{16}$/.test(digits)) {
    return false;
  }
  if (/^0{16}$/.test(digits)) {
    return false;
  }

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

/**
 * Generates a non-reversible masked representation for storage and admin display.
 * Never retains middle digits or full identifier.
 */
export function maskIdentifier16(rawInput: string): string {
  const digits = sanitizeDigits(rawInput, 16);
  if (digits.length !== 16) {
    return '•••• •••• •••• ••••';
  }
  return `${digits.slice(0, 4)} •••• •••• ${digits.slice(12, 16)}`;
}

export function isValidReferenceCode3(rawInput: string): boolean {
  return /^\d{3}$/.test(rawInput.trim());
}

export interface MonthYearValidationResult {
  valid: boolean;
  error?: string;
  month?: number;
  year?: number;
}

/**
 * Validates LL/AA (MM/YY) date format and checks that it is not expired relative to referenceDate.
 */
export function validateMonthYear(
  rawInput: string,
  referenceDate: Date = new Date()
): MonthYearValidationResult {
  const trimmed = rawInput.trim();
  const match = /^(\d{2})\/(\d{2})$/.exec(trimmed);
  if (!match) {
    return {
      valid: false,
      error: 'Enter a date in MM/YY format, for example 12/28.',
    };
  }

  const month = Number(match[1]);
  const shortYear = Number(match[2]);
  const fullYear = 2000 + shortYear;

  if (month < 1 || month > 12) {
    return {
      valid: false,
      error: 'Enter a month between 01 and 12.',
    };
  }

  const currentYear = referenceDate.getFullYear();
  const currentMonth = referenceDate.getMonth() + 1;

  if (fullYear < currentYear || (fullYear === currentYear && month < currentMonth)) {
    return {
      valid: false,
      error: 'Choose the current month or a future month.',
    };
  }

  if (fullYear > currentYear + 20) {
    return {
      valid: false,
      error: 'Choose a year within the next 20 years.',
    };
  }

  return {
    valid: true,
    month,
    year: fullYear,
  };
}
