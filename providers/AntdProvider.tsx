'use client';

import { ConfigProvider, theme } from 'antd';
import { useTheme } from 'next-themes';
import type { ReactNode } from 'react';

export function AntdProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: '#2563eb',
          borderRadius: 10,
          fontFamily: 'var(--font-sans), Arial, sans-serif',
          colorBgContainer: isDark ? '#0f172a' : '#ffffff',
          colorBgElevated: isDark ? '#0f172a' : '#ffffff',
          colorBorder: isDark ? '#1e293b' : '#e2e8f0',
          colorText: isDark ? '#f8fafc' : '#0f172a',
          colorTextSecondary: isDark ? '#94a3b8' : '#64748b',
        },
        components: {
          Table: {
            headerBg: isDark ? '#1e293b' : '#f8fafc',
            headerColor: isDark ? '#e2e8f0' : '#334155',
            rowHoverBg: isDark ? '#172033' : '#f8fafc',
          },
        },
      }}
    >
      {children}
    </ConfigProvider>
  );
}
