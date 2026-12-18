import React from 'react';
import { Announcement, EmergencyContact, Language, Village } from '../../types';
import { translations } from '../../i18n/translations';
import { isStrictLiveMode, isSupabaseConfigured } from '../../services/supabaseClient';
import { Bell, Phone, Clock, ShieldCheck, ArrowLeft, AlertCircle } from 'lucide-react';

interface AnnouncementsViewProps {
  lang: Language;
  village: Village;
  announcements: Announcement[];
  emergencyContacts: EmergencyContact[];
  onBack: () => void;
}

export const AnnouncementsView: React.FC<AnnouncementsViewProps> = ({
  lang,
  village,
  announcements,
  emergencyContacts,
  onBack
}) => {
  const t = translations[lang];

  return (
    <div className="max-w-md mx-auto sm:max-w-xl md:max-w-2xl px-4 pt-3 pb-24 space-y-5">
      {/* Top Header */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={t.backToHomeBtn}
          onClick={onBack}
          className="p-2 rounded-xl bg-white border border-slate-200 text-[#0F3822] hover:bg-slate-50 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-xl font-black text-[#0F3822] tracking-tight">
            {t.announcementsTitle} & {t.emergencyTitle}
          </h1>
          <p className="text-xs text-slate-500">
            {village.nameMr} • {lang === 'mr' ? 'ग्रामपंचायत घोषणा व संपर्क' : lang === 'hi' ? 'ग्राम पंचायत सूचना एवं संपर्क' : 'Panchayat Notices & Contacts'}
            {!isStrictLiveMode && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                {t.sampleNotice}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Emergency Contacts Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black text-[#0F3822] uppercase tracking-wider flex items-center gap-1.5">
            <Phone className="w-4 h-4 text-emerald-600" />
            <span>{t.emergencyTitle}</span>
          </h2>
          <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
            {t.sampleNotice}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {emergencyContacts.map((contact) => {
            const cleanNumber = contact.phone.split('/')[0].replace(/[^0-9]/g, '');

            return (
              <div
                key={contact.id}
                className="card-tactile p-3 flex flex-col justify-between hover:border-emerald-400 transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-1">
                    <h3 className="text-xs font-bold text-slate-800">
                      {lang === 'mr' ? contact.nameMr : lang === 'hi' ? contact.nameHi : contact.nameEn}
                    </h3>
                    <span className="text-[10px] text-slate-500 flex items-center gap-1 shrink-0">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {contact.availableHours}
                    </span>
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-[#0F3822]">
                    {contact.phone}
                  </span>
                  <a
                    href={`tel:${cleanNumber}`}
                    className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 hover:bg-emerald-800 active:scale-95 transition-all shadow-sm"
                  >
                    <Phone className="w-3 h-3" />
                    <span>{t.callNow}</span>
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Village Announcements Section */}
      <div className="space-y-3">
        <h2 className="text-sm font-black text-[#0F3822] uppercase tracking-wider flex items-center gap-1.5">
          <Bell className="w-4 h-4 text-emerald-600" />
          <span>{t.announcementsTitle}</span>
        </h2>

        <div className="space-y-3">
          {announcements.map((ann) => (
            <div key={ann.id} className="card-tactile overflow-hidden">
              {ann.imageUrl && (
                <div className="h-40 w-full relative">
                  <img
                    src={ann.imageUrl}
                    alt={ann.titleMr}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <span className="text-[10px] font-bold bg-[#1E834B] text-white px-2 py-0.5 rounded-full">
                      {ann.date}
                    </span>
                    <h3 className="text-sm sm:text-base font-bold mt-1 text-white leading-tight drop-shadow-sm">
                      {lang === 'mr' ? ann.titleMr : lang === 'hi' ? ann.titleHi : ann.titleEn}
                    </h3>
                  </div>
                </div>
              )}

              <div className="p-4 space-y-2">
                {!ann.imageUrl && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                      {ann.date}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      प्रसारक: {ann.authorName}
                    </span>
                  </div>
                )}
                <p className="text-xs text-slate-700 leading-relaxed">
                  {lang === 'mr' ? ann.contentMr : lang === 'hi' ? ann.contentHi : ann.contentEn}
                </p>
                <div className="text-[10px] text-slate-400 pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span>जारीकर्ता: {ann.authorName}</span>
                  <span className="flex items-center gap-1">
                    {isStrictLiveMode && isSupabaseConfigured ? (
                      <span className="text-emerald-700 font-semibold flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-emerald-600" /> {t.verifiedPanchayat}
                      </span>
                    ) : (
                      <span className="text-amber-800 bg-amber-100 font-bold px-1.5 py-0.5 rounded text-[9px]">
                        {t.sampleNotice}
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
