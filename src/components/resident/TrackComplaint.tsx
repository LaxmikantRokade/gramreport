import React, { useState, useEffect } from 'react';
import { Complaint, Language, ComplaintStatus } from '../../types';
import { translations } from '../../i18n/translations';
import { storage } from '../../services/storage';
import { trackPublicComplaint } from '../../services/complaintAdapters';
import { isStrictLiveMode } from '../../services/supabaseClient';
import { Badge } from '../common/Badge';
import { 
  Search, 
  ArrowLeft, 
  CheckCircle2, 
  Clock, 
  MessageSquare, 
  ShieldAlert, 
  MapPin, 
  FileCheck,
  AlertCircle
} from 'lucide-react';

interface TrackComplaintProps {
  initialComplaintId?: string;
  lang: Language;
  onBack: () => void;
}

export const TrackComplaint: React.FC<TrackComplaintProps> = ({
  initialComplaintId,
  lang,
  onBack
}) => {
  const t = translations[lang];
  // Live tracking needs the M2 public RPCs. When explicit live mode (`VITE_DATA_SOURCE=supabase`)
  // is requested, never silently fall back to local demo storage.
  const isLiveMode = isStrictLiveMode;
  const [searchInput, setSearchInput] = useState(initialComplaintId || '');
  const [currentComplaint, setCurrentComplaint] = useState<Complaint | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (initialComplaintId) {
      handleSearch(initialComplaintId);
      return;
    }
    if (isLiveMode) return;
    // Default to the first available complaint for convenient demo preview
    const demoList = storage.getResidentComplaints();
    if (demoList.length > 0) {
      setCurrentComplaint(demoList[0]);
      setSearchInput(demoList[0].trackingToken || demoList[0].id);
    }
  }, [initialComplaintId, isLiveMode]);

  const handleSearch = async (queryToUse?: string) => {
    const q = (queryToUse ?? searchInput).trim();
    if (!q) {
      setSearchError(
        lang === 'mr'
          ? 'कृपया तक्रार क्र. किंवा ट्रॅकिंग कोड प्रविष्ट करा.'
          : lang === 'hi'
          ? 'कृपया शिकायत क्र. अथवा ट्रैकिंग कोड दर्ज करें।'
          : 'Please enter a complaint ID or tracking token.'
      );
      return;
    }
    setHasSearched(true);
    setSearchError(null);
    setIsSearching(true);

    try {
      const result = await trackPublicComplaint({ query: q });

      if (result.status === 'FOUND') {
        setCurrentComplaint(result.complaint);
        return;
      }

      setCurrentComplaint(null);

      if (result.status === 'INVALID_INPUT') {
        setSearchError(
          lang === 'mr'
            ? 'कृपया तक्रार क्र. किंवा ट्रॅकिंग कोड प्रविष्ट करा.'
            : lang === 'hi'
            ? 'कृपया शिकायत क्र. अथवा ट्रैकिंग कोड दर्ज करें।'
            : 'Please enter a complaint ID or tracking token.'
        );
      } else if (result.status === 'INVALID_PUBLIC_TOKEN') {
        setSearchError(
          lang === 'mr'
            ? 'ट्रॅकिंग कोड "TRK-" ने सुरू होणारा ३६ अक्षरी कोड असतो. तक्रार क्रमांक सार्वजनिक शोधासाठी वापरता येत नाही.'
            : lang === 'hi'
            ? 'ट्रैकिंग कोड "TRK-" से शुरू होने वाला 36 अक्षरों का कोड होता है। शिकायत क्रमांक सार्वजनिक खोज के लिए मान्य नहीं है।'
            : 'A tracking code starts with "TRK-" and is 36 characters long. Complaint IDs are not accepted for public lookup.'
        );
      } else if (result.status === 'NOT_CONFIGURED') {
        if (result.code === 'RPC_NOT_INSTALLED') {
          setSearchError(
            lang === 'mr'
              ? 'थेट ट्रॅकिंग सेवा अद्याप सर्व्हरवर स्थापित केलेली नाही. कृपया पंचायतशी संपर्क साधा.'
              : lang === 'hi'
              ? 'लाइव ट्रैकिंग सेवा अभी तक सर्वर पर स्थापित नहीं है। कृपया पंचायत से संपर्क करें।'
              : 'Live tracking is not installed on the server yet. Please contact the Panchayat.'
          );
        } else {
          setSearchError(
            lang === 'mr'
              ? 'थेट सर्व्हर कॉन्फिगरेशन अपूर्ण किंवा अवैध आहे. कृपया व्यवस्थापकाशी संपर्क साधा.'
              : lang === 'hi'
              ? 'लाइव सर्वर कॉन्फ़िगरेशन अधूरा या अमान्य है। कृपया व्यवस्थापक से संपर्क करें।'
              : 'Live backend configuration is incomplete or invalid (NOT_CONFIGURED). Demo fallback is disabled.'
          );
        }
      } else if (result.status === 'RATE_LIMITED') {
        setSearchError(
          lang === 'mr'
            ? 'खूप जास्त शोध विनंत्या पाठवल्या गेल्या. कृपया काही वेळानंतर पुन्हा प्रयत्न करा.'
            : lang === 'hi'
            ? 'बहुत अधिक खोज अनुरोध भेजे गए। कृपया थोड़ी देर बाद पुनः प्रयास करें।'
            : 'Too many lookup requests. Please wait a moment and try again.'
        );
      } else if (result.status === 'ERROR') {
        setSearchError(
          lang === 'mr'
            ? 'तक्रार शोधताना अडचण आली. कृपया पुन्हा प्रयत्न करा.'
            : lang === 'hi'
            ? 'शिकायत खोजते समय समस्या आई। कृपया पुनः प्रयास करें।'
            : 'Something went wrong while looking up the complaint. Please try again.'
        );
      } else if (isLiveMode) {
        setSearchError(
          lang === 'mr'
            ? 'या कोडशी जुळणारी तक्रार आढळली नाही. कृपया कोड तपासा.'
            : lang === 'hi'
            ? 'इस कोड से मेल खाने वाली कोई शिकायत नहीं मिली। कृपया कोड जांचें।'
            : 'No complaint matched this code. Please check the code.'
        );
      } else {
        setSearchError(
          lang === 'mr'
            ? `'${q}' क्रमांकाची तक्रार आढळली नाही. कृपया क्रमांक तपासा.`
            : lang === 'hi'
            ? `'${q}' क्रमांक की शिकायत नहीं मिली। कृपया क्रमांक जांचें।`
            : `No complaint found for '${q}'. Please verify the ID.`
        );
      }
    } finally {
      setIsSearching(false);
    }
  };

  // Stepper timeline definition matching image
  const steps: Array<{
    key: ComplaintStatus;
    label: string;
    description: string;
    date?: string;
  }> = [
    {
      key: 'submitted',
      label: t.timelineSteps.submitted,
      description: t.timelineSteps.submittedDesc,
      date: currentComplaint ? new Date(currentComplaint.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : undefined
    },
    {
      key: 'under_review',
      label: t.timelineSteps.reviewed,
      description: t.timelineSteps.reviewedDesc,
      date: currentComplaint?.events.find(e => e.eventType === 'reviewed')
        ? new Date(currentComplaint.events.find(e => e.eventType === 'reviewed')!.timestamp).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
        : undefined
    },
    {
      key: 'in_progress',
      label: t.timelineSteps.in_progress,
      description: t.timelineSteps.in_progressDesc,
      date: currentComplaint?.events.find(e => e.eventType === 'status_changed' || e.eventType === 'assigned')
        ? new Date(currentComplaint.events.find(e => e.eventType === 'status_changed' || e.eventType === 'assigned')!.timestamp).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
        : undefined
    },
    {
      key: 'resolved',
      label: t.timelineSteps.resolved,
      description: t.timelineSteps.resolvedDesc,
      date: currentComplaint?.events.find(e => e.eventType === 'resolved')
        ? new Date(currentComplaint.events.find(e => e.eventType === 'resolved')!.timestamp).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
        : undefined
    }
  ];

  const getStepState = (stepKey: ComplaintStatus, currentStatus: ComplaintStatus) => {
    const order: ComplaintStatus[] = ['submitted', 'under_review', 'in_progress', 'resolved'];
    const currentIndex = order.indexOf(currentStatus);
    const stepIndex = order.indexOf(stepKey);

    if (stepIndex < currentIndex) return 'completed';
    if (stepIndex === currentIndex) return 'active';
    return 'pending';
  };

  return (
    <div className="max-w-md mx-auto sm:max-w-xl md:max-w-2xl px-4 pt-3 pb-24 space-y-4">
      {/* Top Header */}
      <div className="flex items-center gap-2">
        <button
          onClick={onBack}
          aria-label={lang === 'mr' ? 'मागे जा' : lang === 'hi' ? 'वापस जाएं' : 'Go back'}
          className="p-2 rounded-xl bg-white border border-slate-200 text-[#0F3822] hover:bg-slate-50 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-xl font-black text-[#0F3822] tracking-tight">
            {t.trackingTitle}
          </h1>
          <p className="text-xs text-slate-500">
            {lang === 'mr' ? 'नागरिक प्रगती अहवाल' : lang === 'hi' ? 'नागरिक प्रगति रिपोर्ट' : 'Citizen Progress Tracker'}
          </p>
        </div>
      </div>

      {isLiveMode && (
        <div className="card-tactile p-4 bg-emerald-50/80 border-emerald-200 text-emerald-900 text-xs flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
          <span>
            {lang === 'mr'
              ? 'सुरक्षित ट्रॅकिंग: फक्त तुमचा ३६ अक्षरी ट्रॅकिंग कोड वापरा. तो कोणालाही देऊ नका.'
              : lang === 'hi'
              ? 'सुरक्षित ट्रैकिंग: केवल अपना 36 अक्षरों वाला ट्रैकिंग कोड उपयोग करें। इसे किसी के साथ साझा न करें।'
              : 'Secure tracking: use only your 36-character tracking code. Do not share it with anyone.'}
          </span>
        </div>
      )}

      {/* Search Bar */}
      <div className="card-tactile p-3">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder={isLiveMode ? 'TRK-XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX' : t.enterComplaintIdPlaceholder}
            aria-label={isLiveMode ? 'Tracking code' : t.enterComplaintIdPlaceholder}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="flex-1 px-3 py-2 text-xs sm:text-sm bg-[#FDFCFB] rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1E834B] text-slate-800 font-semibold disabled:opacity-60"
          />
          <button
            type="button"
            disabled={isSearching}
            onClick={() => handleSearch()}
            className="px-4 py-2 bg-[#0F3822] text-white text-xs font-bold rounded-xl hover:bg-[#165634] active:scale-95 transition-all shadow-sm disabled:opacity-50"
          >
            {isSearching ? '…' : t.trackBtn}
          </button>
        </div>

        {/* Quick chip buttons for sample tracking tokens (never sample IDs:
            IDs are guessable and are not a public credential). Demo data only. */}
        {!isLiveMode && (
          <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto text-[10px] text-slate-600">
            <span className="font-bold text-slate-400 shrink-0">
              {lang === 'mr' ? 'उदा. नमुना ट्रॅकिंग कोड:' : lang === 'hi' ? 'उदा. नमूना ट्रैकिंग कोड:' : 'e.g. Sample token:'}
            </span>
            {['TRK-9821-421', 'TRK-7412-398', 'TRK-5521-417'].map((sampleToken) => (
              <button
                key={sampleToken}
                type="button"
                onClick={() => {
                  setSearchInput(sampleToken);
                  handleSearch(sampleToken);
                }}
                className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 font-mono text-[#0F3822] font-semibold shrink-0"
              >
                {sampleToken}
              </button>
            ))}
          </div>
        )}
      </div>

      {searchError && (
        <div className="card-tactile p-4 bg-red-50/80 border-red-200 text-red-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{searchError}</span>
        </div>
      )}

      {currentComplaint && (
        <div className="space-y-4">
          {/* Main Complaint Header Card matching Screen 3 of visual reference */}
          <div className="card-tactile p-4 space-y-3">
            <div className="flex items-start gap-3">
              {/* Photo Thumbnail */}
              <div className="w-16 h-16 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                {currentComplaint.photoUrl ? (
                  <img
                    src={currentComplaint.photoUrl}
                    alt={currentComplaint.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[#F1EFEA] text-[#0F3822] font-bold text-xs">
                    {currentComplaint.category.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>

              {/* Title & Reference */}
              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  {t.complaintIdLabel}
                </span>
                <span className="text-sm font-black text-[#0F3822] tracking-wide block">
                  {currentComplaint.id}
                </span>
                <h2 className="text-xs sm:text-sm font-bold text-slate-800 mt-0.5 truncate">
                  {currentComplaint.title}
                </h2>
                <div className="mt-1 flex items-center gap-2">
                  <Badge type="status" value={currentComplaint.status} lang={lang} size="sm" />
                  <Badge type="priority" value={currentComplaint.priority} lang={lang} size="sm" />
                </div>
              </div>
            </div>

            {/* Ward & Description snippet */}
            <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-slate-700">
                <MapPin className="w-3.5 h-3.5 text-[#1E834B]" />
                <span>{currentComplaint.ward} {currentComplaint.landmark ? `• ${currentComplaint.landmark}` : ''}</span>
              </div>
              <p className="text-[11px] text-slate-500 bg-[#F9FAF8] p-2.5 rounded-lg border border-slate-100 leading-relaxed">
                "{currentComplaint.description}"
              </p>
            </div>
          </div>

          {/* Prominent Latest Update Card */}
          {currentComplaint.publicUpdates && currentComplaint.publicUpdates.length > 0 && (
            <div className="card-tactile p-3.5 bg-gradient-to-r from-emerald-50/90 to-[#F4F9F4] border-emerald-300 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-900 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 animate-ping inline-block" />
                  {t.latestProgressUpdate}
                </span>
                <span className="text-[10px] font-semibold text-emerald-800">
                  {currentComplaint.publicUpdates[currentComplaint.publicUpdates.length - 1].date}
                </span>
              </div>
              <p className="text-xs font-bold text-slate-800 leading-relaxed">
                "{currentComplaint.publicUpdates[currentComplaint.publicUpdates.length - 1].message}"
              </p>
              <div className="flex items-center justify-between pt-1 border-t border-emerald-200/60 text-[10px] text-emerald-800">
                <span>
                  {lang === 'mr' ? 'अधिकारी:' : lang === 'hi' ? 'अधिकारी:' : 'Officer:'}{' '}
                  <strong>{currentComplaint.publicUpdates[currentComplaint.publicUpdates.length - 1].author}</strong>
                </span>
                <span className="text-[9px] bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded font-bold">
                  {lang === 'mr' ? 'नागरिक प्रगती' : lang === 'hi' ? 'नागरिक प्रगति' : 'Public Progress'}
                </span>
              </div>
            </div>
          )}

          {/* Local Demo Safe Guard Note (demo mode only) */}
          {!isLiveMode && (
            <div className="px-3 py-1.5 rounded-lg bg-amber-50/80 border border-amber-200/70 text-[10px] text-amber-900 flex items-center gap-1.5 font-medium">
              <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>{t.demoNoticeAlert}</span>
            </div>
          )}

          {/* Stepper Timeline matching Visual Reference */}
          <div className="card-tactile p-4 space-y-3">
            <h3 className="text-xs font-bold text-[#0F3822] uppercase tracking-wider">
              {t.progressTimeline}
            </h3>

            <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {steps.map((step) => {
                const state = getStepState(step.key, currentComplaint.status);

                return (
                  <div key={step.key} className="relative group">
                    {/* Circle icon */}
                    <div className={`absolute -left-6 top-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                      state === 'completed'
                        ? 'bg-[#1E834B] text-white shadow-sm'
                        : state === 'active'
                        ? 'bg-blue-600 text-white ring-4 ring-blue-100 animate-pulse'
                        : 'bg-slate-200 text-slate-500'
                    }`}>
                      {state === 'completed' ? '✓' : state === 'active' ? '•' : ''}
                    </div>

                    <div className="flex items-center justify-between">
                      <h4 className={`text-xs font-bold ${
                        state === 'completed' ? 'text-[#0F3822]' : state === 'active' ? 'text-blue-900 font-extrabold' : 'text-slate-400'
                      }`}>
                        {step.label}
                      </h4>
                      {step.date && (
                        <span className="text-[10px] font-medium text-slate-400">
                          {step.date}
                        </span>
                      )}
                    </div>
                    <p className={`text-[11px] mt-0.5 ${
                      state === 'pending' ? 'text-slate-400' : 'text-slate-600'
                    }`}>
                      {step.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Public Updates Section matching Visual Reference */}
          <div className="card-tactile p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F3822] uppercase tracking-wider">
              <MessageSquare className="w-4 h-4 text-[#1E834B]" />
              <span>{t.publicUpdateTitle}</span>
            </div>

            {currentComplaint.publicUpdates.length === 0 ? (
              <p className="text-xs text-slate-400 italic bg-slate-50 p-3 rounded-xl text-center">
                {t.noUpdatesYet}
              </p>
            ) : (
              <div className="space-y-2">
                {currentComplaint.publicUpdates.map((update) => (
                  <div
                    key={update.id}
                    className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-[10px] font-semibold text-emerald-900">
                      <span>👤 {update.author}</span>
                      <span>{update.date}</span>
                    </div>
                    <p className="text-slate-800 text-xs font-medium leading-relaxed">
                      {update.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Resolution Evidence Card (If resolved) */}
          {currentComplaint.status === 'resolved' && (
            <div className="card-tactile p-4 bg-green-50 border-green-200 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-green-900 uppercase tracking-wider">
                <FileCheck className="w-4 h-4 text-green-700" />
                <span>{t.resolvedProofTitle}</span>
              </div>
              <p className="text-xs text-green-950 font-medium">
                "{currentComplaint.resolutionNote || 'काम यशस्वीपणे पूर्ण करण्यात आले आहे.'}"
              </p>
              {currentComplaint.resolutionPhotoUrl && (
                <div className="mt-2 rounded-xl overflow-hidden border border-green-300 aspect-video max-w-sm">
                  <img
                    src={currentComplaint.resolutionPhotoUrl}
                    alt="Resolution evidence"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>
          )}

          {/* Resident Privacy Verification Note */}
          <div className="p-2.5 rounded-xl bg-slate-100 text-[10px] text-slate-500 text-center flex items-center justify-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {lang === 'mr'
                ? 'गोपनीयता नियम: अंतर्गत कर्मचारी शेरे व इतर नागरिकांची वैयक्तिक माहिती सुरक्षितपणे लपविलेली आहे.'
                : lang === 'hi'
                ? 'गोपनीयता नियम: आंतरिक कर्मचारी टिप्पणियाँ व अन्य नागरिकों की व्यक्तिगत जानकारी सुरक्षित रूप से छिपाई गई है।'
                : 'Privacy Rule: Internal staff notes and other citizens\' private details are strictly hidden.'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
