import React, { useState } from 'react';
import { StaffUser, Language } from '../../types';
import { supabaseService } from '../../services/supabaseService';
import { KeyRound, AlertCircle, CheckCircle2 } from 'lucide-react';

interface StaffPasscodeCardProps {
  staffUser: StaffUser;
  lang: Language;
  onUpdated: (updated: StaffUser) => void;
}

export const StaffPasscodeCard: React.FC<StaffPasscodeCardProps> = ({
  staffUser,
  lang,
  onUpdated,
}) => {
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!currentPasscode.trim() || newPasscode.trim().length < 8) {
      setError(
        lang === 'mr'
          ? 'किमान ८ अक्षरे व अंक असलेला नवीन पासकोड प्रविष्ट करा.'
          : lang === 'hi'
          ? 'कम से कम 8 अक्षर और अंक वाला नया पासकोड दर्ज करें।'
          : 'Enter a new passcode of at least 8 characters with letters and digits.',
      );
      return;
    }

    setIsSubmitting(true);
    const res = await supabaseService.updateStaffProfileOnline({
      currentPasscode: currentPasscode.trim(),
      newPasscode: newPasscode.trim(),
    });
    setIsSubmitting(false);

    if (res.error || !res.staff) {
      setError(res.error || 'Could not update passcode.');
      return;
    }

    setSuccess(true);
    setCurrentPasscode('');
    setNewPasscode('');
    onUpdated(res.staff);
  };

  if (success) {
    return (
      <div role="status" className="max-w-md mx-auto sm:max-w-xl md:max-w-4xl px-4 pt-3">
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            {lang === 'mr'
              ? 'नवीन सुरक्षा पासकोड यशस्वीरित्या जतन झाला!'
              : lang === 'hi'
              ? 'नया सुरक्षा पासकोड सफलतापूर्वक सहेजा गया!'
              : 'New security passcode saved successfully!'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto sm:max-w-xl md:max-w-4xl px-4 pt-3">
      <form
        onSubmit={handleSubmit}
        className="card-tactile p-4 bg-amber-50 border border-amber-300 space-y-3"
      >
        <div className="flex items-start gap-2.5">
          <KeyRound className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-xs sm:text-sm font-extrabold text-amber-950">
              {lang === 'mr'
                ? 'तात्पुरता पासकोड बदलणे आवश्यक आहे'
                : lang === 'hi'
                ? 'अस्थायी पासकोड बदलना आवश्यक है'
                : 'Temporary Passcode Replacement Required'}
            </h2>
            <p className="text-[11px] text-amber-900">
              {lang === 'mr'
                ? `${staffUser.name}, कृपया पहिल्या लॉगिननंतर तुमचा स्वतःचा मजबूत पासकोड (अक्षरे + अंक) सेट करा.`
                : lang === 'hi'
                ? `${staffUser.name}, कृपया पहले लॉगिन के बाद अपना मजबूत पासकोड (अक्षर + अंक) सेट करें।`
                : `${staffUser.name}, please replace your one-time temporary passcode with a strong passcode (letters + digits).`}
            </p>
          </div>
        </div>

        {error && (
          <div role="alert" className="p-2 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="password"
            value={currentPasscode}
            onChange={(e) => setCurrentPasscode(e.target.value)}
            placeholder={lang === 'mr' ? 'तात्पुरता पासकोड' : lang === 'hi' ? 'अस्थायी पासकोड' : 'Temporary passcode'}
            className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-mono"
            required
          />
          <input
            type="password"
            value={newPasscode}
            onChange={(e) => setNewPasscode(e.target.value)}
            placeholder={lang === 'mr' ? 'नवीन मजबूत पासकोड (८+)' : lang === 'hi' ? 'नया पासकोड (8+)' : 'New strong passcode (8+)'}
            className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-mono"
            required
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-4 py-1.5 rounded-xl bg-[#0F3822] text-amber-300 text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {isSubmitting
              ? '...'
              : lang === 'mr'
              ? 'पासकोड बदला'
              : lang === 'hi'
              ? 'पासकोड बदलें'
              : 'Update Passcode'}
          </button>
        </div>
      </form>
    </div>
  );
};
