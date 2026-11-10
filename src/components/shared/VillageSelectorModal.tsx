import React from 'react';
import { Village, Language } from '../../types';
import { DEMO_VILLAGES } from '../../services/storage';
import { MapPin, Check, X } from 'lucide-react';

interface VillageSelectorModalProps {
  currentVillage: Village;
  lang: Language;
  onSelect: (village: Village) => void;
  onClose: () => void;
}

export const VillageSelectorModal: React.FC<VillageSelectorModalProps> = ({
  currentVillage,
  lang,
  onSelect,
  onClose
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-sm sm:max-w-md w-full p-5 space-y-4 shadow-2xl animate-fade-in border border-emerald-900/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-[#0F3822] flex items-center justify-center font-bold">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#0F3822]">
                गाव निवडा (Select Village)
              </h3>
              <p className="text-[11px] text-slate-500">
                महाराष्ट्र ग्रामीण ग्रामपंचायत नेटवर्क
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-sm font-bold p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          {DEMO_VILLAGES.map((v) => {
            const isSelected = v.id === currentVillage.id;
            const displayName = lang === 'mr' ? v.nameMr : lang === 'hi' ? v.nameHi : v.nameEn;
            const district = lang === 'mr' ? v.districtMr : lang === 'hi' ? v.districtHi : v.districtEn;

            return (
              <div
                key={v.id}
                onClick={() => {
                  onSelect(v);
                  onClose();
                }}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                  isSelected
                    ? 'border-[#1E834B] bg-[#E8F5E9] ring-1 ring-[#1E834B]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {displayName}
                  </h4>
                  <span className="text-xs text-slate-500">
                    जिल्हा: {district} • पिनकोड: {v.pincode}
                  </span>
                </div>
                {isSelected && (
                  <div className="w-6 h-6 rounded-full bg-[#1E834B] text-white flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-slate-400 text-center">
          ग्रामपंचायतीनुसार वॉर्ड आणि विभागांची यादी बदलते.
        </p>
      </div>
    </div>
  );
};
