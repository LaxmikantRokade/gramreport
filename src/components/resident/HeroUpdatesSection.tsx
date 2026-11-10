import React, { useState } from 'react';
import { VillageUpdate, Language } from '../../types';
import { translations } from '../../i18n/translations';
import { 
  Droplets, 
  AlertTriangle, 
  XCircle, 
  Wrench, 
  Megaphone, 
  ChevronLeft, 
  ChevronRight, 
  ArrowRight,
  Clock,
  MapPin,
  Calendar
} from 'lucide-react';

interface HeroUpdatesSectionProps {
  updates: VillageUpdate[];
  lang: Language;
  onSeeAllUpdates: () => void;
  onSelectUpdate?: (update: VillageUpdate) => void;
}

export const HeroUpdatesSection: React.FC<HeroUpdatesSectionProps> = ({
  updates,
  lang,
  onSeeAllUpdates,
  onSelectUpdate
}) => {
  const t = translations[lang];
  const [currentIndex, setCurrentIndex] = useState(0);

  // If no updates available, show clean empty state
  if (!updates || updates.length === 0) {
    return (
      <div className="card-tactile p-3.5 bg-[#FAF8F2] border-[#E8E4D5] text-center text-xs text-slate-500">
        <p className="font-medium">{t.noUpdatesAvailable}</p>
      </div>
    );
  }

  const currentUpdate = updates[Math.min(currentIndex, updates.length - 1)];

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : updates.length - 1));
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIndex((prev) => (prev < updates.length - 1 ? prev + 1 : 0));
  };

  // Accessible type metadata with distinct icon, label and border styling (not color alone)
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
          label: lang === 'mr' ? 'पाणीपुरवठा वेळापत्रक' : lang === 'hi' ? 'जलापूर्ति समय सारिणी' : 'Water Schedule',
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

  const meta = getTypeMeta(currentUpdate.type);
  const Icon = meta.icon;

  const displayTitle = lang === 'mr' ? currentUpdate.titleMr : lang === 'hi' ? currentUpdate.titleHi : currentUpdate.titleEn;
  const displayContent = lang === 'mr' ? currentUpdate.contentMr : lang === 'hi' ? currentUpdate.contentHi : currentUpdate.contentEn;

  return (
    <div className="space-y-1.5">
      {/* Section Header with Carousel Controls and See All link */}
      <div className="flex items-center justify-between px-0.5">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
          <h2 className="text-xs font-bold text-[#0F3822] uppercase tracking-wider">
            {t.latestUpdatesTitle}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {updates.length > 1 && (
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5 shadow-2xs">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous update"
                className="p-1 rounded hover:bg-slate-100 text-slate-600 active:scale-95 transition-all"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-mono font-bold text-slate-500 px-1">
                {currentIndex + 1}/{updates.length}
              </span>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next update"
                className="p-1 rounded hover:bg-slate-100 text-slate-600 active:scale-95 transition-all"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onSeeAllUpdates}
            className="text-[11px] font-bold text-[#1E834B] hover:underline flex items-center gap-0.5 shrink-0"
          >
            <span>{t.seeAllUpdates}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Featured Update Card (Warm ivory/forest-green style with subtle tactile depth) */}
      <div
        onClick={() => onSelectUpdate ? onSelectUpdate(currentUpdate) : onSeeAllUpdates()}
        className={`card-tactile p-3.5 ${meta.accentBorder} bg-gradient-to-r from-white via-white to-[#FAF8F2] cursor-pointer hover:border-emerald-500/40 hover:shadow-md transition-all relative overflow-hidden group`}
      >
        {/* Top Badges & Timing row */}
        <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
          <div className="flex items-center gap-1.5">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${meta.badgeClass}`}>
              <Icon className="w-3 h-3 shrink-0" />
              <span>{meta.label}</span>
            </span>

            {currentUpdate.isUrgent && (
              <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-black uppercase tracking-wider animate-pulse">
                तातडीचे (Urgent)
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Calendar className="w-3 h-3 text-slate-400" />
            <span>{currentUpdate.date}</span>
          </div>
        </div>

        {/* Title */}
        <h3 className="text-sm font-black text-slate-900 group-hover:text-[#0F3822] transition-colors leading-snug">
          {displayTitle}
        </h3>

        {/* Message snippet */}
        <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
          {displayContent}
        </p>

        {/* Ward & Timing Pill Bar */}
        <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600 flex-wrap gap-1">
          <div className="flex items-center gap-1.5 font-medium">
            <MapPin className="w-3.5 h-3.5 text-[#1E834B] shrink-0" />
            <span className="font-bold text-slate-800 truncate max-w-[170px] sm:max-w-xs">
              {currentUpdate.ward}
            </span>
          </div>

          {currentUpdate.timeRange && (
            <div className="flex items-center gap-1 bg-[#F1EFEA] text-[#0F3822] px-2 py-0.5 rounded-md font-bold text-[10px]">
              <Clock className="w-3 h-3 text-[#1E834B]" />
              <span>{currentUpdate.timeRange}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
