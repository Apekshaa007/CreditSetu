import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

  it('defaults to Classic CreditSetu and lists exactly four themes with Nothing AMOLED', () => {
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>
    );

    expect(document.documentElement.getAttribute('data-theme')).toBe('classic');

    fireEvent.click(screen.getByRole('button', { name: /Theme/i }));

    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(4);
    expect(options[0]).toHaveTextContent(/Classic CreditSetu/i);
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(options[1]).toHaveTextContent(/Nothing AMOLED/i);
    expect(options[2]).toHaveTextContent(/Ocean Blue/i);
    expect(options[3]).toHaveTextContent(/Emerald Forest/i);
    expect(screen.queryByText(/Midnight Dark/i)).not.toBeInTheDocument();
  });

  it('switches themes in both directions and persists selection to localStorage', () => {
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>
    );

    const targets = [
      { label: /Nothing AMOLED/i, id: 'amoled' },
      { label: /Ocean Blue/i, id: 'ocean-blue' },
      { label: /Emerald Forest/i, id: 'emerald-forest' },
      { label: /Classic CreditSetu/i, id: 'classic' },
    ];

    for (const target of targets) {
      fireEvent.click(screen.getByRole('button', { name: /Theme/i }));
      fireEvent.click(screen.getByRole('option', { name: target.label }));

      expect(document.documentElement.getAttribute('data-theme')).toBe(target.id);
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe(target.id);
    }
  });

  it('restores Nothing AMOLED after refresh and migrates legacy Midnight Dark to Classic', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'amoled');

    const { unmount } = render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>
    );

    expect(document.documentElement.getAttribute('data-theme')).toBe('amoled');
    fireEvent.click(screen.getByRole('button', { name: /Theme/i }));
    expect(screen.getByRole('option', { name: /Nothing AMOLED/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    unmount();

    window.localStorage.setItem(THEME_STORAGE_KEY, 'midnight-dark');
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>
    );

    expect(document.documentElement.getAttribute('data-theme')).toBe('classic');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('classic');
  });

  it('applies scroll-reveal classes only in Nothing AMOLED and cleans up on theme switch', () => {
    const observeMock = vi.fn();
    const disconnectMock = vi.fn();
    window.IntersectionObserver = class {
      observe = observeMock;
      unobserve = vi.fn();
      disconnect = disconnectMock;
    };

    render(
      <ThemeProvider initialTheme="amoled">
        <ThemeSwitcher />
        <main>
          <section>Card 1</section>
        </main>
      </ThemeProvider>
    );

    const section = screen.getByText('Card 1');
    expect(section.classList.contains('amoled-reveal')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Theme/i }));
    fireEvent.click(screen.getByRole('option', { name: /Classic CreditSetu/i }));

    expect(disconnectMock).toHaveBeenCalled();
    expect(section.classList.contains('amoled-reveal')).toBe(false);
    expect(section.classList.contains('amoled-revealed')).toBe(false);
  });
});
