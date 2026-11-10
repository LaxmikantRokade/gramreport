import React, { useState } from 'react';
import { StaffUser, Language, Village } from '../../types';
import { translations } from '../../i18n/translations';
import { DEMO_STAFF_ACCOUNTS } from '../../services/storage';
import { Shield, KeyRound, Lock, UserCheck, AlertCircle, ArrowLeft } from 'lucide-react';

interface StaffAuthProps {
  lang: Language;
  village: Village;
  onLogin: (staff: StaffUser) => void;
  onCancel: () => void;
}

export const StaffAuth: React.FC<StaffAuthProps> = ({
  lang,
  village,
  onLogin,
  onCancel
}) => {
  const t = translations[lang];
  const [selectedStaffId, setSelectedStaffId] = useState(DEMO_STAFF_ACCOUNTS[0].id);
  const [passcode, setPasscode] = useState('1234');
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    const staff = DEMO_STAFF_ACCOUNTS.find(s => s.id === selectedStaffId);
    if (!staff) {
      setError('कर्मचारी खाते आढळले नाही.');
      return;
    }

    if (passcode !== '1234') {
      setError('चुकीचा पासकोड (चाचणीसाठी 1234 वापरा).');
      return;
    }

    onLogin(staff);
  };

  return (
    <div className="max-w-md mx-auto sm:max-w-xl md:max-w-2xl px-4 pt-6 pb-24">
      <button
        onClick={onCancel}
        className="mb-4 inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>नागरिक कक्षात परत जा (Back to Resident View)</span>
      </button>

      <div className="card-tactile-elevated p-6 space-y-5">
        {/* Header */}
        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 rounded-2xl bg-[#0F3822] text-amber-400 mx-auto flex items-center justify-center shadow-md">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-black text-[#0F3822] tracking-tight">
            {t.staffPortalTitle}
          </h1>
          <p className="text-xs text-slate-500">
            केवळ अधिकृत ग्रामपंचायत कर्मचाऱ्यांसाठी सुरक्षित प्रवेश कक्ष
          </p>
        </div>

        {/* Security boundary advisory */}
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
          <Shield className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed">
            <strong>सुरक्षा नियम:</strong> सामान्य नागरिक येथे स्वतःला कर्मचारी किंवा ॲडमिन बनवू शकत नाहीत. विकास/चाचणीसाठी पूर्व-अधिकृत डेमो खाती खाली उपलब्ध आहेत.
          </p>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSignIn} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-2">
              अधिकृत कर्मचारी खाते निवडा (Select Staff Account)
            </label>
            <div className="space-y-2">
              {DEMO_STAFF_ACCOUNTS.map((account) => {
                const isSelected = selectedStaffId === account.id;
                return (
                  <div
                    key={account.id}
                    onClick={() => setSelectedStaffId(account.id)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                      isSelected
                        ? 'border-[#1E834B] bg-[#E8F5E9] shadow-sm ring-1 ring-[#1E834B]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold ${
                        isSelected ? 'bg-[#0F3822] text-white' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {account.role === 'water_manager' ? '💧' : account.name.slice(0, 1)}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-800">
                          {account.name}
                        </h4>
                        <span className="text-[11px] text-slate-500 block">
                          {account.roleTitleMr} • {account.department}
                        </span>
                      </div>
                    </div>
                    {isSelected && (
                      <UserCheck className="w-4 h-4 text-[#1E834B]" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
              कर्मचारी पिन / पासकोड (Staff PIN)
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="पिन टाका (Default: 1234)"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold tracking-wider text-slate-800 bg-[#FDFCFB] focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
              />
            </div>
            <span className="text-[10px] text-slate-400 mt-1 block">
              डेमो पासकोड: <strong>1234</strong>
            </span>
          </div>

          <button
            type="submit"
            className="btn-primary w-full py-3 px-4 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md"
          >
            <Shield className="w-4 h-4 text-amber-300" />
            <span>कर्मचारी म्हणून प्रवेश करा (Sign In as Staff)</span>
          </button>
        </form>
      </div>
    </div>
  );
};
