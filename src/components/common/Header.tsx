import React from 'react';
import { Language, Village, StaffUser, ResidentAccount } from '../../types';
import { translations } from '../../i18n/translations';
import { isSupabaseConfigured, getBackendStatus } from '../../services/supabaseClient';
import { Globe, Shield, MapPin, WifiOff, Users, UserCheck, User, LogIn, Database } from 'lucide-react';

interface HeaderProps {
  currentLang: Language;
  onLanguageChange: (lang: Language) => void;
  currentVillage: Village;
  onOpenVillageModal: () => void;
  staffUser: StaffUser | null;
  currentResident?: ResidentAccount | null;
  currentRole: 'resident' | 'staff';
  onToggleRole: () => void;
  onOpenProfile?: () => void;
  onOpenLogin?: () => void;
  isOnline: boolean;
  onToggleOnline: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentLang,
  onLanguageChange,
  currentVillage,
  onOpenVillageModal,
  staffUser,
  currentResident,
  currentRole,
  onToggleRole,
  onOpenProfile,
  onOpenLogin,
  isOnline,
  onToggleOnline
}) => {
  const t = translations[currentLang];

  const getVillageDisplayName = () => {
    if (currentLang === 'mr') return currentVillage.nameMr;
    if (currentLang === 'hi') return currentVillage.nameHi;
    return currentVillage.nameEn;
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0F3822] text-white shadow-md border-b border-[#165634]">
      {/* Top micro slogan banner matching visual reference */}
      <div className="bg-[#0A2617] px-4 py-1 text-center text-[11px] font-medium tracking-wide text-[#86EFAC] flex items-center justify-between">
        <span className="flex-1 text-center font-semibold truncate px-2">
          {t.villageTagline}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Backend Status indicator */}
          <span 
            title={getBackendStatus().statusMessage}
            className={`text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1 ${
              isSupabaseConfigured 
                ? 'bg-emerald-900 text-emerald-200 border border-emerald-700' 
                : 'bg-amber-950/80 text-amber-300 border border-amber-800/80'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isSupabaseConfigured ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            <span className="hidden sm:inline">
              {isSupabaseConfigured ? 'Supabase Live' : 'स्थानिक डेमो (Local Demo)'}
            </span>
          </span>

          {/* Offline simulator toggle button */}
          <button
            onClick={onToggleOnline}
            title="Click to simulate Online / Offline"
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
              isOnline 
                ? 'bg-emerald-950/80 text-emerald-300 hover:bg-emerald-900' 
                : 'bg-amber-500 text-black font-bold animate-pulse'
            }`}
          >
            {isOnline ? (
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Online
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <WifiOff className="w-3 h-3" />
                Offline
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Main App Bar */}
      <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
        {/* Logo and Brand */}
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 via-emerald-400 to-emerald-200 flex items-center justify-center shadow-inner text-[#0F3822] font-black text-lg">
            🌱
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-extrabold tracking-tight text-white drop-shadow-sm font-sans">
                GramReport
              </span>
              {currentRole === 'staff' && (
                <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#0F3822] text-[10px] font-bold tracking-wider uppercase">
                  Staff
                </span>
              )}
            </div>
            {/* Village Selector pill */}
            <button
              onClick={onOpenVillageModal}
              className="flex items-center gap-1 text-[11px] text-emerald-200 hover:text-white transition-colors"
            >
              <MapPin className="w-3 h-3 text-amber-400" />
              <span className="font-medium underline decoration-dotted">{getVillageDisplayName()}</span>
            </button>
          </div>
        </div>

        {/* Right Actions: Language & Auth/Profile pills */}
        <div className="flex items-center gap-1.5">
          {/* Resident Profile / Login Pill */}
          {currentRole === 'resident' && (
            currentResident ? (
              <button
                type="button"
                onClick={onOpenProfile}
                title="Resident Profile"
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#165634] hover:bg-[#1c6c41] text-emerald-100 border border-emerald-700/60 text-xs font-semibold cursor-pointer transition-all"
              >
                <div className="w-5 h-5 rounded-full bg-emerald-300 text-[#0F3822] flex items-center justify-center font-bold text-[10px]">
                  {currentResident.name.slice(0, 1).toUpperCase()}
                </div>
                <span className="hidden sm:inline font-mono text-[11px] text-amber-200">
                  {currentResident.residentId}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-xs"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>लॉगिन</span>
              </button>
            )
          )}

          {/* Language Selector Dropdown */}
          <div className="relative flex items-center bg-[#165634] rounded-lg p-0.5 border border-emerald-800">
            <Globe className="w-3.5 h-3.5 ml-1.5 text-emerald-300" />
            <select
              aria-label="Select Language"
              value={currentLang}
              onChange={(e) => onLanguageChange(e.target.value as Language)}
              className="bg-transparent text-white text-xs font-semibold py-1 px-1.5 focus:outline-none cursor-pointer"
            >
              <option value="mr" className="bg-[#0F3822] text-white">मराठी</option>
              <option value="hi" className="bg-[#0F3822] text-white">हिन्दी</option>
              <option value="en" className="bg-[#0F3822] text-white">English</option>
            </select>
          </div>

          {/* Role Boundary Switcher / Staff Button */}
          <button
            onClick={onToggleRole}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
              currentRole === 'staff'
                ? 'bg-amber-400 hover:bg-amber-300 text-[#0F3822] border-amber-300 shadow-sm'
                : 'bg-[#165634] hover:bg-[#1a683e] text-emerald-100 border-emerald-700/60'
            }`}
          >
            {currentRole === 'staff' ? (
              <>
                <UserCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{staffUser ? staffUser.name.split(' ')[0] : 'Staff'}</span>
              </>
            ) : (
              <>
                <Shield className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline">Staff Area</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
