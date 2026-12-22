// theme.tsx - Theme context for light/dark mode
import React, { createContext, useContext, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { centreOf, changeThroughDiamond } from './motion';

type Theme = 'dark' | 'light';

interface ThemeContextValue {
  theme: Theme;
  /** Pass the button that was pressed so the new theme opens from it. */
  toggleTheme: (from?: Element) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const THEME_KEY = 'kartz-theme';

function getStoredTheme(): Theme {
  if (typeof window === 'undefined') return 'dark';
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  // Check system preference
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function applyTheme(theme: Theme): void {
  const html = document.documentElement;
  html.classList.toggle('light', theme === 'light');
  html.classList.toggle('dark', theme === 'dark');
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(getStoredTheme);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    applyTheme(theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme, mounted]);

  const toggleTheme = (from?: Element) => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    if (!from) {
      setTheme(next);
      return;
    }
    changeThroughDiamond(centreOf(from), () => {
      flushSync(() => setTheme(next));
      applyTheme(next);
    });
  };

  const value: ThemeContextValue = {
    theme,
    toggleTheme,
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
