'use client';

import { useEffect, useRef } from 'react';
import { createVeriFlowWidget } from './shadowRenderer';
import type { VeriFlowWidgetConfig, VeriFlowWidgetInstance } from './types';

export interface VeriFlowModalWidgetProps extends VeriFlowWidgetConfig {
  open: boolean;
  initialReference?: string;
}

/**
 * Reusable React / Next.js modal widget component.
 * Renders inside an isolated Shadow DOM container independent of host layout and CSS.
 */
export function VeriFlowModalWidget({
  open,
  initialReference,
  onOpen,
  onClose,
  onStepChange,
  onSuccess,
  onError,
  ...visualConfig
}: VeriFlowModalWidgetProps) {
  const instanceRef = useRef<VeriFlowWidgetInstance | null>(null);

  const callbacksRef = useRef({ onOpen, onClose, onStepChange, onSuccess, onError });
  callbacksRef.current = { onOpen, onClose, onStepChange, onSuccess, onError };

  const initialVisualRef = useRef(visualConfig);
  initialVisualRef.current = visualConfig;

  useEffect(() => {
    const widget = createVeriFlowWidget({
      ...initialVisualRef.current,
      onOpen: () => callbacksRef.current.onOpen?.(),
      onClose: () => callbacksRef.current.onClose?.(),
      onStepChange: (step, status, totalSteps) =>
        callbacksRef.current.onStepChange?.(step, status, totalSteps),
      onSuccess: (result) => callbacksRef.current.onSuccess?.(result),
      onError: (message) => callbacksRef.current.onError?.(message),
    });
    instanceRef.current = widget;
    return () => {
      widget.destroy();
      instanceRef.current = null;
    };
  }, []);

  const colorsKey = JSON.stringify(visualConfig.colors ?? null);
  const textsKey = JSON.stringify(visualConfig.texts ?? null);
  const formConfigKey = JSON.stringify(visualConfig.formConfig ?? null);

  useEffect(() => {
    instanceRef.current?.updateConfig(initialVisualRef.current);
  }, [
    visualConfig.apiBaseUrl,
    visualConfig.transport,
    visualConfig.theme,
    visualConfig.fontFamily,
    visualConfig.monoFontFamily,
    visualConfig.borderRadius,
    visualConfig.maxWidth,
    visualConfig.blurIntensity,
    visualConfig.autoOpen,
    visualConfig.autoOpenDelayMs,
    visualConfig.hideClose,
    visualConfig.closeOnEscape,
    visualConfig.closeOnBackdropClick,
    visualConfig.brandName,
    visualConfig.logoUrl,
    visualConfig.authorizedOrigin,
    colorsKey,
    textsKey,
    formConfigKey,
  ]);

  useEffect(() => {
    const widget = instanceRef.current;
    if (!widget) return;
    if (open && !widget.isOpen()) {
      widget.open(initialReference);
    } else if (!open && widget.isOpen()) {
      widget.close();
    }
  }, [open, initialReference]);

  return null;
}
