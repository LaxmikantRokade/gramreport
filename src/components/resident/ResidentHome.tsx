import React from 'react';
import { Complaint, Announcement, EmergencyContact, Language, Village, VillageUpdate } from '../../types';
import { translations } from '../../i18n/translations';
import { Badge } from '../common/Badge';
import { HeroUpdatesSection } from './HeroUpdatesSection';
import { PlusCircle, Search, PhoneCall, ChevronRight, AlertTriangle, ShieldCheck, MapPin } from 'lucide-react';

interface ResidentHomeProps {
  lang: Language;
  village: Village;
  complaints: Complaint[];
  announcements: Announcement[];
  emergencyContacts: EmergencyContact[];
  villageUpdates: VillageUpdate[];
  onNavigateNew: () => void;
  onNavigateTrack: (complaintId?: string) => void;
  onNavigateAnnouncements: () => void;
  onNavigateVillageUpdates: () => void;
}

export const ResidentHome: React.FC<ResidentHomeProps> = ({
  lang,
  village,
  complaints,
  announcements,
  emergencyContacts,
  villageUpdates,
  onNavigateNew,
  onNavigateTrack,
  onNavigateAnnouncements,
  onNavigateVillageUpdates
}) => {
  const t = translations[lang];
  const [quickTrackInput, setQuickTrackInput] = React.useState('');

  const handleQuickTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickTrackInput.trim()) {
      onNavigateTrack(quickTrackInput.trim());
    }
  };

  return (
    <div className="space-y-4 pb-24 max-w-md mx-auto sm:max-w-xl md:max-w-2xl px-4 pt-3">
      {/* Visual Reference Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#0F3822] text-white shadow-md border border-[#165634]">
        <div className="absolute inset-0 opacity-25 mix-blend-overlay">
          <img
            src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80"
            alt="Rural village"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="relative p-5 z-10">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-900/80 border border-emerald-600/50 text-emerald-200 text-xs font-medium mb-3">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{village.nameMr} ({village.nameEn})</span>
          </div>

          <h1 className="text-2xl font-black tracking-tight text-white leading-tight">
            {t.greetingResident} <span className="text-amber-300">{lang === 'mr' ? 'ग्रामस्थ' : lang === 'hi' ? 'नागरिक' : 'Citizen'}</span>
          </h1>
          <p className="text-emerald-100 text-xs sm:text-sm mt-1 max-w-sm leading-relaxed">
            {t.residentWelcomeDesc}
          </p>

          {/* Prominent CTA Button matching image */}
          <button
            onClick={onNavigateNew}
            className="mt-4 w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 active:scale-[0.99] text-white font-bold text-base shadow-lg shadow-emerald-900/40 border border-emerald-400/40 transition-all"
          >
            <PlusCircle className="w-5 h-5 text-amber-200" />
            <span>+ {t.reportIssueBtn}</span>
          </button>
        </div>
      </div>

      {/* Prominent Latest Village Updates Hero Section */}
      <HeroUpdatesSection
        updates={villageUpdates}
        lang={lang}
        onSeeAllUpdates={onNavigateVillageUpdates}
        onSelectUpdate={() => onNavigateVillageUpdates()}
      />

      {/* Quick Track Input Bar */}
      <form onSubmit={handleQuickTrackSubmit} className="card-tactile p-3 flex items-center gap-2">
        <Search className="w-4 h-4 text-[#64748B] ml-1 shrink-0" />
        <input
          type="text"
          value={quickTrackInput}
          onChange={(e) => setQuickTrackInput(e.target.value)}
          placeholder={t.enterComplaintIdPlaceholder}
          className="flex-1 bg-transparent text-xs sm:text-sm text-[#1A2E22] placeholder-[#94A3B8] focus:outline-none font-medium"
        />
        <button
          type="submit"
          className="px-3 py-1.5 rounded-lg bg-[#0F3822] text-white text-xs font-semibold hover:bg-[#165634] active:scale-95 transition-all"
        >
          {t.trackBtn}
        </button>
      </form>

      {/* My Complaints Section matching Visual Reference */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F3822] flex items-center gap-1.5">
            <span>{t.myComplaintsTitle}</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#E8F5E9] text-[#1E834B] font-semibold">
              {complaints.length}
            </span>
          </h2>
          <button 
            onClick={() => onNavigateTrack()}
            className="text-xs font-semibold text-[#1E834B] hover:underline flex items-center"
          >
            {t.viewAll} <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {complaints.length === 0 ? (
          <div className="card-tactile p-6 text-center text-[#64748B] text-xs">
            <p>{t.noComplaintsYet}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {complaints.slice(0, 3).map((complaint) => (
              <div
                key={complaint.id}
                onClick={() => onNavigateTrack(complaint.trackingToken || complaint.id)}
                className="card-tactile p-3 flex items-center gap-3 cursor-pointer hover:border-emerald-500/40 hover:shadow-md transition-all group"
              >
                {/* Photo Thumbnail matching reference */}
                <div className="w-14 h-14 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                  {complaint.photoUrl ? (
                    <img
                      src={complaint.photoUrl}
                      alt={complaint.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#F1EFEA] text-[#0F3822] text-xs font-bold">
                      {complaint.category.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-[#0F3822] tracking-wide">
                      {complaint.id}
                    </span>
                    <Badge type="status" value={complaint.status} lang={lang} size="sm" />
                  </div>
                  <h3 className="text-xs font-bold text-slate-800 truncate mt-0.5">
                    {complaint.title}
                  </h3>
                  <div className="flex items-center gap-1.5 text-[10px] text-[#64748B] mt-1">
                    <MapPin className="w-3 h-3 text-[#1E834B]" />
                    <span className="truncate">{complaint.ward}</span>
                  </div>
                </div>

                <ChevronRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#0F3822] transition-colors" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Announcements Section */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F3822]">
            {t.announcementsTitle}
          </h2>
          <button
            onClick={onNavigateAnnouncements}
            className="text-xs font-semibold text-[#1E834B] hover:underline flex items-center"
          >
            {t.viewAll} <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {announcements.slice(0, 1).map((ann) => (
          <div
            key={ann.id}
            onClick={onNavigateAnnouncements}
            className="card-tactile overflow-hidden cursor-pointer hover:shadow-md transition-all"
          >
            {ann.imageUrl && (
              <div className="h-32 w-full relative">
                <img
                  src={ann.imageUrl}
                  alt={ann.titleMr}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute bottom-2 left-3 right-3 text-white">
                  <span className="text-[10px] font-semibold bg-emerald-600 px-2 py-0.5 rounded-full">
                    {ann.date}
                  </span>
                  <h3 className="text-sm font-bold mt-1 text-white leading-snug drop-shadow-sm">
                    {lang === 'mr' ? ann.titleMr : lang === 'hi' ? ann.titleHi : ann.titleEn}
                  </h3>
                </div>
              </div>
            )}
            <div className="p-3 bg-white">
              <p className="text-xs text-slate-600 line-clamp-2">
                {lang === 'mr' ? ann.contentMr : lang === 'hi' ? ann.contentHi : ann.contentEn}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Emergency Contacts Section matching Visual Reference */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F3822]">
            {t.emergencyTitle}
          </h2>
          <span className="text-[10px] text-amber-700 bg-amber-100 font-semibold px-2 py-0.5 rounded-md">
            {t.sampleNotice}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {emergencyContacts.slice(0, 2).map((contact) => (
            <a
              key={contact.id}
              href={`tel:${contact.phone.replace(/[^0-9]/g, '')}`}
              className="card-tactile p-3 flex flex-col justify-between hover:border-emerald-500/50 hover:bg-[#F9FAF8] transition-all group"
            >
              <div>
                <div className="w-8 h-8 rounded-full bg-emerald-100 text-[#0F3822] flex items-center justify-center mb-1.5 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                  <PhoneCall className="w-4 h-4" />
                </div>
                <h4 className="text-xs font-bold text-slate-800 leading-tight">
                  {lang === 'mr' ? contact.nameMr : lang === 'hi' ? contact.nameHi : contact.nameEn}
                </h4>
              </div>
              <div className="mt-2 text-xs font-black text-[#1E834B]">
                {contact.phone}
              </div>
            </a>
          ))}
        </div>
      </div>

      {/* Citizen Privacy Assurance Banner */}
      <div className="rounded-xl p-3 bg-[#E8F5E9] border border-emerald-200 flex items-start gap-2.5 text-xs text-[#0F3822]">
        <ShieldCheck className="w-5 h-5 text-[#1E834B] shrink-0 mt-0.5" />
        <div>
          <h4 className="font-bold text-xs">{t.privacyNoticeTitle}</h4>
          <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
            {t.privacyNoticeBody}
          </p>
        </div>
      </div>
    </div>
  );
};
