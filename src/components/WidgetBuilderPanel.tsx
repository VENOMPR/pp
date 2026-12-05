import React, { useEffect, useState } from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Divider,
  Dropdown,
  Input,
  InputNumber,
  Select,
  Space,
  Switch,
  Tabs,
  Tag,
} from 'antd';
import {
  ArrowDownOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  ArrowUpOutlined,
  CloseOutlined,
  DeleteOutlined,
  EyeOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { apiRequest } from '../lib/api';
import {
  CONTENT_RULE_LABELS,
  createDefaultStepConfig,
  DEFAULT_WIDGET_FORM_CONFIG,
  getMonthYearRange,
  isSafeRegexPattern,
  MAX_WAITING_ICON_BYTES,
  sanitizeWidgetFormConfig,
  type WidgetContentRule,
  type WidgetFieldConfig,
  type WidgetFormConfig,
  type WidgetStepConfig,
} from '../lib/widgetSchema';
import { VeriFlowModalWidget } from '../widget/VeriFlowModalWidget';

interface WidgetBuilderPanelProps {
  isSuperAdmin: boolean;
}

function createBlankField(stepIndex: number, fieldIndex: number): WidgetFieldConfig {
  return {
    id: `camp_p${stepIndex + 1}_${Date.now().toString(36).slice(-4)}_${fieldIndex + 1}`,
    label: `Additional field ${fieldIndex + 1}`,
    placeholder: 'Enter a value',
    required: true,
    rule: 'alphanumeric',
    minLength: 2,
    maxLength: 32,
    exactLength: null,
    uppercase: false,
    pattern: '',
    errorMessage: '',
  };
}

export function WidgetBuilderPanel({ isSuperAdmin }: WidgetBuilderPanelProps) {
  const { notification } = AntdApp.useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [readingIcon, setReadingIcon] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('step-0');
  const [config, setConfig] = useState<WidgetFormConfig>(() =>
    structuredClone(DEFAULT_WIDGET_FORM_CONFIG)
  );

  useEffect(() => {
    setLoading(true);
    apiRequest<{ config: WidgetFormConfig }>('/api/admin/widget-config')
      .then((res) => {
        if (res.config) {
          setConfig(sanitizeWidgetFormConfig(res.config));
        }
      })
      .catch((err) => {
        notification.error({
          title: 'Could not load the widget configuration',
          description: err instanceof Error ? err.message : 'Network error.',
        });
      })
      .finally(() => {
        setLoading(false);
      });
  }, [notification]);

  const addStep = () => {
    setConfig((prev) => {
      if (prev.steps.length >= 5) return prev;
      const nextSteps = [...prev.steps, createDefaultStepConfig(prev.steps.length + 1)];
      setActiveTab(`step-${nextSteps.length - 1}`);
      return {
        ...prev,
        steps: nextSteps,
        step1: nextSteps[0],
        step2: nextSteps[1] ?? prev.step2,
      };
    });
  };

  const removeStep = (stepIdx: number) => {
    setConfig((prev) => {
      if (prev.steps.length <= 1) return prev;
      const nextSteps = prev.steps.filter((_, i) => i !== stepIdx);
      const nextActiveIdx = Math.max(0, Math.min(stepIdx, nextSteps.length - 1));
      setActiveTab(`step-${nextActiveIdx}`);
      return {
        ...prev,
        steps: nextSteps,
        step1: nextSteps[0],
        step2: nextSteps[1] ?? prev.step2,
      };
    });
  };

  const moveStep = (stepIdx: number, dir: -1 | 1) => {
    setConfig((prev) => {
      const target = stepIdx + dir;
      if (target < 0 || target >= prev.steps.length) return prev;
      const nextSteps = [...prev.steps];
      const [moved] = nextSteps.splice(stepIdx, 1);
      nextSteps.splice(target, 0, moved);
      setActiveTab(`step-${target}`);
      return {
        ...prev,
        steps: nextSteps,
        step1: nextSteps[0],
        step2: nextSteps[1] ?? prev.step2,
      };
    });
  };

  const updateStepMeta = (
    stepIdx: number,
    patch: Partial<Omit<WidgetStepConfig, 'fields'>>
  ) => {
    setConfig((prev) => {
      const nextSteps = prev.steps.map((s, idx) => (idx === stepIdx ? { ...s, ...patch } : s));
      return {
        ...prev,
        steps: nextSteps,
        step1: nextSteps[0],
        step2: nextSteps[1] ?? prev.step2,
      };
    });
  };

  const uploadWaitingIcon = async (step: WidgetStepConfig, file: File) => {
    setReadingIcon(true);
    try {
      if (!file.size || file.size > MAX_WAITING_ICON_BYTES) throw new Error('Choose a file up to 128 KB.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const isPng = [137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte);
      if (!isPng) {
        const svg = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'image/svg+xml');
        if (svg.documentElement.localName !== 'svg' || svg.documentElement.namespaceURI !== 'http://www.w3.org/2000/svg') {
          throw new Error('Choose a valid PNG or SVG image.');
        }
      }
      const type = isPng ? 'image/png' : 'image/svg+xml';
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('The image could not be read.'));
        reader.readAsDataURL(new Blob([bytes], { type }));
      });
      const image = new Image();
      image.src = dataUrl;
      await image.decode();
      setConfig(prev => {
        if (!prev.steps.includes(step)) return prev;
        const steps = prev.steps.map(item => item === step ? { ...item, waitingIcon: 'upload' as const, waitingIconImage: dataUrl } : item);
        return { ...prev, steps, step1: steps[0], step2: steps[1] ?? prev.step2 };
      });
    } catch (error) {
      notification.error({ title: 'Could not load the waiting icon', description: error instanceof Error ? error.message : 'Choose a valid PNG or SVG image.' });
    } finally {
      setReadingIcon(false);
    }
  };

  const updateField = (
    stepIdx: number,
    fieldIdx: number,
    patch: Partial<WidgetFieldConfig>
  ) => {
    setConfig((prev) => {
      const nextSteps = prev.steps.map((s, sIdx) => {
        if (sIdx !== stepIdx) return s;
        return {
          ...s,
          fields: s.fields.map((f, fIdx) => (fIdx === fieldIdx ? { ...f, ...patch } : f)),
        };
      });
      return {
        ...prev,
        steps: nextSteps,
        step1: nextSteps[0],
        step2: nextSteps[1] ?? prev.step2,
      };
    });
  };

  const addField = (stepIdx: number, monthYear = false) => {
    setConfig((prev) => {
      const targetStep = prev.steps[stepIdx];
      if (!targetStep || targetStep.fields.length >= 4) return prev;
      const field = createBlankField(stepIdx, targetStep.fields.length);
      if (monthYear) Object.assign(field, {
        label: 'Month and year', placeholder: '', rule: 'month_year',
        minLength: 7, maxLength: 7, exactLength: 7,
        ...getMonthYearRange({}),
      });
      const nextSteps = prev.steps.map((s, idx) =>
        idx === stepIdx
          ? { ...s, fields: [...s.fields, field] }
          : s
      );
      return {
        ...prev,
        steps: nextSteps,
        step1: nextSteps[0],
        step2: nextSteps[1] ?? prev.step2,
      };
    });
  };

  const removeField = (stepIdx: number, fieldIdx: number) => {
    setConfig((prev) => {
      const targetStep = prev.steps[stepIdx];
      if (!targetStep || targetStep.fields.length <= 1) return prev;
      const nextSteps = prev.steps.map((s, idx) =>
        idx === stepIdx
          ? { ...s, fields: s.fields.filter((_, i) => i !== fieldIdx) }
          : s
      );
      return {
        ...prev,
        steps: nextSteps,
        step1: nextSteps[0],
        step2: nextSteps[1] ?? prev.step2,
      };
    });
  };

  const moveField = (stepIdx: number, fieldIdx: number, dir: -1 | 1) => {
    setConfig((prev) => {
      const targetStep = prev.steps[stepIdx];
      if (!targetStep) return prev;
      const target = fieldIdx + dir;
      if (target < 0 || target >= targetStep.fields.length) return prev;
      const list = [...targetStep.fields];
      const [item] = list.splice(fieldIdx, 1);
      list.splice(target, 0, item);
      const nextSteps = prev.steps.map((s, idx) =>
        idx === stepIdx ? { ...s, fields: list } : s
      );
      return {
        ...prev,
        steps: nextSteps,
        step1: nextSteps[0],
        step2: nextSteps[1] ?? prev.step2,
      };
    });
  };

  const handleSave = async () => {
    const allFields = config.steps.flatMap((s) => s.fields);
    for (const f of allFields) {
      if (f.rule === 'regex' && !isSafeRegexPattern(f.pattern || '')) {
        notification.error({
          title: 'Invalid regular expression',
          description: `Check the pattern for ${f.label}.`,
        });
        return;
      }
    }

    setSaving(true);
    try {
      const sanitized = sanitizeWidgetFormConfig(config);
      const res = await apiRequest<{ config: WidgetFormConfig }>('/api/admin/widget-config', {
        method: 'PUT',
        body: JSON.stringify(sanitized),
      });
      setConfig(sanitizeWidgetFormConfig(res.config));
      notification.success({
        title: 'Widget configuration saved',
        description:
          'The embedded widget now uses these settings.',
      });
    } catch (err) {
      notification.error({
        title: 'Could not save changes',
        description: err instanceof Error ? err.message : 'Network error.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setConfig(structuredClone(DEFAULT_WIDGET_FORM_CONFIG));
    setActiveTab('step-0');
  };

  const renderStepEditor = (stepIdx: number) => {
    const step = config.steps[stepIdx];
    if (!step) return null;

    return (
      <div className="space-y-6">
        <Card
          size="small"
          className="rounded-xl"
          title={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span>Text and messages for step {stepIdx + 1}</span>
                <Tag color="geekblue">
                  Step {stepIdx + 1} of {config.steps.length + 1}
                </Tag>
              </div>
              {isSuperAdmin && (
                <Space size={4}>
                  <Button
                    size="small"
                    icon={<ArrowLeftOutlined />}
                    disabled={stepIdx === 0}
                    aria-label="Move step earlier"
                    onClick={() => moveStep(stepIdx, -1)}
                  />
                  <Button
                    size="small"
                    icon={<ArrowRightOutlined />}
                    disabled={stepIdx === config.steps.length - 1}
                    aria-label="Move step later"
                    onClick={() => moveStep(stepIdx, 1)}
                  />
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    disabled={config.steps.length <= 1}
                    onClick={() => removeStep(stepIdx)}
                  >
                    Delete step
                  </Button>
                </Space>
              )}
            </div>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                Title
              </label>
              <Input
                value={step.title}
                disabled={!isSuperAdmin}
                maxLength={80}
                onChange={(e) => updateStepMeta(stepIdx, { title: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                Submit button text
              </label>
              <Input
                value={step.buttonText}
                disabled={!isSuperAdmin}
                maxLength={40}
                onChange={(e) => updateStepMeta(stepIdx, { buttonText: e.target.value })}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                Instructions
              </label>
              <Input.TextArea
                rows={2}
                value={step.description}
                disabled={!isSuperAdmin}
                maxLength={180}
                onChange={(e) => updateStepMeta(stepIdx, { description: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor={`waiting-icon-${stepIdx}`} className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                Waiting icon
              </label>
              <Select
                id={`waiting-icon-${stepIdx}`}
                className="w-full"
                value={step.waitingIcon ?? 'spinner'}
                disabled={!isSuperAdmin}
                options={[
                  { value: 'spinner', label: 'Animated spinner' },
                  { value: 'clipboardCheck', label: 'Clipboard' },
                  { value: 'shieldCheck', label: 'Shield' },
                  { value: 'none', label: 'No icon' },
                  ...(step.waitingIconImage ? [{ value: 'upload', label: 'Uploaded image' }] : []),
                ]}
                onChange={(waitingIcon) => updateStepMeta(stepIdx, { waitingIcon })}
              />
              <label className="block text-xs font-medium mt-3 mb-1" htmlFor={`waiting-image-${stepIdx}`}>Upload PNG or SVG (up to 128 KB)</label>
              <input
                type="file"
                id={`waiting-image-${stepIdx}`}
                accept="image/png,image/svg+xml,.png,.svg"
                disabled={!isSuperAdmin || readingIcon || saving}
                onChange={event => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  if (file) void uploadWaitingIcon(step, file);
                }}
              />
              {step.waitingIconImage && (
                <div className="mt-2 flex items-center gap-2">
                  <img src={step.waitingIconImage} width={40} height={40} className="object-contain" alt="Uploaded waiting icon" />
                  <Button size="small" disabled={!isSuperAdmin} onClick={() => updateStepMeta(stepIdx, {
                    waitingIconImage: undefined,
                    waitingIcon: step.waitingIcon === 'upload' ? 'spinner' : step.waitingIcon,
                  })}>Remove image</Button>
                </div>
              )}
            </div>
            <div>
              <label htmlFor={`waiting-cancel-${stepIdx}`} className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                Waiting screen cancel button
              </label>
              <Input
                id={`waiting-cancel-${stepIdx}`}
                value={step.waitingCancelText ?? ''}
                placeholder="Cancel request"
                maxLength={40}
                disabled={!isSuperAdmin}
                onChange={(e) => updateStepMeta(stepIdx, { waitingCancelText: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                Waiting title
              </label>
              <Input
                value={step.waitingTitle}
                disabled={!isSuperAdmin}
                maxLength={80}
                onChange={(e) => updateStepMeta(stepIdx, { waitingTitle: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                Waiting message
              </label>
              <Input
                value={step.waitingDescription}
                disabled={!isSuperAdmin}
                maxLength={180}
                onChange={(e) => updateStepMeta(stepIdx, { waitingDescription: e.target.value })}
              />
            </div>
          </div>
        </Card>

        <Card
          size="small"
          className="rounded-xl"
          title={
            <div className="flex items-center gap-2">
              <span>Input fields</span>
              <Tag color="blue">{step.fields.length} / 4</Tag>
            </div>
          }
          extra={
            isSuperAdmin && (
              <Dropdown trigger={['click']} disabled={step.fields.length >= 4} menu={{
                items: [
                  { key: 'text', label: 'Text input' },
                  { key: 'month-year', label: 'Month and year' },
                ],
                onClick: ({ key }) => addField(stepIdx, key === 'month-year'),
              }}>
                <Button size="small" type="dashed" icon={<PlusOutlined />} disabled={step.fields.length >= 4}>
                  Add field
                </Button>
              </Dropdown>
            )
          }
        >
          <div className="space-y-4">
            {step.fields.map((field, idx) => {
              const isMonthYear = field.rule === 'month_year';
              const { yearStart, yearsAhead } = getMonthYearRange(field);
              const hasExact = Boolean(field.exactLength && field.exactLength > 0);
              const regexInvalid =
                field.rule === 'regex' &&
                Boolean(field.pattern) &&
                !isSafeRegexPattern(field.pattern || '');

              return (
                <div
                  key={`step-${stepIdx}-field-${idx}`}
                  className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-900/50 p-4 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Space size="small">
                      <Tag color="processing">Field #{idx + 1}</Tag>
                      <span className="font-semibold text-sm text-slate-900 dark:text-neutral-100">
                        {field.label || 'Unnamed field'}
                      </span>
                      <span className="font-mono text-xs text-slate-400">({field.id})</span>
                    </Space>
                    {isSuperAdmin && (
                      <Space size={4}>
                        <Button
                          size="small"
                          icon={<ArrowUpOutlined />}
                          disabled={idx === 0}
                          aria-label="Move up"
                          onClick={() => moveField(stepIdx, idx, -1)}
                        />
                        <Button
                          size="small"
                          icon={<ArrowDownOutlined />}
                          disabled={idx === step.fields.length - 1}
                          aria-label="Move down"
                          onClick={() => moveField(stepIdx, idx, 1)}
                        />
                        <Button
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          disabled={step.fields.length <= 1}
                          aria-label="Delete field"
                          onClick={() => removeField(stepIdx, idx)}
                        />
                      </Space>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                        Field label
                      </label>
                      <Input
                        value={field.label}
                        disabled={!isSuperAdmin}
                        maxLength={60}
                        placeholder="e.g. Request reference"
                        onChange={(e) => updateField(stepIdx, idx, { label: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                        Placeholder
                      </label>
                      <Input
                        value={field.placeholder}
                        disabled={!isSuperAdmin}
                        maxLength={80}
                        placeholder="e.g. REF-00001234"
                        onChange={(e) =>
                          updateField(stepIdx, idx, { placeholder: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                        Validation rule
                      </label>
                      <Select
                        className="w-full"
                        value={field.rule}
                        disabled={!isSuperAdmin}
                        onChange={(val: WidgetContentRule) => updateField(stepIdx, idx, {
                          rule: val,
                          ...(val === 'month_year' ? { minLength: 7, maxLength: 7, exactLength: 7, ...getMonthYearRange(field) } :
                            isMonthYear ? { minLength: 1, maxLength: 32, exactLength: null } : {}),
                        })}
                        options={Object.entries(CONTENT_RULE_LABELS).map(([value, label]) => ({
                          value,
                          label,
                        }))}
                      />
                    </div>
                  </div>

                  {field.rule === 'regex' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                        Regular expression
                      </label>
                      <Input
                        value={field.pattern || ''}
                        disabled={!isSuperAdmin}
                        status={regexInvalid ? 'error' : undefined}
                        placeholder="e.g. ^[A-Z]{3}-[0-9]{4,8}$"
                        className="font-mono"
                        onChange={(e) => updateField(stepIdx, idx, { pattern: e.target.value })}
                      />
                      {regexInvalid && (
                        <p className="text-xs text-red-500 mt-1">
                          The regular expression is invalid or too complex.
                        </p>
                      )}
                    </div>
                  )}

                  <Divider className="my-2" />

                  {isMonthYear ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                        <div>
                          <label htmlFor={`year-start-${stepIdx}-${idx}`} className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                            Start year
                          </label>
                          <InputNumber id={`year-start-${stepIdx}-${idx}`} className="w-full"
                            min={1000} max={9999} precision={0} disabled={!isSuperAdmin}
                            value={field.yearStart ?? yearStart}
                            onChange={value => updateField(stepIdx, idx, { yearStart: value ?? 2026 })} />
                        </div>
                        <div>
                          <label htmlFor={`years-ahead-${stepIdx}-${idx}`} className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                            Years ahead
                          </label>
                          <InputNumber id={`years-ahead-${stepIdx}-${idx}`} className="w-full"
                            min={0} max={9999 - yearStart} precision={0} disabled={!isSuperAdmin}
                            value={field.yearsAhead ?? yearsAhead}
                            onChange={value => updateField(stepIdx, idx, { yearsAhead: value ?? 10 })} />
                        </div>
                        <label className="flex items-center gap-2 text-xs pb-2">
                          <Switch size="small" disabled={!isSuperAdmin} checked={field.required}
                            onChange={required => updateField(stepIdx, idx, { required })} />
                          Required
                        </label>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-neutral-300">
                        Two dropdowns on one row: January–December and {yearStart}–{yearStart + yearsAhead} ({yearsAhead + 1} years).
                      </p>
                    </div>
                  ) : <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                        Length rule
                      </label>
                      <Select
                        className="w-full"
                        disabled={!isSuperAdmin}
                        value={hasExact ? 'exact' : 'range'}
                        onChange={(modeVal) =>
                          updateField(stepIdx, idx, {
                            exactLength: modeVal === 'exact' ? field.minLength || 6 : null,
                          })
                        }
                        options={[
                          { value: 'range', label: 'Minimum and maximum' },
                          { value: 'exact', label: 'Exact length' },
                        ]}
                      />
                    </div>

                    {hasExact ? (
                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                          Exact length (characters)
                        </label>
                        <InputNumber
                          min={1}
                          max={64}
                          className="w-full"
                          disabled={!isSuperAdmin}
                          value={field.exactLength ?? 6}
                          onChange={(v) =>
                            updateField(stepIdx, idx, {
                              exactLength: Number(v) || 1,
                              minLength: Number(v) || 1,
                              maxLength: Number(v) || 1,
                            })
                          }
                        />
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                            Minimum length
                          </label>
                          <InputNumber
                            min={0}
                            max={64}
                            className="w-full"
                            disabled={!isSuperAdmin}
                            value={field.minLength}
                            onChange={(v) =>
                              updateField(stepIdx, idx, {
                                minLength: Math.max(0, Number(v) || 0),
                              })
                            }
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                            Maximum length
                          </label>
                          <InputNumber
                            min={1}
                            max={64}
                            className="w-full"
                            disabled={!isSuperAdmin}
                            value={field.maxLength}
                            onChange={(v) =>
                              updateField(stepIdx, idx, {
                                maxLength: Math.max(1, Number(v) || 1),
                              })
                            }
                          />
                        </div>
                      </>
                    )}

                    <div className="flex flex-wrap items-center gap-4 pb-1">
                      <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-neutral-300 cursor-pointer">
                        <Switch
                          size="small"
                          disabled={!isSuperAdmin}
                          checked={field.required}
                          onChange={(checked) =>
                            updateField(stepIdx, idx, { required: checked })
                          }
                        />
                        Required
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-neutral-300 cursor-pointer">
                        <Switch
                          size="small"
                          disabled={!isSuperAdmin}
                          checked={Boolean(field.uppercase)}
                          onChange={(checked) =>
                            updateField(stepIdx, idx, { uppercase: checked })
                          }
                        />
                        Convert to uppercase
                      </label>
                    </div>
                  </div>}

                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                      Custom error message (optional)
                    </label>
                    <Input
                      value={field.errorMessage || ''}
                      disabled={!isSuperAdmin}
                      maxLength={140}
                      placeholder="Leave blank to use the default validation message."
                      onChange={(e) =>
                        updateField(stepIdx, idx, { errorMessage: e.target.value })
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    );
  };

  const tabItems = [
    ...config.steps.map((step, idx) => ({
      key: `step-${idx}`,
      label: `Step ${idx + 1} (${step.fields.length} ${step.fields.length === 1 ? 'field' : 'fields'})`,
      children: renderStepEditor(idx),
    })),
    {
      key: 'final-step',
      label: 'Completion and branding',
      children: (
        <Card size="small" title="Service identity and completion screen" className="rounded-xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                Service name
              </label>
              <Input
                value={config.brandName}
                disabled={!isSuperAdmin}
                maxLength={40}
                onChange={(e) => setConfig((p) => ({ ...p, brandName: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                Confirmation title
              </label>
              <Input
                value={config.step3.title}
                disabled={!isSuperAdmin}
                maxLength={80}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    step3: { ...p.step3, title: e.target.value },
                  }))
                }
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                Success message
              </label>
              <Input.TextArea
                rows={2}
                value={config.step3.description}
                disabled={!isSuperAdmin}
                maxLength={180}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    step3: { ...p.step3, description: e.target.value },
                  }))
                }
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                Primary button text (when dismissal is enabled)
              </label>
              <Input
                value={config.step3.buttonText}
                disabled={!isSuperAdmin}
                maxLength={40}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    step3: { ...p.step3, buttonText: e.target.value },
                  }))
                }
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                New request button text
              </label>
              <Input
                value={config.step3.restartButtonText}
                disabled={!isSuperAdmin}
                maxLength={50}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    step3: { ...p.step3, restartButtonText: e.target.value },
                  }))
                }
              />
            </div>
          </div>
        </Card>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card
        className="rounded-xl"
        loading={loading}
        title={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100 m-0">
                Widget builder
              </h2>
              <p className="text-xs font-normal text-slate-500 dark:text-neutral-400 m-0 mt-0.5">
                Configure up to five steps, field validation and how the widget opens and closes.
              </p>
            </div>
            <Space wrap>
              <Button icon={<EyeOutlined />} onClick={() => setPreviewOpen(true)}>
                Live preview
              </Button>
              {isSuperAdmin && (
                <>
                  <Button icon={<ReloadOutlined />} onClick={handleReset}>
                    Reset to defaults
                  </Button>
                  <Button
                    type="primary"
                    icon={<SaveOutlined />}
                    loading={saving}
                    disabled={readingIcon}
                    onClick={handleSave}
                  >
                    Save configuration
                  </Button>
                </>
              )}
            </Space>
          </div>
        }
      >
        {!isSuperAdmin && (
          <Alert
            type="info"
            showIcon
            className="mb-4"
            message="Only super administrators can save changes to the widget."
          />
        )}

        <Card size="small" title="Opening and closing" className="rounded-xl mb-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-neutral-800 px-3 py-2.5">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-neutral-100">
                  Open automatically
                </div>
                <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                  Open the widget when the host page loads
                </div>
              </div>
              <Switch
                disabled={!isSuperAdmin}
                checked={Boolean(config.autoOpen)}
                aria-label="Open automatically"
                onChange={(checked) => setConfig((p) => ({ ...p, autoOpen: checked }))}
              />
            </div>

            <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-neutral-800 px-3 py-2.5">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-neutral-100">
                  Hide close button
                </div>
                <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                  Also disables Escape and clicking outside the dialog
                </div>
              </div>
              <Switch
                disabled={!isSuperAdmin}
                checked={Boolean(config.hideClose)}
                aria-label="Hide close button"
                onChange={(checked) => setConfig((p) => ({ ...p, hideClose: checked }))}
              />
            </div>

            <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-neutral-800 px-3 py-2.5">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-neutral-100">
                  Opening delay (ms)
                </div>
                <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                  Use 0 to open immediately
                </div>
              </div>
              <InputNumber
                min={0}
                max={10000}
                step={250}
                size="small"
                style={{ width: 92 }}
                disabled={!isSuperAdmin || !config.autoOpen}
                value={config.autoOpenDelayMs ?? 0}
                onChange={(val) =>
                  setConfig((p) => ({
                    ...p,
                    autoOpenDelayMs: Math.max(0, Math.min(10000, Number(val) || 0)),
                  }))
                }
              />
            </div>
          </div>
        </Card>

        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          tabBarExtraContent={
            isSuperAdmin ? (
              <Space size="small">
                <Tag color="blue">{config.steps.length} / 5 steps</Tag>
                <Button
                  size="small"
                  type="dashed"
                  icon={<PlusOutlined />}
                  disabled={config.steps.length >= 5}
                  onClick={addStep}
                >
                  Add step
                </Button>
              </Space>
            ) : undefined
          }
          items={tabItems}
        />
      </Card>

      <VeriFlowModalWidget
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        transport="local"
        autoOpen={false}
        hideClose={Boolean(config.hideClose)}
        formConfig={config}
        brandName={config.brandName}
        theme="light"
        maxWidth="400px"
        borderRadius="24px"
        blurIntensity={8}
      />

      {previewOpen && config.hideClose && (
        <button
          type="button"
          onClick={() => setPreviewOpen(false)}
          style={{ position: 'fixed', top: 16, right: 16, zIndex: 2147483647 }}
          className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white px-4 py-2 text-xs font-semibold shadow-lg hover:bg-slate-800 cursor-pointer border border-white/15"
        >
          <CloseOutlined />
          Close preview
        </button>
      )}
    </div>
  );
}
