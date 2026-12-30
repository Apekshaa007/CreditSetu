import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY, ThemeProvider } from '../hooks/useTheme.jsx';
import ThemeSwitcher from '../components/ui/ThemeSwitcher.jsx';

function createMemoryStorage() {
  let store = {};
  return {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, value) => {
      store[key] = String(value);
    },
    removeItem: (key) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
}

describe('Multi-Theme Switcher', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
    document.documentElement.removeAttribute('data-theme');
  });

  it('defaults to Classic CreditSetu and lists all four themes', () => {
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>
    );

    expect(document.documentElement.getAttribute('data-theme')).toBe('classic');

    fireEvent.click(screen.getByRole('button', { name: /Theme/i }));

    expect(screen.getByRole('option', { name: /Classic CreditSetu/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByRole('option', { name: /Midnight Dark/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Ocean Blue/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Emerald Forest/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /AMOLED Black/i })).toBeInTheDocument();
  });

  it('switches themes on click and persists selection to localStorage', () => {
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>
    );

    const targets = [
      { label: /Midnight Dark/i, id: 'midnight-dark' },
      { label: /Ocean Blue/i, id: 'ocean-blue' },
      { label: /Emerald Forest/i, id: 'emerald-forest' },
      { label: /AMOLED Black/i, id: 'amoled' },
      { label: /Classic CreditSetu/i, id: 'classic' },
    ];

    for (const target of targets) {
      fireEvent.click(screen.getByRole('button', { name: /Theme/i }));
      fireEvent.click(screen.getByRole('option', { name: target.label }));

      expect(document.documentElement.getAttribute('data-theme')).toBe(target.id);
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe(target.id);
    }
  });

  it('restores persisted theme after refresh', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'ocean-blue');

    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>
    );

    expect(document.documentElement.getAttribute('data-theme')).toBe('ocean-blue');

    fireEvent.click(screen.getByRole('button', { name: /Theme/i }));
    expect(screen.getByRole('option', { name: /Ocean Blue/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('lists AMOLED Black as the fifth theme and restores it after refresh', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'amoled');

    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>
    );

    expect(document.documentElement.getAttribute('data-theme')).toBe('amoled');

    fireEvent.click(screen.getByRole('button', { name: /Theme/i }));
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(5);
    expect(options[4]).toHaveTextContent(/AMOLED Black/i);
    expect(options[4]).toHaveAttribute('aria-selected', 'true');
  });
});
