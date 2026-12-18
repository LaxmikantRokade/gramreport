import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../ErrorBoundary';

function Boom(): React.ReactElement {
  throw new Error('render failure');
}

describe('ErrorBoundary', () => {
  it('shows a recoverable fallback instead of a blank screen', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );

    expect(screen.getByRole('heading', { name: /स्क्रीन लोड करता आली नाही/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reload/ })).toBeInTheDocument();
    expect(screen.getByText(/saved data is still on this device/i)).toBeInTheDocument();

    consoleError.mockRestore();
  });
});
