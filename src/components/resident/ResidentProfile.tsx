import React, { useState } from 'react';
import { ResidentAccount, Language, Village, Complaint } from '../../types';
import { translations } from '../../i18n/translations';
import { storage } from '../../services/storage';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { 
  User, 
  Phone, 
  MapPin, 
  Globe, 
  Copy, 
  Check, 
  Edit3, 
  LogOut, 
  ArrowLeft, 
  ShieldCheck, 
  AlertCircle, 
  CheckCircle2,
  FileText,
  Clock
} from 'lucide-react';

interface ResidentProfileProps {
  resident: ResidentAccount;
  village: Village;
  lang: Language;
  onLanguageChange: (lang: Language) => void;
  complaints: Complaint[];
  onBack: () => void;
  onLogout: () => void;
  onUpdateResident: (updated: ResidentAccount) => void;
  onNavigateTrack: (complaintId?: string) => void;
}

export const ResidentProfile: React.FC<ResidentProfileProps> = ({
  resident,
  village,
  lang,
  onLanguageChange,
  complaints,
  onBack,
  onLogout,
  onUpdateResident,
  onNavigateTrack
}) => {
  const t = translations[lang];

  const activeWards = storage.getActiveWardNames(village.id, lang);
  const wardOptions = activeWards.includes(resident.ward) 
    ? activeWards 
    : [resident.ward, ...activeWards];

  const [copiedId, setCopiedId] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(resident.name);
  const [editWard, setEditWard] = useState(resident.ward);
  const [editLang, setEditLang] = useState<Language>(resident.preferredLanguage || lang);

  // Change phone state
  const [isChangingPhone, setIsChangingPhone] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [phoneChangeError, setPhoneChangeError] = useState<string | null>(null);
  const [phoneChangeSuccess, setPhoneChangeSuccess] = useState(false);

  // Unlinked drafts
  const unlinkedCount = storage.getUnlinkedDraftsCount();
  const [draftLinkedSuccess, setDraftLinkedSuccess] = useState<string | null>(null);

  const handleCopyId = () => {
    navigator.clipboard.writeText(resident.residentId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;

    const updated = storage.updateResidentProfile(resident.authUid, {
      name: editName.trim(),
      ward: editWard,
      preferredLanguage: editLang
    });

    if (editLang !== lang) {
      onLanguageChange(editLang);
    }

    onUpdateResident(updated);
    setIsEditing(false);
  };

  const handleChangePhoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneChangeError(null);

    const res = storage.changeResidentPhone(resident.authUid, newPhone, currentPin);
    if (!res.success) {
      setPhoneChangeError(res.error || 'Failed to change phone');
      return;
    }

    setPhoneChangeSuccess(true);
    const updated = storage.getCurrentResident();
    if (updated) {
      onUpdateResident(updated);
    }
    setTimeout(() => {
      setIsChangingPhone(false);
      setPhoneChangeSuccess(false);
      setCurrentPin('');
      setNewPhone('');
    }, 2000);
  };

  const handleLinkLocalDrafts = () => {
    const res = storage.linkDraftsToResident(resident.authUid, resident.name);
    setDraftLinkedSuccess(`${res.linkedCount} मसुदे / तक्रारी खात्याशी जोडल्या!`);
    setTimeout(() => setDraftLinkedSuccess(null), 3000);
  };

  return (
    <div className="max-w-md mx-auto sm:max-w-xl md:max-w-2xl px-4 pt-3 pb-24 space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="p-2 rounded-xl bg-white border border-slate-200 text-[#0F3822] hover:bg-slate-50 transition-colors flex items-center gap-1.5 text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.backToHomeBtn}</span>
        </button>

        <button
          onClick={onLogout}
          className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t.signOutBtn}</span>
        </button>
      </div>

      {/* Profile Card */}
      <div className="card-tactile-elevated p-5 space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-[#0F3822] text-amber-300 flex items-center justify-center font-black text-xl shadow-md">
              {resident.name.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                {t.residentRole}
              </span>
              <h1 className="text-base sm:text-lg font-black text-[#0F3822]">
                {resident.name}
              </h1>
              <span className="text-xs text-slate-500 block">
                +91 {resident.phone}
              </span>
              {!resident.isVerified && (
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                    <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
                    {lang === 'mr' ? 'अपडताळित फोन (डेमो खाते)' : lang === 'hi' ? 'असत्यापित फ़ोन (डेमो खाता)' : 'Unverified Phone (Demo Account)'}
                  </span>
                </div>
              )}
            </div>
          </div>

          <button
            onClick={() => setIsEditing(!isEditing)}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1 shadow-2xs"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#1E834B]" />
            <span className="hidden sm:inline">{t.editProfileBtn}</span>
          </button>
        </div>

        {/* Resident ID Reference Card */}
        <div className="p-3.5 rounded-xl bg-[#F8F6F0] border border-[#E3DFC9] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
              {t.yourResidentIdLabel}
            </span>
            <span className="text-base font-black text-[#0F3822] font-mono tracking-wide">
              {resident.residentId}
            </span>
          </div>

          <button
            onClick={handleCopyId}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#0F3822] hover:bg-slate-50 flex items-center gap-1 shadow-2xs cursor-pointer"
          >
            {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedId ? t.copy : t.copy}</span>
          </button>
        </div>

        {/* Warning: Unverified demo phone status */}
        {!resident.isVerified && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/90 text-amber-950 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-bold text-[11px] block text-amber-900">
                {lang === 'mr' ? 'मोबाईल पडताळणी प्रलंबित (SMS Gateway Pending)' : 'Phone Verification Pending (SMS Gateway)'}
              </span>
              <p className="text-[10px] text-amber-800 leading-relaxed">
                {t.unverifiedPhoneNotice || 'सुरक्षा नोंद: प्रत्यक्ष एसएमएस द्वारे पडताळणी झालेली नसल्यामुळे हे खाते अधिकृत शासकीय सत्यापित खाते नाही.'}
              </p>
            </div>
          </div>
        )}

        {/* Info Grid */}
        <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100">
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 block mb-0.5">प्रभाग / वॉर्ड:</span>
            <span className="font-bold text-slate-800">{resident.ward}</span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 block mb-0.5">गाव:</span>
            <span className="font-bold text-slate-800">{village.nameMr}</span>
          </div>
        </div>

        {/* Actions row: Change Phone */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
          <button
            onClick={() => setIsChangingPhone(!isChangingPhone)}
            className="text-xs font-semibold text-[#1E834B] hover:underline flex items-center gap-1"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>{t.changePhoneBtn}</span>
          </button>

          <span className="text-[10px] text-slate-400">
            नोंदणी: {new Date(resident.createdAt).toLocaleDateString('en-GB')}
          </span>
        </div>
      </div>

      {/* Edit Profile Form Modal */}
      {isEditing && (
        <form onSubmit={handleSaveProfile} className="card-tactile p-4 space-y-3 animate-fade-in">
          <h3 className="text-xs font-bold text-[#0F3822] uppercase tracking-wider">
            {t.editProfileBtn}
          </h3>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {t.residentNameLabel}
            </label>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                {t.wardAreaLabel}
              </label>
              <select
                value={editWard}
                onChange={(e) => setEditWard(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800"
              >
                {wardOptions.map(w => (
                  <option key={w} value={w}>
                    {w} {!activeWards.includes(w) ? (lang === 'mr' ? ' (सध्या निष्क्रिय)' : ' (Currently Inactive)') : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                {t.preferredLangLabel}
              </label>
              <select
                value={editLang}
                onChange={(e) => setEditLang(e.target.value as Language)}
                className="w-full p-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800"
              >
                <option value="mr">मराठी</option>
                <option value="hi">हिन्दी</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="btn-primary py-1.5 px-4 text-xs font-bold"
            >
              {t.saveChangesBtn}
            </button>
          </div>
        </form>
      )}

      {/* Change Phone Form Modal */}
      {isChangingPhone && (
        <form onSubmit={handleChangePhoneSubmit} className="card-tactile p-4 space-y-3 animate-fade-in bg-amber-50/40 border-amber-200">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-amber-950 uppercase tracking-wider">
              {t.changePhoneBtn}
            </h3>
            <button
              type="button"
              onClick={() => setIsChangingPhone(false)}
              className="text-slate-400 text-xs"
            >
              ✕
            </button>
          </div>

          {phoneChangeError && (
            <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
              <span>{phoneChangeError}</span>
            </div>
          )}

          {phoneChangeSuccess && (
            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs flex items-center gap-1.5 font-bold">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>मोबाईल क्रमांक यशस्वीरित्या अद्यतनित झाला!</span>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {t.currentPinConfirmLabel}
            </label>
            <input
              type="password"
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
              placeholder="१२३४"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {t.newPhoneLabel}
            </label>
            <input
              type="tel"
              maxLength={10}
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="उदा. 9822998877"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsChangingPhone(false)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="btn-primary py-1.5 px-4 text-xs font-bold"
            >
              {t.saveChangesBtn}
            </button>
          </div>
        </form>
      )}

      {/* Unlinked Drafts Section if any */}
      {unlinkedCount > 0 && (
        <div className="card-tactile p-3.5 bg-amber-50/80 border-amber-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-700 shrink-0" />
            <div>
              <h4 className="text-xs font-bold text-amber-950">
                या डिव्हाइसवर {unlinkedCount} स्थानिक मसुदा आढळला
              </h4>
              <p className="text-[10px] text-amber-800">
                तो तुमच्या खात्याशी जोडल्यास सर्व डिव्हाइसवर सुरक्षित राहील.
              </p>
            </div>
          </div>
          <button
            onClick={handleLinkLocalDrafts}
            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer"
          >
            जोडा
          </button>
        </div>
      )}

      {draftLinkedSuccess && (
        <div className="p-2.5 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold text-center">
          ✓ {draftLinkedSuccess}
        </div>
      )}

      {/* My Complaints Overview */}
      <div className="card-tactile p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-[#0F3822] uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#1E834B]" />
            <span>{t.myComplaintsTitle} ({complaints.length})</span>
          </h3>
          <button
            onClick={() => onNavigateTrack()}
            className="text-xs font-bold text-[#1E834B] hover:underline"
          >
            {t.viewAll} →
          </button>
        </div>

        {complaints.length === 0 ? (
          <p className="text-xs text-slate-400 italic text-center py-2">
            {t.noComplaintsYet}
          </p>
        ) : (
          <div className="space-y-2">
            {complaints.map((c) => (
              <div
                key={c.id}
                onClick={() => onNavigateTrack(c.id)}
                className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-slate-100/80 transition-all flex items-center justify-between cursor-pointer"
              >
                <div>
                  <span className="text-[10px] font-mono font-bold text-[#0F3822]">
                    {c.id}
                  </span>
                  <h4 className="text-xs font-bold text-slate-800 truncate max-w-[200px] sm:max-w-xs">
                    {c.title}
                  </h4>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  c.status === 'resolved' 
                    ? 'bg-emerald-100 text-emerald-800' 
                    : c.status === 'in_progress' 
                    ? 'bg-blue-100 text-blue-800' 
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Local Demo Safeguard Banner */}
      <div className="p-3 rounded-xl bg-slate-100 text-[11px] text-slate-600 flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          {t.demoNoticeAlert}
        </p>
      </div>
    </div>
  );
};
