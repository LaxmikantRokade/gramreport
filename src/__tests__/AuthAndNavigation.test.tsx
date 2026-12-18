import React from 'react';
import { render, screen } from '@testing-library/react';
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
  wards: ['वॉर्ड १: बाजारपेठ'],
  departments: ['पाणीपुरवठा विभाग (Water)']
};

describe('Authentication UI & Role/Mode Guards', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    localStorage.clear();
  });

  it('LoginPortal blocks public staff registration and hides demo shortcuts in Supabase mode', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_DATA_SOURCE', 'supabase');
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');

    const { LoginPortal } = await import('../components/auth/LoginPortal');
    const user = userEvent.setup();

    render(
      <LoginPortal
        lang="en"
        onLanguageChange={vi.fn()}
        village={demoVillage}
        onResidentLoginSuccess={vi.fn()}
        onStaffLoginSuccess={vi.fn()}
        onContinueAsGuest={vi.fn()}
      />
    );

    // Quick demo fill button must not exist in live mode
    expect(screen.queryByText(/भरा \(Fill\)/i)).not.toBeInTheDocument();

    // Switch to Staff path -> must show Staff ID input, never demo staff list or prefilled 1234
    await user.click(screen.getByRole('button', { name: /Staff & Administration/i }));
    expect(screen.getByText(/Open registration for staff or admin roles is not allowed/i)).toBeInTheDocument();
    expect(screen.queryByText('GP-S-00010')).not.toBeInTheDocument();
  });

  it('App shows explicit config error banner and zero demo complaints when VITE_DATA_SOURCE=supabase lacks credentials', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_DATA_SOURCE', 'supabase');
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
    localStorage.clear();

    const { default: App } = await import('../App');
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/VITE_DATA_SOURCE=supabase/i);
    expect(screen.queryByText('#GR250421')).not.toBeInTheDocument();
  });

  it('App switches languages cleanly in demo mode', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_DATA_SOURCE', 'demo');
    localStorage.clear();

    const { default: App } = await import('../App');
    const user = userEvent.setup();

    render(<App />);

    const langSelect = await screen.findByLabelText('Select Language');
    await user.selectOptions(langSelect, 'en');
    expect(await screen.findByText(/Report an issue/i)).toBeInTheDocument();

    await user.selectOptions(langSelect, 'hi');
    expect(await screen.findByText(/शिकायत दर्ज करें/i)).toBeInTheDocument();
  });

  it('App restores staff dashboard role on mount when a staff session is persisted', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_DATA_SOURCE', 'demo');
    localStorage.clear();

    const { storage } = await import('../services/storage');
    storage.logoutResident();
    localStorage.setItem('gramreport_language', 'en');
    storage.loginStaff({
      id: 'staff-1',
      staffId: 'GP-S-00010',
      name: 'Test Admin',
      role: 'panchayat_admin',
      roleTitleMr: 'ग्रामसेवक',
      roleTitleEn: 'Panchayat Admin',
      villageId: 'shirur-rural',
      department: 'Administration',
      isActive: true
    });

    const { default: App } = await import('../App');
    render(<App />);

    expect(await screen.findByText(/Complaint Queue/i)).toBeInTheDocument();
  });

  it('ResidentProfile shows save toast in the newly selected language immediately', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_DATA_SOURCE', 'demo');
    localStorage.clear();

    const { storage } = await import('../services/storage');
    const demoResident = storage.getCurrentResident()!;
    const { ResidentProfile } = await import('../components/resident/ResidentProfile');
    const user = userEvent.setup();

    render(
      <ResidentProfile
        lang="mr"
        village={demoVillage}
        resident={demoResident}
        complaints={[]}
        onBack={vi.fn()}
        onLogout={vi.fn()}
        onUpdateResident={vi.fn()}
        onLanguageChange={vi.fn()}
        onNavigateTrack={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /माहिती बदला/i }));
    const selects = screen.getAllByRole('combobox');
    // Language selector is the second combobox (after Ward)
    await user.selectOptions(selects[selects.length - 1], 'en');
    await user.click(screen.getByRole('button', { name: /बदल जतन करा/i }));

    expect(await screen.findByText('Profile updated!')).toBeInTheDocument();
  });
});
