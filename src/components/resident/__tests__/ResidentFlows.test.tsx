import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

const demoVillage = {
  id: 'shirur-rural',
  nameMr: 'गावकूडी (शिरूर)',
  nameHi: 'गावकूडी (शिरूर)',
  nameEn: 'Gawkudi (Shirur)',
  districtMr: 'पुणे',
  districtHi: 'पुणे',
  districtEn: 'Pune',
  pincode: '412210',
  wards: ['वॉर्ड १: बाजारपेठ', 'वॉर्ड २: गावठाण'],
  departments: ['पाणीपुरवठा विभाग (Water)']
};

describe('Resident Flows — TrackComplaint & NewComplaintForm', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    localStorage.clear();
  });

  it('TrackComplaint shows NOT_CONFIGURED error in misconfigured Supabase mode without demo fallback', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_DATA_SOURCE', 'supabase');
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');

    const { TrackComplaint } = await import('../TrackComplaint');
    const user = userEvent.setup();

    render(<TrackComplaint lang="en" onBack={vi.fn()} />);

    // Demo sample chips and default demo complaint must NOT appear in strict live mode.
    expect(screen.queryByText('TRK-9821-421')).not.toBeInTheDocument();

    const input = screen.getByLabelText('Tracking code');
    await user.type(input, 'TRK-0123456789abcdef0123456789abcdef');
    await user.click(screen.getByRole('button', { name: /Track Status/i }));

    expect(await screen.findByText(/NOT_CONFIGURED/i)).toBeInTheDocument();
  });

  it('NewComplaintForm validates fields and submits cleanly in demo mode', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_DATA_SOURCE', 'demo');
    localStorage.clear();

    const { NewComplaintForm } = await import('../NewComplaintForm');
    const onSuccess = vi.fn();
    const user = userEvent.setup();

    render(
      <NewComplaintForm
        lang="en"
        village={demoVillage}
        isOnline={true}
        onSuccess={onSuccess}
        onCancel={vi.fn()}
      />
    );

    // Trigger empty submit -> shows accessible alert errors
    await user.click(screen.getByRole('button', { name: /Submit Complaint/i }));
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.length).toBeGreaterThanOrEqual(2);
    expect(onSuccess).not.toHaveBeenCalled();

    // Fill valid complaint
    await user.type(screen.getByLabelText(/Issue Title/i), 'Broken street light near school');
    await user.type(
      screen.getByLabelText(/Detailed Description/i),
      'The street light near the main gate has been off for five days.'
    );
    await user.click(screen.getByRole('button', { name: /Submit Complaint/i }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    const [submittedComplaint, isOfflineQueued] = onSuccess.mock.calls[0];
    expect(isOfflineQueued).toBe(false);
    expect(submittedComplaint.id).toMatch(/^#GR\d{6}$/);
    expect(submittedComplaint.trackingToken).toMatch(/^TRK-[0-9a-f]{32}$/);
  });

  it('NewComplaintForm refuses offline fallback when backend is NOT_CONFIGURED in Supabase mode', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_DATA_SOURCE', 'supabase');
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
    localStorage.clear();

    const { NewComplaintForm } = await import('../NewComplaintForm');
    const { storage } = await import('../../../services/storage');
    const onSuccess = vi.fn();
    const user = userEvent.setup();

    render(
      <NewComplaintForm
        lang="en"
        village={demoVillage}
        isOnline={true}
        onSuccess={onSuccess}
        onCancel={vi.fn()}
      />
    );

    await user.type(screen.getByLabelText(/Issue Title/i), 'Water pipe burst in Ward 1');
    await user.type(
      screen.getByLabelText(/Detailed Description/i),
      'Main water supply pipeline burst near the market square.'
    );
    await user.click(screen.getByRole('button', { name: /Submit Complaint/i }));

    expect(await screen.findByText(/NOT_CONFIGURED/i)).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(storage.getOfflineQueue()).toHaveLength(0);
  });
});
