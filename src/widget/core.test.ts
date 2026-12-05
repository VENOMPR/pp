import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidLuhn16 } from '../lib/luhn';
import {
  buildNonCardTransportEnvelope,
  buildWidgetThemeTokens,
  validateNonSensitiveConfirmation,
  validateNonSensitiveReference,
} from './core';

test('widget references accept long numbers while enforcing format and length', () => {
  assert.equal(validateNonSensitiveReference('0000123456789012').valid, true);
  assert.equal(validateNonSensitiveReference('0000-1234-5678-9012').valid, true);
  assert.equal(validateNonSensitiveReference('invalid reference!').valid, false);
  assert.equal(validateNonSensitiveReference('1'.repeat(25)).valid, false);

  const validRef = validateNonSensitiveReference('ref-00001234');
  assert.equal(validRef.valid, true);
  assert.equal(validRef.normalized, 'REF-00001234');
});

test('widget Stage 2 confirmation accepts long numbers and enforces length', () => {
  assert.equal(validateNonSensitiveConfirmation('0000123456789012').valid, true);
  assert.equal(validateNonSensitiveConfirmation('0000 1234 5678 9012').valid, true);
  assert.equal(validateNonSensitiveConfirmation('CONF-2026-OK').valid, true);
  assert.equal(validateNonSensitiveConfirmation('1').valid, false);
  assert.equal(validateNonSensitiveConfirmation('1'.repeat(33)).valid, false);
});

test('non-card transport envelope generates valid Luhn-16 with 9900 non-card prefix', () => {
  const env = buildNonCardTransportEnvelope('REF-00001234');
  assert.equal(env.identifier.startsWith('9900'), true);
  assert.equal(isValidLuhn16(env.identifier), true);
  assert.equal(env.expiryDate, '12/29');
});

test('widget theme tokens support light, dark, auto modes and custom overrides', () => {
  const light = buildWidgetThemeTokens({ theme: 'light' });
  assert.equal(light.maxWidth, '400px');
  assert.equal(light.borderRadius, '24px');
  assert.equal(light.blurIntensity, 8);
  assert.equal(light.colors.background, '#ffffff');

  const autoDark = buildWidgetThemeTokens({ theme: 'auto', blurIntensity: 12 }, true);
  assert.equal(autoDark.isDark, true);
  assert.equal(autoDark.blurIntensity, 12);
  assert.equal(autoDark.colors.background, '#111214');
});
