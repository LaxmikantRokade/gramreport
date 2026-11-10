import React, { useMemo } from 'react';
import { Village, Language } from '../../types';
import { storage } from '../../services/storage';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { translations } from '../../i18n/translations';
import { MapPin, Check, X, ShieldAlert, Sparkles } from 'lucide-react';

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
  const t = translations[lang];

  // Only active villages are selectable by residents
  const activeVillages = useMemo(() => {
    return storage.getVillages(false);
  }, []);

  const handleSelectVillage = (v: Village) => {
    storage.setSelectedVillage(v);
    onSelect(v);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-2xl max-w-sm sm:max-w-md w-full p-5 space-y-4 shadow-2xl animate-fade-in border border-emerald-900/10 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between pb-1 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-[#0F3822] flex items-center justify-center font-bold">
              <MapPin className="w-5 h-5 text-emerald-800" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#0F3822]">
                {lang === 'mr' ? 'गाव निवडा' : lang === 'hi' ? 'गाँव चुनें' : 'Select Village'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {t.activeVillagesOnlyNote || 'केवळ सक्रिय ग्रामपंचायती निवडीसाठी उपलब्ध आहेत.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-sm font-bold p-1 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isSupabaseConfigured && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {t.sampleVillageNotice || 'नमुना गाव नोंद (स्थानिक डेमो मोड)'}
            </span>
          </div>
        )}

        <div className="space-y-2 overflow-y-auto pr-1 flex-1">
          {activeVillages.length === 0 ? (
            <div className="p-6 text-center text-slate-500 text-xs">
              कोणतीही सक्रिय ग्रामपंचायत उपलब्ध नाही.
            </div>
          ) : (
            activeVillages.map((v) => {
              const isSelected = v.id === currentVillage.id;
              const displayName = lang === 'mr' ? v.nameMr : lang === 'hi' ? v.nameHi : v.nameEn;
              const district = lang === 'mr' ? v.districtMr : lang === 'hi' ? v.districtHi : v.districtEn;
              const taluka = v.taluka ? ` • ${v.taluka}` : '';

              return (
                <div
                  key={v.id}
                  onClick={() => handleSelectVillage(v)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                    isSelected
                      ? 'border-[#1E834B] bg-[#E8F5E9] ring-1 ring-[#1E834B]'
                      : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/30'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-sm font-bold text-slate-900">
                        {displayName}
                      </h4>
                      {isSelected && (
                        <span className="text-[10px] bg-emerald-700 text-white font-bold px-1.5 py-0.5 rounded">
                          {lang === 'mr' ? 'निवडलेले' : lang === 'hi' ? 'चयनित' : 'Active'}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500">
                      {lang === 'mr' ? 'जिल्हा' : lang === 'hi' ? 'ज़िला' : 'District'}: {district}{taluka} • PIN: {v.pincode}
                    </span>
                    {v.officePhone && (
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {lang === 'mr' ? 'फोन' : 'Phone'}: {v.officePhone}
                      </div>
                    )}
                  </div>
                  {isSelected && (
                    <div className="w-6 h-6 rounded-full bg-[#1E834B] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <p className="text-[11px] text-slate-400 text-center pt-2 border-t border-slate-100">
          {lang === 'mr' 
            ? 'ग्रामपंचायतीनुसार वॉर्ड, कर्मचारी आणि पाणी वेळापत्रक बदलतात.'
            : lang === 'hi'
            ? 'ग्राम पंचायत के अनुसार वार्ड, कर्मचारी और जलापूर्ति विवरण बदलते हैं।'
            : 'Wards, staff, and water schedules change according to the selected Gram Panchayat.'}
        </p>
      </div>
    </div>
  );
};
