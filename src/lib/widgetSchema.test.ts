import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WIDGET_FORM_CONFIG,
  MONTH_YEAR_MONTHS,
  MONTH_YEAR_YEARS,
  getMonthYearOptions,
  getMonthYearRange,
  isSafeRegexPattern,
  sanitizeWidgetFormConfig,
  validateDynamicStepValues,
  validateSingleFieldValue,
  type WidgetFieldConfig,
} from './widgetSchema';

test('validateSingleFieldValue enforces digits, text, email, length and exactLength rules', () => {
  const digitsExact: WidgetFieldConfig = {
    id: 'pin_ref',
    label: 'Cod numeric',
    placeholder: '123456',
    required: true,
    rule: 'digits',
    minLength: 6,
    maxLength: 6,
    exactLength: 6,
  };
  assert.equal(validateSingleFieldValue(digitsExact, '123456').valid, true);
  assert.equal(validateSingleFieldValue(digitsExact, '12345').valid, false);
  assert.equal(validateSingleFieldValue(digitsExact, '12A456').valid, false);

  const textField: WidgetFieldConfig = {
    id: 'full_name',
    label: 'Nume solicitant',
    placeholder: 'Ion Popescu',
    required: true,
    rule: 'text',
    minLength: 3,
    maxLength: 40,
  };
  assert.equal(validateSingleFieldValue(textField, 'Ana Maria').valid, true);
  assert.equal(validateSingleFieldValue(textField, 'Ana123').valid, false);

  const emailField: WidgetFieldConfig = {
    id: 'contact',
    label: 'Email contact',
    placeholder: 'nume@domeniu.ro',
    required: true,
    rule: 'email',
    minLength: 5,
    maxLength: 60,
  };
  assert.equal(validateSingleFieldValue(emailField, 'user@exemplu.ro').valid, true);
  assert.equal(validateSingleFieldValue(emailField, 'invalid-email').valid, false);
});

test('long numeric inputs follow configured rules without a payment-card heuristic', () => {
  for (const id of ['notes', 'internal_confirmation', 'custom_field']) {
    for (const rule of ['any', 'digits', 'alphanumeric', 'regex'] as const) {
      const field: WidgetFieldConfig = { id, label: id, placeholder: '', required: true,
        rule, minLength: 1, maxLength: 64, pattern: rule === 'regex' ? '^\\d+$' : undefined };
      for (let length = 13; length <= 19; length++) {
        const value = '1'.repeat(length);
        assert.deepEqual(validateSingleFieldValue(field, value), { valid: true, normalized: value });
      }
    }
  }
  const field: WidgetFieldConfig = { id: 'notes', label: 'Notes', placeholder: '', required: true,
    rule: 'any', minLength: 1, maxLength: 64 };
  for (const value of ['0000 1234 5678 9012', '0000-1234-5678-9012']) {
    assert.deepEqual(validateSingleFieldValue(field, value), { valid: true, normalized: value });
  }
  const constrained = validateSingleFieldValue({ ...field, maxLength: 8 }, '0000123456789012');
  assert.equal(constrained.valid, false);
  assert.match(constrained.error ?? '', /at most 8/);
});

test('validateDynamicStepValues supports multiple custom inputs and produces ValidationResults', () => {
  const config = sanitizeWidgetFormConfig({
    ...DEFAULT_WIDGET_FORM_CONFIG,
    steps: [{
      ...DEFAULT_WIDGET_FORM_CONFIG.step1,
      fields: [
        {
          id: 'order_id',
          label: 'Număr comandă',
          placeholder: 'CMD-100',
          required: true,
          rule: 'alphanumeric',
          minLength: 4,
          maxLength: 16,
          uppercase: true,
        },
        {
          id: 'dept_code',
          label: 'Cod departament',
          placeholder: '042',
          required: true,
          rule: 'digits',
          minLength: 3,
          maxLength: 3,
          exactLength: 3,
        },
      ],
    }, DEFAULT_WIDGET_FORM_CONFIG.step2],
  });

  const ok = validateDynamicStepValues(config.step1, {
    order_id: 'cmd-99',
    dept_code: '042',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.normalizedValues.order_id, 'CMD-99');
  assert.equal(ok.validationResults.length, 2);

  const bad = validateDynamicStepValues(config.step1, {
    order_id: 'cmd-99',
    dept_code: '42',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.fieldErrors.dept_code);
});

test('isSafeRegexPattern rejects invalid or nested-quantifier regex patterns', () => {
  assert.equal(isSafeRegexPattern('^[A-Z]{2}-\\d{4}$'), true);
  assert.equal(isSafeRegexPattern('(a+)+$'), false);
  assert.equal(isSafeRegexPattern('[invalid'), false);
});

test('month and year fields preserve their type and accept exactly the displayed options', () => {
  const config = sanitizeWidgetFormConfig({ steps: [{ ...DEFAULT_WIDGET_FORM_CONFIG.step1, fields: [{
    id: 'selected_date', label: 'Month and year', rule: 'month_year', required: true,
    minLength: 1, maxLength: 3, exactLength: 3,
  }] }] });
  const field = config.step1.fields[0];
  assert.equal(field.rule, 'month_year');
  assert.equal(field.minLength, 7);
  assert.equal(field.maxLength, 7);
  assert.equal(field.exactLength, 7);
  assert.equal(field.yearStart, 2026);
  assert.equal(field.yearsAhead, 10);
  assert.deepEqual(MONTH_YEAR_MONTHS.map(option => option.value), Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')));
  assert.deepEqual(MONTH_YEAR_YEARS.map(option => option.value), Array.from({ length: 11 }, (_, i) => String(2026 + i)));
  for (const month of MONTH_YEAR_MONTHS) {
    for (const year of MONTH_YEAR_YEARS) {
      const value = `${month.value}/${year.value}`;
      assert.deepEqual(validateSingleFieldValue(field, value), { valid: true, normalized: value });
    }
  }
  for (const value of ['', '03/', '/2036', '00/2026', '13/2026', '01/2025', '12/2037', '1/2026', '01/26', '01/2026/extra']) {
    assert.equal(validateSingleFieldValue(field, value).valid, false, value);
  }
  assert.equal(validateSingleFieldValue({ ...field, required: false }, '').valid, true);
  assert.equal(validateSingleFieldValue({ ...field, required: false }, '03/').valid, false);
});

test('configured year ranges survive saving and drive the options and validation', () => {
  const config = sanitizeWidgetFormConfig({ steps: [{ ...DEFAULT_WIDGET_FORM_CONFIG.step1, fields: [{
    id: 'selected_date', label: 'Month and year', rule: 'month_year', required: true,
    yearStart: 2030, yearsAhead: 2,
  }] }] });
  const field = sanitizeWidgetFormConfig(JSON.parse(JSON.stringify(config))).step1.fields[0];
  assert.equal(field.yearStart, 2030);
  assert.equal(field.yearsAhead, 2);
  assert.deepEqual(getMonthYearOptions(field).map(option => option.value), ['2030', '2031', '2032']);
  assert.equal(validateSingleFieldValue(field, '01/2030').valid, true);
  assert.equal(validateSingleFieldValue(field, '12/2032').valid, true);
  for (const value of ['12/2029', '01/2033']) {
    assert.equal(validateSingleFieldValue(field, value).valid, false);
    assert.match(validateSingleFieldValue(field, value).error ?? '', /2030 to 2032/);
  }
  const singleYear = { ...field, yearsAhead: 0 };
  assert.equal(getMonthYearOptions(singleYear).length, 1);
  assert.equal(validateSingleFieldValue(singleYear, '01/2031').valid, false);
  assert.deepEqual(getMonthYearRange({ yearStart: NaN, yearsAhead: Infinity }), { yearStart: 2026, yearsAhead: 10 });
  assert.deepEqual(getMonthYearRange({ yearStart: 9998, yearsAhead: 10 }), { yearStart: 9998, yearsAhead: 1 });
});
