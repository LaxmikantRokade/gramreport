import React, { useState } from 'react';
import { Language, Village, ResidentAccount, StaffUser } from '../../types';
import { translations } from '../../i18n/translations';
import { storage } from '../../services/storage';
import { getBackendStatus, isStrictLiveMode, isSupabaseConfigured } from '../../services/supabaseClient';
import { supabaseService } from '../../services/supabaseService';
import { 
  Users, 
  Shield, 
  Lock, 
  KeyRound, 
  ArrowRight, 
  Copy, 
  Check, 
  CheckCircle2, 
  AlertCircle, 
  Globe, 
  MapPin, 
  Phone, 
  User, 
  Droplets,
  Building,
  UserCheck,
  FileText,
  RotateCcw,
  AlertTriangle
} from 'lucide-react';

interface LoginPortalProps {
  lang: Language;
  onLanguageChange: (newLang: Language) => void;
  village: Village;
  onResidentLoginSuccess: (account: ResidentAccount) => void;
  onStaffLoginSuccess: (staff: StaffUser) => void;
  onContinueAsGuest: () => void;
  initialPath?: 'resident' | 'staff';
}

export const LoginPortal: React.FC<LoginPortalProps> = ({
  lang,
  onLanguageChange,
  village,
  onResidentLoginSuccess,
  onStaffLoginSuccess,
  onContinueAsGuest,
  initialPath = 'resident'
}) => {
  const t = translations[lang];

  // Top level path: 'resident' | 'staff'
  const [activePath, setActivePath] = useState<'resident' | 'staff'>(initialPath);

  // Resident view state: 'signin' | 'signup' | 'recover' | 'success'
  const [residentMode, setResidentMode] = useState<'signin' | 'signup' | 'recover' | 'success'>('signin');

  // Resident Sign In Form
  const [loginPhoneOrId, setLoginPhoneOrId] = useState('');
  const [loginPassword, setLoginPassword] = useState(isStrictLiveMode ? '' : '1234');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Resident Sign Up Form
  const activeWards = isStrictLiveMode ? (village.wards || []) : storage.getActiveWardNames(village.id, lang);
  const [signupName, setSignupName] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupLang, setSignupLang] = useState<Language>(lang);
  const [signupWard, setSignupWard] = useState(activeWards[0] || '');
  const [signupPassword, setSignupPassword] = useState(isStrictLiveMode ? '' : '1234');
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);
  const [signupError, setSignupError] = useState<string | null>(null);
  const [newlyCreatedAccount, setNewlyCreatedAccount] = useState<ResidentAccount | null>(null);
  const [copiedResidentId, setCopiedResidentId] = useState(false);

  // Resident Recovery Form
  const [recoverPhone, setRecoverPhone] = useState('');
  const [recoverPin, setRecoverPin] = useState(isStrictLiveMode ? '' : '1234');
  const [recoverResult, setRecoverResult] = useState<ResidentAccount | null>(null);
  const [recoverError, setRecoverError] = useState<string | null>(null);
  const [isFindingAccount, setIsFindingAccount] = useState(false);
  const [isContinuingAccount, setIsContinuingAccount] = useState(false);

  // Staff Login State (never expose demo staff roster in live mode)
  const staffAccounts = isStrictLiveMode ? [] : storage.getStaffAccounts();
  const [selectedStaffId, setSelectedStaffId] = useState(isStrictLiveMode ? '' : (staffAccounts[0]?.id || 'staff-01'));
  const [staffPasscode, setStaffPasscode] = useState(isStrictLiveMode ? '' : '1234');
  const [staffError, setStaffError] = useState<string | null>(null);

  // Draft Link Prompt State
  const [showDraftPrompt, setShowDraftPrompt] = useState(false);
  const [pendingLoggedInResident, setPendingLoggedInResident] = useState<ResidentAccount | null>(null);

  // --- Handlers ---
  const handleResidentSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    if (!loginPhoneOrId.trim()) {
      setLoginError(lang === 'mr' ? 'कृपया मोबाईल क्र. किंवा निवासी ID प्रविष्ट करा.' : 'Please enter mobile number or Resident ID.');
      return;
    }

    if (isStrictLiveMode) {
      if (!isSupabaseConfigured) {
        setLoginError(getBackendStatus().statusMessage);
        return;
      }
      const res = await supabaseService.signInResident(loginPhoneOrId, loginPassword);
      if (res.error) {
        setLoginError(res.error);
        return;
      }
      if (res.account) {
        storage.loginResidentSession(res.account);
        const unlinkedCount = storage.getUnlinkedDraftsCount();
        if (unlinkedCount > 0) {
          setPendingLoggedInResident(res.account);
          setShowDraftPrompt(true);
        } else {
          onResidentLoginSuccess(res.account);
        }
      }
      return;
    }

    const res = storage.loginResident(loginPhoneOrId, loginPassword);
    if (res.error) {
      setLoginError(res.error);
      return;
    }

    if (res.account) {
      const unlinkedCount = storage.getUnlinkedDraftsCount();
      if (unlinkedCount > 0) {
        setPendingLoggedInResident(res.account);
        setShowDraftPrompt(true);
      } else {
        onResidentLoginSuccess(res.account);
      }
    }
  };

  const handleResidentSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError(null);

    if (isStrictLiveMode) {
      const liveRes = await supabaseService.signUpResident({
        name: signupName.trim(),
        phone: signupPhone,
        password: signupPassword,
        ward: signupWard,
        villageId: village.id,
        preferredLanguage: signupLang
      });
      setSignupError(
        liveRes.error ||
          'Live SMS OTP verification is not configured yet. Public account registration is disabled.'
      );
      return;
    }

    if (!signupName.trim() || signupName.trim().length < 3) {
      setSignupError(lang === 'mr' ? 'कृपया पूर्ण नाव प्रविष्ट करा.' : 'Please enter full name.');
      return;
    }

    const clean = signupPhone.replace(/[^0-9]/g, '').slice(-10);
    if (clean.length < 10) {
      setSignupError(lang === 'mr' ? 'कृपया १० अंकी वैध मोबाईल क्रमांक प्रविष्ट करा.' : 'Please enter 10-digit mobile number.');
      return;
    }

    if (!isPhoneVerified) {
      setSignupError(lang === 'mr' ? 'कृपया पुढे जाण्यापूर्वी स्थानिक डेमो चाचणी पर्याय निवडा.' : 'Please select demo test simulation before proceeding.');
      return;
    }

    // Since real SMS/OTP provider is not yet configured, create local demo account
    // Never present unverified public accounts as real, verified accounts.
    const res = storage.createResidentAccount({
      name: signupName.trim(),
      phone: clean,
      preferredLanguage: signupLang,
      ward: signupWard,
      villageId: village.id,
      password: signupPassword
    });

    if (res.error) {
      setSignupError(res.error);
      return;
    }

    if (res.account) {
      storage.loginResidentSession(res.account);
      setNewlyCreatedAccount(res.account);
      setResidentMode('success');
    }
  };

  const handleResidentRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isFindingAccount) return;
    setRecoverError(null);
    setRecoverResult(null);

    if (isStrictLiveMode) {
      // Real phone recovery requires an SMS OTP provider to verify phone ownership.
      // Truthfully report that recovery is unavailable rather than searching local demo data
      // or claiming an account was verified.
      setRecoverError(t.recoveryUnavailableError);
      return;
    }

    const clean = recoverPhone.replace(/[^0-9]/g, '').slice(-10);
    if (clean.length < 10) {
      setRecoverError(lang === 'mr' ? 'कृपया १० अंकी वैध मोबाईल क्रमांक प्रविष्ट करा.' : lang === 'hi' ? 'कृपया १० अंकों का वैध मोबाइल नंबर दर्ज करें।' : 'Please enter 10-digit mobile number.');
      return;
    }

    if (!recoverPin.trim()) {
      setRecoverError(lang === 'mr' ? 'कृपया सुरक्षा पासकोड प्रविष्ट करा.' : lang === 'hi' ? 'कृपया सुरक्षा पासकोड दर्ज करें।' : 'Please enter security passcode.');
      return;
    }

    setIsFindingAccount(true);
    try {
      const res = storage.recoverResidentAccount(clean, recoverPin);
      if (res.error) {
        setRecoverError(res.error);
        return;
      }

      if (res.account) {
        setRecoverResult(res.account);
      }
    } catch (err: any) {
      setRecoverError(err?.message || (lang === 'mr' ? 'खाते शोधताना त्रुटी आली.' : 'Error finding account.'));
    } finally {
      setIsFindingAccount(false);
    }
  };

  const handleContinueWithRecoveredAccount = async (account: ResidentAccount) => {
    if (isContinuingAccount) return;
    setIsContinuingAccount(true);
    setRecoverError(null);

    try {
      // Persist the resident session in storage
      storage.loginResidentSession(account);

      // Check for unlinked anonymous complaint drafts
      const unlinkedCount = storage.getUnlinkedDraftsCount();
      if (unlinkedCount > 0) {
        setPendingLoggedInResident(account);
        setShowDraftPrompt(true);
      } else {
        // Complete resident login and navigate to home screen
        onResidentLoginSuccess(account);
      }
    } catch (err: any) {
      setRecoverError(
        err?.message || 
        (lang === 'mr' ? 'खात्यात प्रवेश करताना त्रुटी आली.' : lang === 'hi' ? 'खाते में प्रवेश करते समय त्रुटि हुई।' : 'Error entering account.')
      );
    } finally {
      setIsContinuingAccount(false);
    }
  };

  const handleStaffSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError(null);

    if (isStrictLiveMode) {
      if (!isSupabaseConfigured) {
        setStaffError(getBackendStatus().statusMessage);
        return;
      }
      const res = await supabaseService.signInStaff(selectedStaffId, staffPasscode);
      if (res.error) {
        setStaffError(res.error);
        return;
      }
      if (res.staff) {
        storage.loginStaff(res.staff);
        onStaffLoginSuccess(res.staff);
      }
      return;
    }

    const staff = staffAccounts.find(s => s.id === selectedStaffId || s.staffId === selectedStaffId);
    if (!staff) {
      setStaffError(lang === 'mr' ? 'कर्मचारी खाते आढळले नाही.' : 'Staff account not found.');
      return;
    }

    if (staff.isActive === false) {
      setStaffError(lang === 'mr' 
        ? 'हे कर्मचारी खाते प्रशासकाद्वारे निष्क्रिय करण्यात आले आहे. कृपया पंचायत ॲडमिनशी संपर्क साधा.' 
        : 'This staff account has been deactivated by administrator. Please contact Panchayat Admin.');
      return;
    }

    const expectedPasscode = staff.passcodeHash || '1234';
    if (staffPasscode.trim() !== expectedPasscode) {
      setStaffError(lang === 'mr' ? 'चुकीचा सुरक्षा पासकोड.' : 'Invalid staff passcode.');
      return;
    }

    onStaffLoginSuccess(staff);
  };

  const handleCopyResidentId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedResidentId(true);
    setTimeout(() => setCopiedResidentId(false), 2000);
  };

  const handleConfirmLinkDrafts = () => {
    if (pendingLoggedInResident) {
      storage.linkDraftsToResident(pendingLoggedInResident.authUid, pendingLoggedInResident.name);
      setShowDraftPrompt(false);
      onResidentLoginSuccess(pendingLoggedInResident);
    }
  };

  const handleSkipLinkDrafts = () => {
    if (pendingLoggedInResident) {
      setShowDraftPrompt(false);
      onResidentLoginSuccess(pendingLoggedInResident);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F6F0] px-4 py-6 sm:py-10 max-w-md mx-auto sm:max-w-xl md:max-w-2xl font-sans">
      {/* Top Brand & Language Bar */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 via-emerald-400 to-emerald-200 flex items-center justify-center shadow-inner text-[#0F3822] font-black text-lg">
            🌱
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#0F3822] leading-tight">
              GramReport
            </h2>
            <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
              <MapPin className="w-3 h-3 text-[#1E834B]" />
              <span>{village.nameMr} ({village.nameEn})</span>
            </div>
          </div>
        </div>

        {/* Language Switcher */}
        <div className="flex items-center bg-white rounded-xl border border-slate-200 px-2 py-1 shadow-2xs">
          <Globe className="w-3.5 h-3.5 text-[#1E834B] mr-1" />
          <select
            aria-label="Language selection"
            value={lang}
            onChange={(e) => onLanguageChange(e.target.value as Language)}
            className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
          >
            <option value="mr">मराठी</option>
            <option value="hi">हिन्दी</option>
            <option value="en">English</option>
          </select>
        </div>
      </div>

      {/* Main Card */}
      <div className="card-tactile-elevated p-5 sm:p-6 space-y-5">
        {/* Header */}
        <div className="text-center space-y-1">
          <h1 className="text-xl sm:text-2xl font-black text-[#0F3822] tracking-tight">
            {t.loginPortalTitle}
          </h1>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {t.loginPortalSubtitle}
          </p>
        </div>

        {/* Two Separate Paths Tab Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl">
          <button
            type="button"
            onClick={() => {
              setActivePath('resident');
              setLoginError(null);
            }}
            className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activePath === 'resident'
                ? 'bg-white text-[#0F3822] shadow-sm ring-1 ring-[#0F3822]/10'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4 text-[#1E834B]" />
            <span>{t.residentPathTab}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActivePath('staff');
              setStaffError(null);
            }}
            className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activePath === 'staff'
                ? 'bg-[#0F3822] text-amber-300 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>{t.staffPathTab}</span>
          </button>
        </div>

        {/* ================= RESIDENT PATH ================= */}
        {activePath === 'resident' && (
          <div className="space-y-4 animate-fade-in">
            {/* Resident Sub-tab Navigation */}
            {residentMode !== 'success' && (
              <div className="flex border-b border-slate-200 text-xs font-bold text-slate-500">
                <button
                  type="button"
                  onClick={() => {
                    setResidentMode('signin');
                    setLoginError(null);
                  }}
                  className={`pb-2 px-3 border-b-2 transition-colors cursor-pointer ${
                    residentMode === 'signin'
                      ? 'border-[#1E834B] text-[#0F3822]'
                      : 'border-transparent hover:text-slate-800'
                  }`}
                >
                  {t.residentSignInTab}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResidentMode('signup');
                    setSignupError(null);
                  }}
                  className={`pb-2 px-3 border-b-2 transition-colors cursor-pointer ${
                    residentMode === 'signup'
                      ? 'border-[#1E834B] text-[#0F3822]'
                      : 'border-transparent hover:text-slate-800'
                  }`}
                >
                  {t.residentSignUpTab}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResidentMode('recover');
                    setRecoverError(null);
                  }}
                  className={`pb-2 px-3 border-b-2 transition-colors cursor-pointer ml-auto text-[11px] ${
                    residentMode === 'recover'
                      ? 'border-amber-500 text-amber-900'
                      : 'border-transparent text-slate-400 hover:text-slate-600'
                  }`}
                >
                  {t.residentRecoverTab}
                </button>
              </div>
            )}

            {/* Path description */}
            {residentMode !== 'success' && (
              <p className="text-[11px] text-slate-500 bg-[#FAF9F5] p-2.5 rounded-xl border border-slate-200/70">
                🌱 <strong>नागरिक कक्ष:</strong> {t.residentPathDesc}
              </p>
            )}

            {/* 1. RESIDENT SIGN IN VIEW */}
            {residentMode === 'signin' && (
              <form onSubmit={handleResidentSignIn} className="space-y-3.5">
                {loginError && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
                    {t.mobileNumberLabel} / {t.yourResidentIdLabel}
                  </label>
                  <input
                    type="text"
                    value={loginPhoneOrId}
                    onChange={(e) => setLoginPhoneOrId(e.target.value)}
                    placeholder="उदा. 9822012345 किंवा GR-U-000108"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 bg-[#FDFCFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B] font-semibold"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-[#0F3822] uppercase tracking-wider">
                      {t.securityPinLabel}
                    </label>
                    <button
                      type="button"
                      onClick={() => setResidentMode('recover')}
                      className="text-[11px] font-semibold text-[#1E834B] hover:underline"
                    >
                      {t.forgotIdLink}
                    </button>
                  </div>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder={isStrictLiveMode ? '••••••••' : t.securityPinPlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 bg-[#FDFCFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B] font-mono font-bold"
                  />
                </div>

                {/* Quick demo account shortcut (demo mode only) */}
                {!isStrictLiveMode && (
                  <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-[11px] text-emerald-950 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold">चाचणी नमुना खाते:</span> तुषार कांबळे (`9822012345` / `GR-U-000108`)
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginPhoneOrId('9822012345');
                        setLoginPassword('1234');
                      }}
                      className="px-2 py-1 rounded bg-white border border-emerald-300 text-emerald-800 text-[10px] font-bold hover:bg-emerald-100 cursor-pointer shrink-0"
                    >
                      भरा (Fill)
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  className="btn-primary w-full py-3 px-4 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <Lock className="w-4 h-4 text-amber-300" />
                  <span>{t.signInBtn}</span>
                </button>
              </form>
            )}

            {/* 2. RESIDENT SIGN UP VIEW */}
            {residentMode === 'signup' && (
              <form onSubmit={handleResidentSignUp} className="space-y-3.5">
                {/* Truthful SMS Gateway & Demo Signup Status Banner */}
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-amber-900">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                    <span>{t.smsNotConfiguredTitle}</span>
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    {t.smsNotConfiguredDesc}
                  </p>
                </div>

                {signupError && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{signupError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
                    {t.residentNameLabel} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder={t.residentNamePlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 bg-[#FDFCFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B] font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
                    {t.mobileNumberLabel} <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <span className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-xs font-bold text-slate-600 flex items-center">
                      +91
                    </span>
                    <input
                      type="tel"
                      maxLength={10}
                      value={signupPhone}
                      onChange={(e) => {
                        setSignupPhone(e.target.value);
                        setIsPhoneVerified(false);
                      }}
                      placeholder={t.mobileNumberPlaceholder}
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 bg-[#FDFCFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B] font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
                      {t.wardAreaLabel} <span className="text-red-500">*</span>
                    </label>
                    {activeWards.length > 0 ? (
                      <select
                        value={signupWard}
                        onChange={(e) => setSignupWard(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                      >
                        {activeWards.map(w => (
                          <option key={w} value={w}>{w}</option>
                        ))}
                      </select>
                    ) : (
                      <div className="p-2 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-800">
                        {t.noWardsFound}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
                      {t.preferredLangLabel}
                    </label>
                    <select
                      value={signupLang}
                      onChange={(e) => setSignupLang(e.target.value as Language)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                    >
                      <option value="mr">मराठी</option>
                      <option value="hi">हिन्दी</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
                    {t.securityPinLabel} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    maxLength={6}
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder={t.securityPinPlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 bg-[#FDFCFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B] font-mono font-bold"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    ℹ️ {t.securityPinHint}
                  </p>
                </div>

                {/* Verification Box: Demo OTP */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-700" />
                      {t.demoVerificationTitle}
                    </span>
                    <span className="text-[9px] font-mono font-bold bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.5 rounded">
                      SMS Provider: Not Configured
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {t.demoVerificationDesc}
                  </p>
                  {isPhoneVerified ? (
                    <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>{t.phoneVerifiedBadge}</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const clean = signupPhone.replace(/[^0-9]/g, '').slice(-10);
                        if (clean.length < 10) {
                          setSignupError(lang === 'mr' ? 'कृपया आधी १० अंकी मोबाईल क्रमांक प्रविष्ट करा.' : 'Please enter 10-digit mobile first.');
                          return;
                        }
                        setIsPhoneVerified(true);
                        setSignupError(null);
                      }}
                      className="w-full py-2 px-3 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold transition-all cursor-pointer border border-amber-300"
                    >
                      {t.verifyDemoOtpBtn}
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn-primary w-full py-3 px-4 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <UserCheck className="w-4 h-4 text-amber-300" />
                  <span>{t.createAccountBtn}</span>
                </button>
              </form>
            )}

            {/* 3. RESIDENT RECOVERY VIEW */}
            {residentMode === 'recover' && (
              <form onSubmit={handleResidentRecover} className="space-y-3.5">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-xs font-bold text-[#0F3822] uppercase tracking-wider">
                    {t.residentRecoverTab}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setResidentMode('signin');
                      setRecoverError(null);
                      setRecoverResult(null);
                    }}
                    className="text-[11px] font-semibold text-[#1E834B] hover:underline"
                  >
                    ← {t.backToSignIn}
                  </button>
                </div>

                {/* Truthful SMS Gateway & Recovery Status Banner */}
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-amber-900">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                    <span>{t.recoverySmsNotConfiguredTitle}</span>
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    {t.recoverySmsNotConfiguredDesc}
                  </p>
                </div>

                <p className="text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  🔒 <strong>सुरक्षा नियम:</strong> केवळ नाव किंवा फोनवरून कोणाचीही माहिती उघड केली जात नाही. खाते मालकी सिद्ध करण्यासाठी थेट एसएमएस ओटीपी पडताळणी आवश्यक आहे.
                </p>

                {recoverError && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-2">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span className="leading-relaxed font-medium">{recoverError}</span>
                    </div>
                    <div className="pt-2 border-t border-amber-200/80 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setResidentMode('signin');
                          setRecoverError(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-[11px] font-bold hover:bg-amber-100 cursor-pointer"
                      >
                        ← {t.backToSignIn}
                      </button>
                      <button
                        type="button"
                        onClick={onContinueAsGuest}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-950 text-[11px] font-bold hover:bg-amber-200 cursor-pointer"
                      >
                        {t.continueAsGuest} →
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
                    {t.mobileNumberLabel} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={recoverPhone}
                    onChange={(e) => setRecoverPhone(e.target.value)}
                    placeholder="उदा. 9822012345"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 bg-[#FDFCFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B] font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
                    {t.securityPinLabel} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    maxLength={6}
                    value={recoverPin}
                    onChange={(e) => setRecoverPin(e.target.value)}
                    placeholder="उदा. 1234"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 bg-[#FDFCFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B] font-mono font-bold"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isFindingAccount}
                  className="btn-secondary w-full py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isFindingAccount ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-[#1E834B] border-t-transparent rounded-full animate-spin" />
                      <span>{t.findingAccount}</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-4 h-4 text-[#1E834B]" />
                      <span>{t.recoverAccountBtn}</span>
                    </>
                  )}
                </button>

                {/* Local Demo Account Result Card (Only in pure local demo mode) */}
                {recoverResult && !isSupabaseConfigured && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-2.5 animate-fade-in">
                    <div className="flex items-center gap-2 text-amber-950 font-bold text-xs">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{t.demoAccountFoundTitle}</span>
                    </div>

                    <p className="text-[11px] text-amber-800 bg-white/80 p-2 rounded-xl border border-amber-200">
                      {t.demoAccountNotice}
                    </p>

                    <div className="bg-white p-3 rounded-xl border border-amber-200 space-y-1">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">
                        {t.yourResidentIdLabel}
                      </span>
                      <span className="text-base font-black text-[#0F3822] font-mono block">
                        {recoverResult.residentId}
                      </span>
                      <span className="text-xs text-slate-600 block">
                        {lang === 'mr' ? 'नाव' : lang === 'hi' ? 'नाम' : 'Name'}: <strong>{recoverResult.name}</strong> • {lang === 'mr' ? 'वॉर्ड' : lang === 'hi' ? 'वार्ड' : 'Ward'}: <strong>{recoverResult.ward}</strong>
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={isContinuingAccount}
                      onClick={() => handleContinueWithRecoveredAccount(recoverResult)}
                      className="btn-primary w-full py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isContinuingAccount ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>{t.signingIn}</span>
                        </>
                      ) : (
                        <>
                          <span>{t.continueWithDemoAccountBtn}</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </form>
            )}

            {/* 4. RESIDENT SIGN UP SUCCESS VIEW */}
            {residentMode === 'success' && newlyCreatedAccount && (
              <div className="space-y-4 text-center py-2 animate-fade-in">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 className="w-8 h-8" />
                </div>

                <div>
                  <h3 className="text-lg font-black text-[#0F3822]">
                    {t.accountCreatedSuccessTitle}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t.accountCreatedDesc}
                  </p>
                </div>

                {/* Friendly Resident ID Display Card */}
                <div className="p-4 rounded-2xl bg-[#F8F6F0] border-2 border-[#1E834B]/30 text-left space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      {t.yourResidentIdLabel}
                    </span>
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full">
                      {t.unverifiedPhoneBadge}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xl font-black text-[#0F3822] font-mono tracking-wider">
                      {newlyCreatedAccount.residentId}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyResidentId(newlyCreatedAccount.residentId)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#0F3822] hover:bg-slate-50 flex items-center gap-1 shadow-2xs"
                    >
                      {copiedResidentId ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedResidentId ? '✓' : t.copy}</span>
                    </button>
                  </div>
                  <div className="pt-2 border-t border-slate-200/80 text-[11px] text-slate-600 space-y-0.5">
                    <div>नाव: <strong>{newlyCreatedAccount.name}</strong></div>
                    <div>वॉर्ड: <strong>{newlyCreatedAccount.ward}</strong></div>
                    <div>मोबाईल: <strong>+91 {newlyCreatedAccount.phone}</strong></div>
                  </div>
                </div>

                <p className="text-[11px] text-amber-900 bg-amber-50 p-2.5 rounded-xl border border-amber-200/80 text-left">
                  ⚠️ <strong>{t.unverifiedPhoneNotice}</strong> {t.saveResidentIdHint}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    const unlinked = storage.getUnlinkedDraftsCount();
                    if (unlinked > 0) {
                      setPendingLoggedInResident(newlyCreatedAccount);
                      setShowDraftPrompt(true);
                    } else {
                      onResidentLoginSuccess(newlyCreatedAccount);
                    }
                  }}
                  className="btn-primary w-full py-3 px-4 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <span>{t.proceedToHomeBtn}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* ================= STAFF PATH ================= */}
        {activePath === 'staff' && (
          <div className="space-y-4 animate-fade-in">
            {/* Restricted warning banner */}
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">
                  {t.noStaffSignupNotice}
                </p>
                <p className="text-[11px] text-amber-800">
                  सामान्य नागरिकांनी येथे प्रवेश करू नये. कर्मचाऱ्यांच्या भूमिका सर्व्हरद्वारे पूर्व-मर्यादित केलेल्या आहेत.
                </p>
              </div>
            </div>

            {staffError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{staffError}</span>
              </div>
            )}

            <form onSubmit={handleStaffSignIn} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-2">
                  {t.staffIdInputLabel} {isStrictLiveMode ? '' : '(Select Authorized Profile)'}
                </label>

                {isStrictLiveMode ? (
                  <input
                    type="text"
                    value={selectedStaffId}
                    onChange={(e) => setSelectedStaffId(e.target.value)}
                    placeholder={t.staffIdPlaceholder || 'उदा. GP-S-00010'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 bg-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#0F3822]"
                  />
                ) : (
                /* Provisioned Demo Staff Accounts List */
                <div className="space-y-2">
                  {staffAccounts.map((account) => {
                    const isSelected = selectedStaffId === account.id;
                    const isWater = account.role === 'water_manager';
                    const isAdmin = account.role === 'panchayat_admin' || account.role === 'admin' || account.role === 'sarpanch' || account.role === 'gram_sevak';
                    const isActive = account.isActive !== false;

                    return (
                      <div
                        key={account.id}
                        onClick={() => setSelectedStaffId(account.id)}
                        className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                          !isActive
                            ? 'border-slate-200 bg-slate-50 opacity-60'
                            : isSelected
                              ? 'border-[#1E834B] bg-[#E8F5E9] ring-2 ring-[#1E834B] shadow-sm'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${
                            !isActive 
                              ? 'bg-slate-200 text-slate-600'
                              : isWater ? 'bg-blue-100 text-blue-900' : isAdmin ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                          }`}>
                            {isWater ? <Droplets className="w-4 h-4" /> : isAdmin ? <Shield className="w-4 h-4" /> : <Building className="w-4 h-4" />}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h4 className="text-xs font-bold text-slate-800">
                                {account.name}
                              </h4>
                              <span className="text-[9px] font-mono font-bold bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded">
                                {account.staffId || account.id}
                              </span>
                              {!isActive && (
                                <span className="text-[9px] font-bold bg-red-100 text-red-700 px-1 py-0.2 rounded">
                                  {lang === 'mr' ? 'निष्क्रिय' : 'Inactive'}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-500 block">
                              {account.roleTitleMr} • {account.department}
                            </span>
                          </div>
                        </div>

                        {isSelected && isActive && (
                          <UserCheck className="w-4 h-4 text-[#1E834B]" />
                        )}
                      </div>
                    );
                  })}
                </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
                  {t.staffPasscodeLabel}
                </label>
                <input
                  type="password"
                  value={staffPasscode}
                  onChange={(e) => setStaffPasscode(e.target.value)}
                  placeholder={isStrictLiveMode ? '••••••••' : t.staffPasscodePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 bg-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#0F3822]"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  {lang === 'mr' ? 'सुरक्षा नियम: अधिकृत कर्मचाऱ्यांनी ॲडमिनकडून मिळालेला पासकोड प्रविष्ट करावा.' : 'Security Rule: Authorized staff should enter their provisioned security passcode.'}
                </span>
              </div>

              <button
                type="submit"
                className="btn-primary w-full py-3 px-4 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer bg-[#0F3822] hover:bg-[#165634] shadow-md text-amber-300"
              >
                <KeyRound className="w-4 h-4" />
                <span>{t.staffSignInBtn}</span>
              </button>
            </form>
          </div>
        )}

        {/* Continue as Guest option for residents */}
        <div className="pt-2 border-t border-slate-100 text-center">
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 hover:underline"
          >
            {t.continueAsGuest} →
          </button>
        </div>
      </div>

      {/* Draft Linking Consent Modal */}
      {showDraftPrompt && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl animate-fade-in border border-emerald-900/10">
            <div className="flex items-center gap-2.5 text-[#0F3822]">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black">
                  {t.linkDraftsPromptTitle}
                </h3>
                <span className="text-[10px] text-slate-500">स्थानिक मसुदा समन्वय</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {t.linkDraftsPromptDesc}
            </p>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700">
              खाते: <strong>{pendingLoggedInResident?.residentId}</strong> ({pendingLoggedInResident?.name})
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleConfirmLinkDrafts}
                className="btn-primary w-full py-2.5 px-3 text-xs font-bold"
              >
                {t.linkDraftsConfirmBtn}
              </button>
              <button
                type="button"
                onClick={handleSkipLinkDrafts}
                className="btn-secondary w-full py-2 px-3 text-xs font-semibold"
              >
                {t.linkDraftsSkipBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
