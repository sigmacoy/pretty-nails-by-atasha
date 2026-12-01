'use client';

import { createContext, useContext, useEffect, useState, useCallback, useRef, ReactNode } from 'react';
import { publicSettingsApi } from '@/lib/api';
import type { GeneralSettingsDto } from '@/types';

type Theme = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: 'light' | 'dark';
  isLoading: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('system');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [isLoading, setIsLoading] = useState(true);
  const mountedRef = useRef(true);

  // Resolve theme based on system preference
  const resolveTheme = useCallback((themeValue: Theme): 'light' | 'dark' => {
    if (themeValue === 'system') {
      if (typeof window !== 'undefined') {
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
      return 'light';
    }
    return themeValue;
  }, []);

  // Apply theme to document
  const applyTheme = useCallback((themeValue: Theme) => {
    const resolved = resolveTheme(themeValue);
    setResolvedTheme(resolved);
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (resolved === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    }
  }, [resolveTheme]);

  // Load theme from backend settings
  const loadTheme = useCallback(async () => {
    try {
      const response = await publicSettingsApi.getGeneralSettings();
      if (mountedRef.current && response.data) {
        const settings = response.data as GeneralSettingsDto;
        const savedTheme = settings.theme as Theme | undefined;
        if (savedTheme) {
          setThemeState(savedTheme);
          applyTheme(savedTheme);
        } else {
          applyTheme('system');
        }
      } else {
        applyTheme('system');
      }
    } catch {
      // Fallback to system preference
      applyTheme('system');
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [applyTheme]);

  // Listen for system theme changes
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      if (theme === 'system') {
        applyTheme('system');
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme, applyTheme]);

  // Initial load
  useEffect(() => {
    mountedRef.current = true;
    loadTheme();
    return () => {
      mountedRef.current = false;
    };
  }, [loadTheme]);

  const setTheme = useCallback((newTheme: Theme) => {
    setThemeState(newTheme);
    applyTheme(newTheme);
    // Optionally persist to backend (would need admin API)
    // For now, just apply locally
  }, [applyTheme]);

  const value: ThemeContextType = {
    theme,
    setTheme,
    resolvedTheme,
    isLoading,
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}