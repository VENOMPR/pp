import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { App as AntdApp, ConfigProvider, theme as antdTheme } from 'antd';

export type ThemeMode = 'light' | 'dark';

interface ThemeContextValue {
  mode: ThemeMode;
  toggleTheme: () => void;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem('vf_theme');
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage access restrictions
  }
  return 'light';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(getInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', mode === 'dark');
    root.style.colorScheme = mode;
    try {
      window.localStorage.setItem('vf_theme', mode);
    } catch {
      // Ignore storage errors
    }
  }, [mode]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      setMode,
      toggleTheme: () => setMode((prev) => (prev === 'light' ? 'dark' : 'light')),
    }),
    [mode]
  );

  const isDark = mode === 'dark';

  return (
    <ThemeContext.Provider value={value}>
      <ConfigProvider
        theme={{
          algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
          token: {
            fontFamily: '"DM Sans", -apple-system, BlinkMacSystemFont, sans-serif',
            fontFamilyCode: '"JetBrains Mono", monospace',
            borderRadius: 10,
            colorPrimary: '#2563eb',
            colorBgBase: isDark ? '#0a0a0a' : '#ffffff',
            colorBgContainer: isDark ? '#141414' : '#ffffff',
            colorBgElevated: isDark ? '#1c1c1c' : '#ffffff',
            colorBorder: isDark ? '#262626' : '#e2e8f0',
            colorBorderSecondary: isDark ? '#1f1f1f' : '#f1f5f9',
          },
          components: {
            Layout: {
              headerBg: isDark ? '#141414' : '#ffffff',
              siderBg: isDark ? '#141414' : '#ffffff',
              bodyBg: isDark ? '#0a0a0a' : '#f8fafc',
              triggerBg: isDark ? '#141414' : '#ffffff',
              triggerColor: isDark ? '#e5e5e5' : '#0f172a',
            },
          },
        }}
      >
        <AntdApp>{children}</AntdApp>
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}

export function useThemeMode(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useThemeMode must be used within ThemeProvider');
  }
  return ctx;
}
