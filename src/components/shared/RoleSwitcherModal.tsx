import React from 'react';
import { StaffUser, Language } from '../../types';
import { translations } from '../../i18n/translations';
import { isStrictLiveMode } from '../../services/supabaseClient';
import { Shield, User, Lock, ArrowRight, X, AlertTriangle } from 'lucide-react';

interface RoleSwitcherModalProps {
  currentRole: 'resident' | 'staff';
  staffUser: StaffUser | null;
  lang: Language;
  onSelectResident: () => void;
  onOpenStaffAuth: () => void;
  onClose: () => void;
}

export const RoleSwitcherModal: React.FC<RoleSwitcherModalProps> = ({
  currentRole,
  staffUser,
  lang,
  onSelectResident,
  onOpenStaffAuth,
  onClose
}) => {
  const t = translations[lang];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-sm sm:max-w-md w-full p-5 space-y-4 shadow-2xl animate-fade-in border border-emerald-900/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#0F3822]">
                भूमिका व सुरक्षा सीमा (Role Boundary)
              </h3>
              <p className="text-[11px] text-slate-500">
                GramReport Role-Based Access Control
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

        {/* Security Rule Notice */}
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed">
            <strong>सुरक्षा नियम:</strong> सामान्य नागरिक किंवा अतिथी वापरकर्ता केवळ बटण दाबून स्वतःला कर्मचारी बनवू शकत नाहीत. कर्मचाऱ्यांसाठी स्वतंत्र सुरक्षित पडताळणी आहे.
          </p>
        </div>

        <div className="space-y-3">
          {/* Option 1: Resident / Citizen Mode */}
          <div
            onClick={() => {
              onSelectResident();
              onClose();
            }}
            className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
              currentRole === 'resident'
                ? 'border-[#1E834B] bg-[#E8F5E9] ring-1 ring-[#1E834B]'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#0F3822] flex items-center justify-center font-bold">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  {t.residentRole} (Village Citizen)
                </h4>
                <span className="text-xs text-slate-500 block">
                  तक्रार नोंदवा, प्रगती ट्रॅक करा, सार्वजनिक सूचना वाचा.
                </span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </div>

          {/* Option 2: Panchayat Staff Mode */}
          <div
            onClick={() => {
              onOpenStaffAuth();
              onClose();
            }}
            className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
              currentRole === 'staff' && staffUser?.role !== 'water_manager'
                ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-500'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="text-sm font-bold text-slate-900">
                    {t.staffRole} (Staff Portal)
                  </h4>
                  <span className="text-[10px] bg-amber-200 text-amber-900 px-1.5 py-0.2 rounded font-bold">
                    पासकोड आवश्यक
                  </span>
                </div>
                <span className="text-xs text-slate-500 block">
                  {staffUser && staffUser.role !== 'water_manager' ? `लॉग इन: ${staffUser.name}` : 'तक्रारींचे निवारण, विभाग नेमणूक, अंतर्गत शेरे.'}
                </span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </div>

          {/* Option 3: Water Supply Manager Mode */}
          <div
            onClick={() => {
              onOpenStaffAuth();
              onClose();
            }}
            className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
              currentRole === 'staff' && staffUser?.role === 'water_manager'
                ? 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-500'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-900 flex items-center justify-center font-bold">
                💧
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="text-sm font-bold text-slate-900">
                    {t.waterManagerRole}
                  </h4>
                  <span className="text-[10px] bg-blue-200 text-blue-900 px-1.5 py-0.2 rounded font-bold">
                    जल कक्ष
                  </span>
                </div>
                <span className="text-xs text-slate-500 block">
                  {staffUser?.role === 'water_manager' ? `लॉग इन: ${staffUser.name}` : 'वेळापत्रक प्रसिद्ध करणे, विलंब नोंदवणे, पूर्ववत वेळ देणे.'}
                </span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </div>
        </div>

        <div className="text-[10px] text-slate-400 text-center pt-1">
          {isStrictLiveMode
            ? lang === 'mr'
              ? 'Supabase Live: भूमिका व प्रवेश नियंत्रण सर्व्हरवर RLS द्वारे संरक्षित आहे.'
              : lang === 'hi'
              ? 'Supabase Live: भूमिका और पहुँच नियंत्रण सर्वर पर RLS द्वारा सुरक्षित है।'
              : 'Supabase Live: Role boundaries enforced server-side via RLS.'
            : t.demoModeNotice}
        </div>
      </div>
    </div>
  );
};
