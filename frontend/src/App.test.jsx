import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';

describe('App landing screen', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the CreditSetu foundation confirmation screen', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'CreditSetu' })).toBeInTheDocument();
    expect(screen.getByText(/Frontend Running/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Check API Health/i })).toBeInTheDocument();
  });

  it('displays backend health status when the health endpoint succeeds', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        status: 'ok',
        service: 'CreditSetu API',
        version: '0.1.0',
      }),
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Check API Health/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'Connected — CreditSetu API (0.1.0) is ok.'
      );
    });
  });

  it('displays an error message when the health endpoint fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network unavailable'));

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Check API Health/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Network unavailable');
    });
  });
});
