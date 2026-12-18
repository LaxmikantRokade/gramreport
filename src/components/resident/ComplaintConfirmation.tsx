import React, { useEffect, useState } from 'react';
import { Complaint, Language } from '../../types';
import { translations } from '../../i18n/translations';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import confetti from 'canvas-confetti';
import { CheckCircle2, Copy, Check, Search, Home, WifiOff, ShieldCheck, AlertCircle } from 'lucide-react';

interface ComplaintConfirmationProps {
  complaint: Complaint;
  isOfflineQueued: boolean;
  lang: Language;
  onTrack: (id: string) => void;
  onGoHome: () => void;
}

export const ComplaintConfirmation: React.FC<ComplaintConfirmationProps> = ({
  complaint,
  isOfflineQueued,
  lang,
  onTrack,
  onGoHome
}) => {
  const t = translations[lang];
  const [copiedId, setCopiedId] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  useEffect(() => {
    if (!isOfflineQueued) {
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.6 }
        });
      } catch (e) {
        // Safe fallback
      }
    }
  }, [isOfflineQueued]);

  const copyToClipboard = async (text: string, type: 'id' | 'token') => {
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        // Older/insecure contexts have no async clipboard API.
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
    } catch {
      return;
    }

    if (type === 'id') {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } else {
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    }
  };

  return (
    <div className="max-w-md mx-auto sm:max-w-xl md:max-w-2xl px-4 pt-6 pb-24 text-center">
      {/* Icon & Title */}
      <div className="card-tactile-elevated p-6 space-y-4">
        <div className="mx-auto w-16 h-16 rounded-full flex items-center justify-center shadow-inner text-white mb-2"
          style={{ backgroundColor: isOfflineQueued ? '#D97706' : '#1E834B' }}
        >
          {isOfflineQueued ? (
            <WifiOff className="w-8 h-8 text-white" />
          ) : (
            <CheckCircle2 className="w-9 h-9 text-white" />
          )}
        </div>

        <h1 className="text-xl sm:text-2xl font-black text-[#0F3822] tracking-tight">
          {isOfflineQueued ? t.confirmationOfflineTitle : t.confirmationTitle}
        </h1>

        {/* Status explanation */}
        {isOfflineQueued ? (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-sm text-left flex items-start gap-2.5">
            <span className="text-lg">⚠️</span>
            <div className="space-y-1">
              <p className="font-bold">
                {t.offlineNoticeSuccess}
              </p>
              <p className="text-[11px] text-amber-800">
                {lang === 'mr' 
                  ? 'इंटरनेट कनेक्शन पूर्ववत होईपर्यंत तक्रार पंचायत कार्यालयात पोहोचलेली नाही.'
                  : lang === 'hi'
                  ? 'इंटरनेट कनेक्शन बहाल होने तक शिकायत पंचायत कार्यालय को प्राप्त नहीं हुई है।'
                  : 'The complaint has NOT reached the Panchayat office until internet connection is restored.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs sm:text-sm text-slate-600 max-w-sm mx-auto">
              {isSupabaseConfigured 
                ? (lang === 'mr' ? 'आपली तक्रार ग्रामपंचायत नोंदवहीत सुरक्षितपणे नोंदवण्यात आली आहे.' : lang === 'hi' ? 'आपकी शिकायत ग्राम पंचायत में दर्ज कर ली गई है।' : 'Your complaint has been submitted to the Gram Panchayat.')
                : (lang === 'mr' ? 'आपली तक्रार नोंदवली आहे आणि संदर्भ क्रमांक तयार झाला आहे.' : lang === 'hi' ? 'आपकी शिकायत दर्ज कर संदर्भ क्रमांक तैयार कर दिया गया है।' : 'Your complaint has been recorded and assigned a reference ID.')
              }
            </p>
            {!isSupabaseConfigured && (
              <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-200 text-[11px] text-amber-900 text-left flex items-start gap-2 font-medium">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{t.demoNoticeAlert}</span>
              </div>
            )}
          </div>
        )}

        {/* Reference ID Card — only for a server/local record that actually exists.
            A queued draft has no id or token yet. */}
        {isOfflineQueued ? (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-left text-xs text-amber-950">
            <p className="font-bold">
              {lang === 'mr'
                ? 'तक्रार आपल्या फोनवर सुरक्षित ठेवली आहे.'
                : lang === 'hi'
                ? 'शिकायत आपके फ़ोन पर सुरक्षित रखी गई है।'
                : 'Your complaint is saved on this device.'}
            </p>
            <p className="mt-1 text-[11px] text-amber-800">
              {lang === 'mr'
                ? 'इंटरनेट उपलब्ध झाल्यावर पाठवल्यानंतरच खरा तक्रार क्रमांक व ट्रॅकिंग कोड मिळेल.'
                : lang === 'hi'
                ? 'इंटरनेट उपलब्ध होने पर भेजे जाने के बाद ही असली शिकायत संख्या और ट्रैकिंग कोड मिलेगा।'
                : 'A real complaint ID and tracking token are issued only after it is sent.'}
            </p>
          </div>
        ) : (
        <div className="p-4 rounded-2xl bg-[#F8F6F0] border border-[#E3DFC9] text-left space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                {t.complaintIdLabel}
              </span>
              <span className="text-lg font-black text-[#0F3822] tracking-wider">
                {complaint.id}
              </span>
            </div>
            <button
              onClick={() => copyToClipboard(complaint.id, 'id')}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-[#0F3822] hover:bg-slate-50 active:scale-95 transition-all shadow-sm"
            >
              {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedId ? '✓' : t.copy}</span>
            </button>
          </div>

          {/* Secure high-entropy tracking token for guest verification */}
          <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                {t.trackingTokenLabel}
              </span>
              <span className="text-xs font-mono font-bold text-slate-700">
                {complaint.trackingToken}
              </span>
            </div>
            <button
              onClick={() => copyToClipboard(complaint.trackingToken, 'token')}
              className="text-[11px] font-medium text-[#1E834B] hover:underline"
            >
              {copiedToken ? '✓ Copied' : 'Copy Token'}
            </button>
          </div>
        </div>
        )}

        {/* First Progress Timeline Step — only once the complaint exists */}
        {!isOfflineQueued && (
          <div className="text-left p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              {t.progressTimeline}
            </span>
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-full bg-emerald-100 text-[#1E834B] flex items-center justify-center font-bold text-xs shrink-0">
                ✓
              </div>
              <div>
                <div className="text-xs font-bold text-slate-800">
                  {t.timelineSteps.submitted}
                </div>
                <div className="text-[11px] text-slate-500">
                  {t.timelineSteps.submittedDesc}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="pt-2 space-y-2">
          {!isOfflineQueued && (
            <button
              type="button"
              onClick={() => onTrack(complaint.trackingToken || complaint.id)}
              className="btn-primary w-full py-3 px-4 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-4 h-4 text-amber-300" />
              <span>{t.trackComplaintBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onGoHome}
            className="btn-secondary w-full py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>{t.backToHomeBtn}</span>
          </button>
        </div>

        {/* Citizen privacy footer */}
        <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500 pt-2">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>{t.privacyNoticeTitle} लागू</span>
        </div>
      </div>
    </div>
  );
};
