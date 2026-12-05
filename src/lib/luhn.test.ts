import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatIdentifierGroups,
  formatMonthYear,
  isValidLuhn16,
  isValidReferenceCode3,
  maskIdentifier16,
  sanitizeDigits,
  validateMonthYear,
} from './luhn';

test('sanitizeDigits strips non-digits and clamps length', () => {
  assert.equal(sanitizeDigits('4532-0151-abcd-1283-0366', 16), '4532015112830366');
  assert.equal(sanitizeDigits('12345', 3), '123');
});

test('formatIdentifierGroups formats 16 digits in groups of 4', () => {
  assert.equal(formatIdentifierGroups('4532015112830366'), '4532 0151 1283 0366');
  assert.equal(formatIdentifierGroups('453201'), '4532 01');
});

test('isValidLuhn16 validates checksum and rejects invalid sequences', () => {
  assert.equal(isValidLuhn16('4532015112830366'), true);
  assert.equal(isValidLuhn16('4532 0151 1283 0366'), true);
  assert.equal(isValidLuhn16('4532015112830367'), false);
  assert.equal(isValidLuhn16('0000000000000000'), false);
  assert.equal(isValidLuhn16('453201511283036'), false);
});

test('maskIdentifier16 keeps only first 4 and last 4 digits', () => {
  assert.equal(maskIdentifier16('4532015112830366'), '4532 •••• •••• 0366');
});

test('isValidReferenceCode3 requires exactly 3 numeric digits', () => {
  assert.equal(isValidReferenceCode3('742'), true);
  assert.equal(isValidReferenceCode3('007'), true);
  assert.equal(isValidReferenceCode3('74'), false);
  assert.equal(isValidReferenceCode3('74a'), false);
});

test('formatMonthYear and validateMonthYear enforce LL/AA and future/current dates', () => {
  assert.equal(formatMonthYear('1228'), '12/28');
  const ref = new Date(2026, 11, 2); // Dec 2026
  assert.equal(validateMonthYear('12/26', ref).valid, true);
  assert.equal(validateMonthYear('01/27', ref).valid, true);
  assert.equal(validateMonthYear('11/26', ref).valid, false);
  assert.equal(validateMonthYear('13/28', ref).valid, false);
  assert.equal(validateMonthYear('00/28', ref).valid, false);
});
