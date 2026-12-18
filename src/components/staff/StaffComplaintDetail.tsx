import React, { useState } from 'react';
import { Complaint, StaffUser, Language, Village, ComplaintStatus } from '../../types';
import { translations } from '../../i18n/translations';
import { storage, IMAGES } from '../../services/storage';
import { supabaseService } from '../../services/supabaseService';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { Badge } from '../common/Badge';
import { 
  ArrowLeft, 
  MapPin, 
  Lock, 
  Eye, 
  Send, 
  CheckCircle, 
  UserCheck, 
  ShieldAlert, 
  Camera, 
  AlertCircle,
  Clock,
  History
} from 'lucide-react';

interface StaffComplaintDetailProps {
  complaint: Complaint;
  staffUser: StaffUser;
  village: Village;
  lang: Language;
  onBack: () => void;
  onComplaintUpdated: (updated: Complaint) => void;
}

export const StaffComplaintDetail: React.FC<StaffComplaintDetailProps> = ({
  complaint,
  staffUser,
  village,
  lang,
  onBack,
  onComplaintUpdated
}) => {
  const t = translations[lang];

  // Editable Form State
  const [selectedDept, setSelectedDept] = useState(complaint.assignedDepartment || village.departments[0]);
  const [selectedStatus, setSelectedStatus] = useState<ComplaintStatus>(complaint.status);
  const [publicResponse, setPublicResponse] = useState('');
  const [internalNote, setInternalNote] = useState('');

  // Resolution Modal State
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolutionReason, setResolutionReason] = useState(complaint.resolutionNote || '');
  const [resolutionPhoto, setResolutionPhoto] = useState<string | null>(complaint.resolutionPhotoUrl || null);
  const [resolveError, setResolveError] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Save Standard Updates
  const handleSaveUpdates = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveError(null);

    try {
      let updated: Complaint;

      if (isSupabaseConfigured) {
        const res = await supabaseService.updateComplaintOnline(complaint.id, {
          status: selectedStatus,
          assignedDepartment: selectedDept,
          publicMessage: publicResponse.trim() || undefined,
          internalNote: internalNote.trim() || undefined
        });
        if (!res.complaint) {
          throw new Error(res.error || 'तक्रार अद्ययावत करता आली नाही.');
        }
        updated = res.complaint;
      } else {
        updated = storage.updateComplaintByStaff(
          complaint.id,
          {
            status: selectedStatus,
            assignedDepartment: selectedDept,
            publicMessage: publicResponse.trim() || undefined,
            internalNote: internalNote.trim() || undefined
          },
          staffUser
        );
      }

      setIsSaving(false);
      setPublicResponse('');
      setInternalNote('');
      setToastMessage('बदल यशस्वीरित्या जतन केले!');
      setTimeout(() => setToastMessage(null), 3000);
      onComplaintUpdated(updated);
    } catch (err: any) {
      setIsSaving(false);
      setSaveError(err.message || 'Error updating complaint');
    }
  };

  // Confirm Resolution
  const handleConfirmResolution = async () => {
    if (!resolutionReason || resolutionReason.trim().length < 5) {
      setResolveError(t.valResolutionRequired);
      return;
    }

    setIsSaving(true);
    setResolveError(null);

    try {
      let updated: Complaint;

      if (isSupabaseConfigured) {
        const res = await supabaseService.updateComplaintOnline(complaint.id, {
          status: 'resolved',
          resolutionNote: resolutionReason.trim(),
          resolutionPhotoUrl: resolutionPhoto || undefined,
          publicMessage: `तक्रार निवारण पूर्ण झाले: ${resolutionReason.trim()}`
        });
        if (!res.complaint) {
          throw new Error(res.error || 'तक्रार पूर्ण करता आली नाही.');
        }
        updated = res.complaint;
      } else {
        updated = storage.updateComplaintByStaff(
          complaint.id,
          {
            status: 'resolved',
            resolutionNote: resolutionReason.trim(),
            resolutionPhotoUrl: resolutionPhoto || undefined,
            publicMessage: `तक्रार निवारण पूर्ण झाले: ${resolutionReason.trim()}`
          },
          staffUser
        );
      }

      setIsSaving(false);
      setShowResolveModal(false);
      setSelectedStatus('resolved');
      setToastMessage('तक्रार यशस्वीरित्या पूर्ण निकाली काढली!');
      setTimeout(() => setToastMessage(null), 3000);
      onComplaintUpdated(updated);
    } catch (err: any) {
      setIsSaving(false);
      setResolveError(err.message || 'Error resolving complaint');
    }
  };

  return (
    <div className="max-w-md mx-auto sm:max-w-xl md:max-w-2xl px-4 pt-3 pb-24 space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="p-2 rounded-xl bg-white border border-slate-200 text-[#0F3822] hover:bg-slate-50 transition-colors flex items-center gap-1.5 text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>डॅशबोर्डवर परत जा</span>
        </button>
        <span className="text-xs font-mono font-bold text-slate-500">
          {complaint.id}
        </span>
      </div>

      {toastMessage && (
        <div className="p-3 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold text-center">
          ✓ {toastMessage}
        </div>
      )}

      {saveError && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{saveError}</span>
        </div>
      )}

      {/* Local Demo Warning Banner (demo mode only) */}
      {!isSupabaseConfigured && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="text-[11px] font-semibold">{t.demoNoticeAlert}</span>
        </div>
      )}

      {/* Main Issue Card matching Screen 5 of visual reference */}
      <div className="card-tactile p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              {complaint.id}
            </span>
            <h1 className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
              {complaint.title}
            </h1>
          </div>
          <Badge type="status" value={complaint.status} lang={lang} size="md" />
        </div>

        <div className="flex items-center gap-2">
          <Badge type="priority" value={complaint.priority} lang={lang} size="sm" />
          <Badge type="category" value={complaint.category} lang={lang} size="sm" />
          <span className="text-[11px] text-slate-500">
            नोंदणी: {new Date(complaint.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
          </span>
        </div>

        <div className="p-3 bg-[#F8F6F0] rounded-xl border border-[#E3DFC9] text-xs text-slate-700">
          <p className="leading-relaxed font-medium">"{complaint.description}"</p>
          <div className="mt-2 pt-2 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500">
            <span>तक्रारदार: <strong>{complaint.reporterName || 'नागरिक'}</strong></span>
            <span>संपर्क: <strong>{complaint.reporterPhone || 'गोपनीय'}</strong></span>
          </div>
        </div>
      </div>

      {/* Photo & Location Preview matching Screen 5 of visual reference */}
      <div className="card-tactile p-4 space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-[#0F3822] uppercase tracking-wider flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#1E834B]" />
            <span>{t.locationSection}</span>
          </label>
          <span className="text-xs font-semibold text-slate-700">
            {complaint.ward}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {/* Issue Photo */}
          <div className="rounded-xl overflow-hidden border border-slate-200 aspect-video bg-slate-100 relative group">
            {complaint.photoUrl ? (
              <img
                src={complaint.photoUrl}
                alt={complaint.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                फोटो उपलब्ध नाही
              </div>
            )}
            <span className="absolute bottom-1 left-1.5 bg-black/60 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
              समस्या फोटो
            </span>
          </div>

          {/* Mini Simulated Map with Pin matching reference Screen 5 */}
          <div className="rounded-xl overflow-hidden border border-slate-200 aspect-video bg-[#E8F0E6] relative flex items-center justify-center">
            {/* Visual stylised grid/road pattern */}
            <div className="absolute inset-0 opacity-40 bg-[radial-gradient(#1E834B_1px,transparent_1px)] [background-size:12px_12px]" />
            <div className="relative text-center z-10">
              <div className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center mx-auto shadow-md animate-bounce">
                <MapPin className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-bold text-[#0F3822] bg-white/90 px-1.5 py-0.5 rounded shadow-xs mt-1 block">
                {complaint.landmark || 'गावकूडी रस्ता'}
              </span>
            </div>
            <span className="absolute bottom-1 left-1.5 bg-white/80 text-[#0F3822] text-[9px] font-bold px-1.5 py-0.5 rounded">
              GPS स्थान
            </span>
          </div>
        </div>
      </div>

      {/* Staff Action Form */}
      <form onSubmit={handleSaveUpdates} className="space-y-4">
        {/* Assignment & Status Controls */}
        <div className="card-tactile p-4 space-y-3">
          <div>
            <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-[#1E834B]" />
              <span>{t.assignSection} (Assign To)</span>
            </label>
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-800 bg-[#FDFCFB] focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
            >
              {village.departments.map(dept => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
              {t.statusSection} (Update Status)
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as ComplaintStatus)}
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-800 bg-[#FDFCFB] focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
            >
              <option value="submitted">नोंदवलेली (Submitted)</option>
              <option value="under_review">पुनरावलोकन (Under Review)</option>
              <option value="in_progress">कार्यवाहीत (In Progress)</option>
              <option value="resolved">निकाली (Resolved)</option>
            </select>
          </div>
        </div>

        {/* Public Response field matching Screen 5 (Visible to citizens) */}
        <div className="card-tactile p-4 space-y-2">
          <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider flex items-center gap-1.5">
            <Eye className="w-4 h-4 text-emerald-600" />
            <span>{t.publicResponseLabel}</span>
          </label>
          <textarea
            rows={2}
            value={publicResponse}
            onChange={(e) => setPublicResponse(e.target.value)}
            placeholder={t.publicResponsePlaceholder}
            className="w-full p-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-[#FDFCFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
          />
          <p className="text-[10px] text-slate-500">
            ही नोंद नागरिकांना त्यांच्या "तक्रार स्थिती" पानावर दिसेल.
          </p>
        </div>

        {/* Internal Staff Notes matching Screen 5 (Strictly Staff-Only) */}
        <div className="card-tactile p-4 bg-amber-50/50 border-amber-200 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-amber-700" />
              <span>{t.internalNotesLabel}</span>
            </label>
            <span className="text-[10px] font-bold text-amber-800 bg-amber-200/70 px-2 py-0.5 rounded-full">
              गोपनीय
            </span>
          </div>

          <textarea
            rows={2}
            value={internalNote}
            onChange={(e) => setInternalNote(e.target.value)}
            placeholder={t.internalNotesPlaceholder}
            className="w-full p-2.5 rounded-xl border border-amber-200 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
          />

          <p className="text-[10px] text-amber-800 flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-amber-600" />
            <span>{t.internalNoticeBadge}</span>
          </p>

          {/* Existing internal notes */}
          {complaint.internalNotes && complaint.internalNotes.length > 0 && (
            <div className="pt-2 border-t border-amber-200/60 space-y-1.5">
              <span className="text-[10px] font-bold text-amber-900 uppercase block">
                मागील अंतर्गत नोंदी:
              </span>
              {complaint.internalNotes.map((note) => (
                <div key={note.id} className="p-2 rounded-lg bg-white/90 border border-amber-100 text-[11px] text-slate-700">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-amber-900 mb-0.5">
                    <span>{note.author}</span>
                    <span>{note.date}</span>
                  </div>
                  <p>{note.note}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons: Save & Resolve */}
        <div className="space-y-2 pt-1">
          <button
            type="submit"
            disabled={isSaving}
            className="btn-secondary w-full py-3 px-4 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm"
          >
            <Send className="w-4 h-4" />
            <span>{t.updateActionBtn}</span>
          </button>

          {complaint.status !== 'resolved' && (
            <button
              type="button"
              onClick={() => setShowResolveModal(true)}
              className="btn-primary w-full py-3 px-4 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer bg-emerald-700 hover:bg-emerald-800 shadow-md"
            >
              <CheckCircle className="w-4 h-4 text-amber-200" />
              <span>✓ {t.resolveActionBtn}</span>
            </button>
          )}
        </div>
      </form>

      {/* Append-only Event History Log */}
      <div className="card-tactile p-4 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F3822] uppercase tracking-wider">
          <History className="w-4 h-4 text-[#1E834B]" />
          <span>{t.historyAuditTitle}</span>
        </div>

        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
          {complaint.events.map((evt) => (
            <div key={evt.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
              <div className="flex items-center justify-between text-[10px] text-slate-500 font-medium">
                <span className="font-bold text-slate-700">{evt.actorName} ({evt.actorRole})</span>
                <span>{new Date(evt.timestamp).toLocaleString('en-GB')}</span>
              </div>
              <p className="text-slate-800 mt-1 font-medium">{evt.description}</p>
              {!evt.isPublic && (
                <span className="inline-block mt-1 text-[9px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded">
                  फक्त कर्मचारी (Internal)
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Resolve Modal */}
      {showResolveModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm sm:max-w-md w-full p-5 space-y-4 shadow-2xl animate-fade-in border border-emerald-900/10">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#0F3822]">
                {t.resolveModalTitle}
              </h3>
              <button
                onClick={() => setShowResolveModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {resolveError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{resolveError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                {t.resolveReasonLabel}
              </label>
              <textarea
                rows={3}
                value={resolutionReason}
                onChange={(e) => setResolutionReason(e.target.value)}
                placeholder={t.resolveReasonPlaceholder}
                className="w-full p-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                {t.addResolutionPhoto}
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setResolutionPhoto(IMAGES.roadRepaired)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 flex items-center gap-1"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>दुरुस्ती नमुना फोटो जोडा</span>
                </button>
                {resolutionPhoto && (
                  <span className="text-[11px] text-emerald-700 font-bold">✓ फोटो जोडला</span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowResolveModal(false)}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmResolution}
                disabled={isSaving}
                className="btn-primary py-2 px-4 text-xs font-bold bg-emerald-700 hover:bg-emerald-800"
              >
                {t.confirmResolveBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
