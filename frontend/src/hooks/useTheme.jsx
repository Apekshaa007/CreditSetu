import { createContext, useContext, useEffect, useState } from 'react';
import { useAmoledEffects } from './useAmoledEffects.js';

export const THEME_STORAGE_KEY = 'creditsetu-theme';

export const THEMES = [
  {
    id: 'classic',
    name: 'Classic CreditSetu',
    swatches: ['#ffffff', '#4f46e5', '#10b981'],
  },
  {
    id: 'amoled',
    name: 'Nothing AMOLED',
    swatches: ['#000000', '#888888', '#ffffff'],
    dotted: true,
  },
  {
    id: 'ocean-blue',
    name: 'Ocean Blue',
    swatches: ['#eef4fa', '#1e3a8a', '#0d9488'],
  },
  {
    id: 'emerald-forest',
    name: 'Emerald Forest',
    swatches: ['#ecfdf5', '#065f46', '#65a30d'],
  },
];

const VALID_THEME_IDS = new Set(THEMES.map((t) => t.id));

function readStoredTheme() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'midnight-dark') {
        window.localStorage.setItem(THEME_STORAGE_KEY, 'classic');
        return 'classic';
      }
      if (saved && VALID_THEME_IDS.has(saved)) {
        return saved;
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return 'classic';
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children, initialTheme }) {
  const [theme, setThemeState] = useState(() => {
    if (initialTheme === 'midnight-dark') return 'classic';
    return initialTheme && VALID_THEME_IDS.has(initialTheme) ? initialTheme : readStoredTheme();
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme);
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  useAmoledEffects(theme);

  function setTheme(nextTheme) {
    if (nextTheme === 'midnight-dark') {
      setThemeState('classic');
      return;
    }
    if (VALID_THEME_IDS.has(nextTheme)) {
      setThemeState(nextTheme);
    }
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, themes: THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: 'classic',
      setTheme: () => {},
      themes: THEMES,
    };
  }
  return ctx;
}
