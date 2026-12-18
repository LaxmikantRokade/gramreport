import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('App smoke test', () => {
  it('renders the resident home screen in demo mode', async () => {
    render(<App />);

    expect((await screen.findAllByText(/GramReport/i)).length).toBeGreaterThan(0);
    // The primary resident action must be present on first paint.
    expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
  });
});
