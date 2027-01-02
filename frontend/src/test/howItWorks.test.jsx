import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../hooks/useAuth.jsx';
import { AppStateProvider } from '../hooks/useAppState.jsx';
import { AppRoutes } from '../App.jsx';

const MOCK_AUTH = {
  isConfigured: true,
  session: {
    access_token: 'mock-jwt-token',
    user: { id: 'user-1', email: 'ramesh@tailors.in' },
  },
  backendUser: { id: 'user-1', email: 'ramesh@tailors.in', role: 'authenticated' },
};

function renderAt(route) {
  return render(
    <AuthProvider initialAuth={MOCK_AUTH}>
      <AppStateProvider>
        <MemoryRouter initialEntries={[route]}>
          <AppRoutes />
        </MemoryRouter>
      </AppStateProvider>
    </AuthProvider>
  );
}

describe('How It Works 7-slide onboarding guide', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows How It Works in the sidebar and navigates through all 7 slides to Dashboard', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [],
    });

    renderAt('/app/dashboard');

    const guideLink = screen.getByRole('link', { name: /How It Works/i });
    expect(guideLink).toBeInTheDocument();

    fireEvent.click(guideLink);

    expect(screen.getByRole('heading', { name: 'How It Works' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Welcome to CreditSetu' })).toBeInTheDocument();
    expect(screen.getByText('1 of 7')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Previous/i })).toBeDisabled();

    const expectedHeadings = [
      'Who Can Benefit from CreditSetu?',
      'How CreditSetu Works',
      'Getting Started and Account Setup',
      'Using CreditSetu',
      'Security, Privacy and Data Protection',
      "You're Ready to Get Started!",
    ];

    for (let i = 0; i < expectedHeadings.length; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Next/i }));
      expect(screen.getByRole('heading', { name: expectedHeadings[i] })).toBeInTheDocument();
      expect(screen.getByText(`${i + 2} of 7`)).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole('button', { name: /Previous/i }));
    expect(screen.getByText('6 of 7')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Slide 7/i }));
    expect(screen.getByText('7 of 7')).toBeInTheDocument();

    const goBtns = screen.getAllByRole('button', { name: /Go to Dashboard/i });
    fireEvent.click(goBtns[0]);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Welcome to CreditSetu/i })).toBeInTheDocument();
    });
  });
});
