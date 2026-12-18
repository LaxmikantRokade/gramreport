import React, { useState, useMemo } from 'react';
import { VillageUpdate, Language, Village, StaffUser } from '../../types';
import { translations } from '../../i18n/translations';
import { isStrictLiveMode, isSupabaseConfigured } from '../../services/supabaseClient';
import { 
  ArrowLeft, 
  Droplets, 
  AlertTriangle, 
  XCircle, 
  Wrench, 
  Megaphone, 
  MapPin, 
  Clock, 
  Calendar, 
  Filter, 
  PlusCircle,
  ShieldCheck
} from 'lucide-react';

interface VillageUpdatesPageProps {
  updates: VillageUpdate[];
  village: Village;
  lang: Language;
  staffUser: StaffUser | null;
  onBack: () => void;
  onNavigateWaterManager?: () => void;
}

export const VillageUpdatesPage: React.FC<VillageUpdatesPageProps> = ({
  updates,
  village,
  lang,
  staffUser,
  onBack,
  onNavigateWaterManager
}) => {
  const t = translations[lang];

  // Filter States
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedWard, setSelectedWard] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<'all' | 'today' | 'tomorrow' | 'upcoming'>('all');

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  }, []);

  const filteredUpdates = useMemo(() => {
    return updates.filter((u) => {
      // Type filter
      if (selectedType !== 'all') {
        if (selectedType === 'water' && !u.type.startsWith('water_')) return false;
        if (selectedType === 'delays' && u.type !== 'water_delayed' && u.type !== 'water_cancelled') return false;
        if (selectedType === 'maintenance' && u.type !== 'maintenance') return false;
        if (selectedType === 'general' && u.type !== 'general') return false;
      }
      // Ward filter
      if (selectedWard !== 'all') {
        const matchesWard = u.ward.includes(selectedWard) || u.ward.includes('Entire Village') || u.ward.includes('संपूर्ण गाव');
        if (!matchesWard) return false;
      }
      // Date filter
      if (selectedDate !== 'all') {
        const uDateStr = u.date.includes('-') ? u.date : u.publishedAt ? u.publishedAt.split('T')[0] : '';
        if (selectedDate === 'today' && uDateStr && uDateStr !== todayStr) return false;
        if (selectedDate === 'tomorrow' && uDateStr && uDateStr !== tomorrowStr) return false;
        if (selectedDate === 'upcoming' && uDateStr && uDateStr < todayStr) return false;
      }
      return true;
    });
  }, [updates, selectedType, selectedWard, selectedDate, todayStr, tomorrowStr]);

  const getTypeMeta = (type: VillageUpdate['type']) => {
    switch (type) {
      case 'water_delayed':
        return {
          icon: AlertTriangle,
          label: lang === 'mr' ? 'पाणीपुरवठा विलंब' : lang === 'hi' ? 'जलापूर्ति विलंबित' : 'Water Delayed',
          badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
          accentBorder: 'border-l-4 border-l-amber-500'
        };
      case 'water_cancelled':
        return {
          icon: XCircle,
          label: lang === 'mr' ? 'पाणीपुरवठा रद्द' : lang === 'hi' ? 'जलापूर्ति रद्द' : 'Supply Cancelled',
          badgeClass: 'bg-red-100 text-red-900 border-red-300 font-bold',
          accentBorder: 'border-l-4 border-l-red-600'
        };
      case 'maintenance':
        return {
          icon: Wrench,
          label: lang === 'mr' ? 'दुरुस्ती / देखभाल' : lang === 'hi' ? 'रखरखाव' : 'Maintenance',
          badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
          accentBorder: 'border-l-4 border-l-slate-600'
        };
      case 'water_supply':
        return {
          icon: Droplets,
          label: lang === 'mr' ? 'पाणीपुरवठा' : lang === 'hi' ? 'जलापूर्ति' : 'Water Schedule',
          badgeClass: 'bg-blue-100 text-blue-900 border-blue-300',
          accentBorder: 'border-l-4 border-l-blue-600'
        };
      case 'general':
      default:
        return {
          icon: Megaphone,
          label: lang === 'mr' ? 'ग्रामपंचायत सूचना' : lang === 'hi' ? 'ग्राम पंचायत सूचना' : 'Panchayat Notice',
          badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
          accentBorder: 'border-l-4 border-l-emerald-600'
        };
    }
  };

  const isWaterManager = staffUser && (staffUser.role === 'water_manager' || staffUser.role === 'admin' || staffUser.role === 'gram_sevak');

  return (
    <div className="max-w-md mx-auto sm:max-w-xl md:max-w-2xl px-4 pt-3 pb-24 space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={t.backToHomeBtn}
            onClick={onBack}
            className="p-2 rounded-xl bg-white border border-slate-200 text-[#0F3822] hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-[#0F3822] tracking-tight">
              {t.allUpdatesTitle}
            </h1>
            <p className="text-[11px] text-slate-500">
              {village.nameMr} • {lang === 'mr' ? 'ताज्या घडामोडी व पाणी वेळापत्रक' : lang === 'hi' ? 'नवीनतम अपडेट व जलापूर्ति समय सारिणी' : 'Latest Village & Water Supply Updates'}
              {!isStrictLiveMode && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                  {t.sampleNotice}
                </span>
              )}
            </p>
          </div>
        </div>

        {isWaterManager && onNavigateWaterManager && (
          <button
            onClick={onNavigateWaterManager}
            className="px-2.5 py-1.5 rounded-xl bg-[#0F3822] text-amber-300 text-xs font-bold hover:bg-[#165634] active:scale-95 transition-all flex items-center gap-1 shadow-sm shrink-0"
          >
            <Droplets className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">पाणी व्यवस्थापन</span>
          </button>
        )}
      </div>

      {/* Filter Tabs & Ward Dropdown */}
      <div className="card-tactile p-3 space-y-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {[
            { id: 'all', label: t.filterAllTypes },
            { id: 'water', label: t.filterWaterOnly },
            { id: 'delays', label: t.filterDelaysOnly },
            { id: 'maintenance', label: t.filterMaintenance },
            { id: 'general', label: t.filterGeneral }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSelectedType(tab.id)}
              className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all text-xs cursor-pointer ${
                selectedType === tab.id
                  ? 'bg-[#0F3822] text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Ward & Date Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-100 text-xs">
          {/* Ward Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1 shrink-0">
              <Filter className="w-3 h-3 text-slate-400" />
              <span>प्रभाग:</span>
            </span>
            <select
              value={selectedWard}
              onChange={(e) => setSelectedWard(e.target.value)}
              className="flex-1 p-1.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-[#1E834B]"
            >
              <option value="all">सर्व वॉर्ड / प्रभाग (All Areas)</option>
              {village.wards.map((w) => (
                <option key={w} value={w.split(':')[0]}>{w}</option>
              ))}
            </select>
          </div>

          {/* Date Selector */}
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-[11px] font-bold">
            {[
              { id: 'all', label: t.filterAllDates },
              { id: 'today', label: t.filterToday },
              { id: 'tomorrow', label: t.filterTomorrow },
              { id: 'upcoming', label: t.filterUpcoming }
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedDate(d.id as any)}
                className={`flex-1 py-1 rounded text-center transition-all cursor-pointer ${
                  selectedDate === d.id
                    ? 'bg-white text-[#0F3822] shadow-2xs font-black'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Updates List (Newest-first) */}
      <div className="space-y-3">
        {filteredUpdates.length === 0 ? (
          <div className="card-tactile p-8 text-center text-slate-500 text-xs">
            <p>{t.noUpdatesAvailable}</p>
          </div>
        ) : (
          filteredUpdates.map((update) => {
            const meta = getTypeMeta(update.type);
            const Icon = meta.icon;
            const title = lang === 'mr' ? update.titleMr : lang === 'hi' ? update.titleHi : update.titleEn;
            const content = lang === 'mr' ? update.contentMr : lang === 'hi' ? update.contentHi : update.contentEn;
            const isEntireVillage = update.ward.includes('Entire Village') || update.ward.includes('संपूर्ण गाव');

            return (
              <div
                key={update.id}
                className={`card-tactile p-4 ${meta.accentBorder} space-y-2.5 hover:shadow-md transition-all`}
              >
                {/* Header row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${meta.badgeClass}`}>
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{meta.label}</span>
                    </span>

                    {/* Area Scope Badge */}
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      isEntireVillage 
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}>
                      {isEntireVillage ? `🌐 ${t.allVillageTag}` : `📍 ${update.ward}`}
                    </span>

                    {update.isUrgent && (
                      <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-black uppercase tracking-wider">
                        तातडीचे (Urgent)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500 shrink-0">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span>{update.date}</span>
                  </div>
                </div>

                {/* Title */}
                <h2 className="text-sm sm:text-base font-black text-slate-900 leading-snug">
                  {title}
                </h2>

                {/* Detailed Content */}
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-normal bg-[#FAF9F5] p-3 rounded-xl border border-[#EBE7D8]">
                  {content}
                </p>

                {/* Ward & Timing Info Pill */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 flex-wrap gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-slate-800">
                    <MapPin className="w-3.5 h-3.5 text-[#1E834B] shrink-0" />
                    <span>{update.ward}</span>
                  </div>

                  {update.timeRange && (
                    <div className="flex items-center gap-1.5 bg-[#E8F5E9] text-[#0F3822] px-2.5 py-1 rounded-lg font-bold text-xs">
                      <Clock className="w-3.5 h-3.5 text-[#1E834B]" />
                      <span>{update.timeRange}</span>
                    </div>
                  )}
                </div>

                {/* Signature footer */}
                <div className="pt-1 text-[10px] text-slate-400 flex items-center justify-between">
                  <span>जारीकर्ता: <strong>{update.authorName}</strong> ({update.authorRole})</span>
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
            );
          })
        )}
      </div>
    </div>
  );
};
