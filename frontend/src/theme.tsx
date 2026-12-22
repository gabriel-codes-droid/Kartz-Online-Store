// theme.tsx - Theme context for light/dark mode
import React, { createContext, useContext, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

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

type TransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { ready: Promise<void>; finished: Promise<void> };
};

// Diamond around (x, y) reaching r in every direction, as polygon points.
function diamond(x: number, y: number, r: number): string {
  return `${x}px ${y - r}px, ${x + r}px ${y}px, ${x}px ${y + r}px, ${x - r}px ${y}px, ${x}px ${y - r}px`;
}

/** Opens the new theme as a growing diamond with a red edge. */
function openDiamond(from: Element): void {
  const b = from.getBoundingClientRect();
  const x = b.left + b.width / 2;
  const y = b.top + b.height / 2;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const full = Math.max(x, w - x) + Math.max(y, h - y);
  const edge = Math.max(28, Math.min(w, h) * 0.07);
  const screen = `0px 0px, ${w}px 0px, ${w}px ${h}px, 0px ${h}px, 0px 0px`;
  const hole = (r: number): string => `polygon(evenodd, ${screen}, ${diamond(x, y, r)}, 0px 0px)`;
  const options = { duration: 750, easing: 'cubic-bezier(0.65, 0, 0.25, 1)', fill: 'both' as const };
  const html = document.documentElement;
  html.animate(
    { clipPath: [`polygon(${diamond(x, y, 0)})`, `polygon(${diamond(x, y, full)})`] },
    { ...options, pseudoElement: '::view-transition-new(root)' },
  );
  // The old theme opens slightly ahead, so the red behind it shows as an edge.
  html.animate(
    { clipPath: [hole(0), hole(full + edge)] },
    { ...options, pseudoElement: '::view-transition-old(root)' },
  );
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
    const doc = document as TransitionDocument;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!from || !doc.startViewTransition || calm) {
      setTheme(next);
      return;
    }
    const html = document.documentElement;
    html.classList.add('kz-switching');
    const change = doc.startViewTransition(() => {
      flushSync(() => setTheme(next));
      applyTheme(next);
    });
    change.ready.then(() => openDiamond(from)).catch(() => undefined);
    change.finished.catch(() => undefined).then(() => html.classList.remove('kz-switching'));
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
