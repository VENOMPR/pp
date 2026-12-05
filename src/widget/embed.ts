import { createVeriFlowWidget } from './shadowRenderer';
import type { VeriFlowWidgetConfig, VeriFlowWidgetInstance } from './types';

export type {
  VeriFlowThemeMode,
  VeriFlowTransportMode,
  VeriFlowWidgetColors,
  VeriFlowWidgetConfig,
  VeriFlowWidgetInstance,
  VeriFlowWidgetTexts,
} from './types';
export { createVeriFlowWidget } from './shadowRenderer';

let defaultInstance: VeriFlowWidgetInstance | null = null;
let autoInitDone = false;

function detectScriptOrigin(): string {
  if (typeof document === 'undefined') return '';
  const current = document.currentScript as HTMLScriptElement | null;
  if (current?.src) {
    try {
      return new URL(current.src).origin;
    } catch {
      return '';
    }
  }
  return '';
}

const SCRIPT_ORIGIN = detectScriptOrigin();

export function init(config: VeriFlowWidgetConfig = {}): VeriFlowWidgetInstance {
  if (defaultInstance) {
    defaultInstance.updateConfig(config);
    return defaultInstance;
  }
  const merged: VeriFlowWidgetConfig = {
    apiBaseUrl: config.apiBaseUrl ?? SCRIPT_ORIGIN,
    ...config,
  };
  defaultInstance = createVeriFlowWidget(merged);
  return defaultInstance;
}

export function open(initialReference?: string): void {
  const inst = init();
  inst.open(initialReference);
}

export function close(): void {
  defaultInstance?.close();
}

export function destroy(): void {
  defaultInstance?.destroy();
  defaultInstance = null;
}

export function updateConfig(nextConfig: Partial<VeriFlowWidgetConfig>): void {
  const inst = init();
  inst.updateConfig(nextConfig);
}

function bindDeclarativeTriggers(): void {
  if (typeof document === 'undefined' || autoInitDone) return;
  autoInitDone = true;

  // Register <veriflow-widget> custom element for HTML / Vue / WordPress
  if (typeof customElements !== 'undefined' && !customElements.get('veriflow-widget')) {
    class VeriFlowCustomElement extends HTMLElement {
      private widget: VeriFlowWidgetInstance | null = null;

      connectedCallback() {
        const theme = (this.getAttribute('theme') as VeriFlowWidgetConfig['theme']) || 'light';
        const brandName = this.getAttribute('brand-name') || undefined;
        const apiBaseUrl = this.getAttribute('api-base-url') ?? SCRIPT_ORIGIN;
        const logoUrl = this.getAttribute('logo-url') || undefined;
        const autoOpenAttr = this.hasAttribute('auto-open')
          ? this.getAttribute('auto-open') !== 'false'
          : undefined;
        const hideCloseAttr = this.hasAttribute('hide-close')
          ? this.getAttribute('hide-close') !== 'false'
          : undefined;
        this.widget = createVeriFlowWidget({
          theme,
          brandName,
          apiBaseUrl,
          logoUrl,
          autoOpen: autoOpenAttr,
          hideClose: hideCloseAttr,
        });
      }

      disconnectedCallback() {
        this.widget?.destroy();
        this.widget = null;
      }

      open(ref?: string) {
        this.widget?.open(ref);
      }

      close() {
        this.widget?.close();
      }
    }
    customElements.define('veriflow-widget', VeriFlowCustomElement);
  }

  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const trigger = target?.closest?.('[data-veriflow-open]') as HTMLElement | null;
    if (!trigger) return;
    event.preventDefault();
    const initialRef = trigger.getAttribute('data-veriflow-reference') || undefined;
    const themeAttr = trigger.getAttribute('data-veriflow-theme') as
      | VeriFlowWidgetConfig['theme']
      | null;
    if (themeAttr) {
      updateConfig({ theme: themeAttr });
    }
    open(initialRef);
  });

  // Automatically check server widget config for autoOpen on non-admin host pages
  const scheduleAutoBootstrap = () => {
    window.setTimeout(() => {
      if (defaultInstance) return;
      const customEl = document.querySelector('veriflow-widget');
      if (customEl) return;
      const path = window.location.pathname;
      const isServicePage = !SCRIPT_ORIGIN || SCRIPT_ORIGIN === window.location.origin;
      if (isServicePage && (path === '/' || path.startsWith('/admin'))) return;
      init();
    }, 0);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleAutoBootstrap, { once: true });
  } else {
    scheduleAutoBootstrap();
  }
}

if (typeof window !== 'undefined') {
  bindDeclarativeTriggers();
}
