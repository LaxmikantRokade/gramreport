import React, { useState, useMemo } from 'react';
import { WaterSchedule, StaffUser, Language, Village, WaterScheduleStatus } from '../../types';
import { translations } from '../../i18n/translations';
import { storage } from '../../services/storage';
import { 
  ArrowLeft, 
  Droplets, 
  Calendar, 
  Clock, 
  MapPin, 
  AlertTriangle, 
  AlertCircle, 
  Save, 
  Send, 
  Eye, 
  CheckCircle,
  HelpCircle,
  Check
} from 'lucide-react';

interface CreateEditWaterScheduleProps {
  existingSchedule?: WaterSchedule | null;
  staffUser: StaffUser;
  village: Village;
  lang: Language;
  onSaveSuccess: () => void;
  onCancel: () => void;
}

export const CreateEditWaterSchedule: React.FC<CreateEditWaterScheduleProps> = ({
  existingSchedule,
  staffUser,
  village,
  lang,
  onSaveSuccess,
  onCancel
}) => {
  const t = translations[lang];

  // Form State
  const [title, setTitle] = useState(existingSchedule?.title || 'सकाळचा नियमित पाणीपुरवठा');
  const [ward, setWard] = useState(existingSchedule?.ward || 'संपूर्ण गाव (Entire Village)');
  const [date, setDate] = useState(existingSchedule?.date || new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState(existingSchedule?.startTime || '06:30');
  const [endTime, setEndTime] = useState(existingSchedule?.endTime || '08:30');
  const [status, setStatus] = useState<WaterScheduleStatus>(existingSchedule?.status || 'scheduled');
  const [recurrence, setRecurrence] = useState<WaterSchedule['recurrence']>(existingSchedule?.recurrence || 'daily');
  const [message, setMessage] = useState(existingSchedule?.message || 'पूर्व जलकुंभातून पाणी सोडण्यात येईल. नागरिकांनी पाणी जपून वापरावे.');
  const [reasonForChange, setReasonForChange] = useState(existingSchedule?.reasonForChange || '');
  const [estimatedRestorationTime, setEstimatedRestorationTime] = useState(existingSchedule?.estimatedRestorationTime || '');
  const [pressureLevel, setPressureLevel] = useState<'normal' | 'low' | 'high'>(existingSchedule?.pressureLevel || 'normal');

  // UI / Validation State
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isDraftSaved, setIsDraftSaved] = useState(false);

  // Time validation check: end time must be after start time
  const isTimeRangeValid = useMemo(() => {
    if (!startTime || !endTime) return true;
    return startTime < endTime;
  }, [startTime, endTime]);

  // Check for overlapping schedules in the same area on the same date
  const overlapWarning = useMemo(() => {
    const existingList = storage.getWaterSchedules(village.id);
    const overlap = existingList.find((s) => {
      if (existingSchedule && s.id === existingSchedule.id) return false;
      if (s.date !== date) return false;
      // Area match
      const sameArea = s.ward === ward || s.ward.includes('Entire Village') || ward.includes('Entire Village');
      if (!sameArea) return false;
      // Time overlap
      const hasTimeOverlap = (startTime < s.endTime && endTime > s.startTime);
      return hasTimeOverlap;
    });

    if (overlap) {
      return `${t.warnOverlap} (ओव्हरलॅप: "${overlap.title}" वेळ ${overlap.startTime}-${overlap.endTime})`;
    }
    return null;
  }, [date, startTime, endTime, ward, existingSchedule, village.id, t.warnOverlap]);

  // Handle Form Submission
  const handleValidateAndPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!title.trim()) newErrors.title = 'कृपया वेळापत्रक शीर्षक प्रविष्ट करा.';
    if (!date) newErrors.date = 'कृपया तारीख निवडा.';
    if (!startTime || !endTime) newErrors.time = 'कृपया सुरू व समाप्ती वेळ निवडा.';
    if (!isTimeRangeValid) newErrors.time = t.valTimeRange;
    if (!message.trim()) newErrors.message = 'कृपया नागरिकांसाठी सूचना संदेश लिहा.';
    if ((status === 'delayed' || status === 'cancelled') && !reasonForChange.trim()) {
      newErrors.reason = 'विलंब अथवा रद्द करण्याचे कारण नमूद करणे बंधनकारक आहे.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setShowConfirmModal(true);
  };

  const handleExecuteSave = (publishNow: boolean) => {
    const id = existingSchedule ? existingSchedule.id : `ws-${Date.now()}`;
    const now = new Date().toISOString();

    const previousHistory = existingSchedule?.changeHistory || [];
    const changeEntry = {
      id: `aud-${Date.now()}`,
      timestamp: now,
      changedBy: `${staffUser.name} (${staffUser.roleTitleMr})`,
      action: existingSchedule ? (status !== existingSchedule.status ? 'status_update' : 'edited') as any : 'created',
      summary: existingSchedule 
        ? `वेळापत्रक अद्यतन: ${title} (${status})`
        : `नवीन पाणीपुरवठा वेळापत्रक तयार केले.`,
      previousStatus: existingSchedule?.status,
      newStatus: status,
      reason: reasonForChange || undefined
    };

    const newSchedule: WaterSchedule = {
      id,
      villageId: village.id,
      title: title.trim(),
      ward,
      date,
      startTime,
      endTime,
      status,
      recurrence,
      message: message.trim(),
      reasonForChange: reasonForChange.trim() || undefined,
      estimatedRestorationTime: estimatedRestorationTime.trim() || undefined,
      pressureLevel,
      isPublished: publishNow,
      createdAt: existingSchedule?.createdAt || now,
      updatedAt: now,
      publishedBy: `${staffUser.name} (${staffUser.roleTitleMr})`,
      changeHistory: [changeEntry, ...previousHistory]
    };

    storage.saveWaterSchedule(newSchedule, staffUser);
    setShowConfirmModal(false);
    onSaveSuccess();
  };

  const handleSaveDraft = () => {
    handleExecuteSave(false);
    setIsDraftSaved(true);
    setTimeout(() => onSaveSuccess(), 1000);
  };

  return (
    <div className="max-w-md mx-auto sm:max-w-xl md:max-w-2xl px-4 pt-3 pb-24 space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={onCancel}
          className="p-2 rounded-xl bg-white border border-slate-200 text-[#0F3822] hover:bg-slate-50 transition-colors flex items-center gap-1.5 text-xs font-bold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.cancel}</span>
        </button>

        <h1 className="text-sm font-black text-[#0F3822]">
          {existingSchedule ? t.editScheduleBtn : t.createScheduleBtn}
        </h1>
      </div>

      {isDraftSaved && (
        <div className="p-3 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold text-center">
          ✓ मसुदा स्थानिक पातळीवर जतन केला!
        </div>
      )}

      {/* Main Form */}
      <form onSubmit={handleValidateAndPrompt} className="space-y-4">
        <div className="card-tactile p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#0F3822] uppercase tracking-wider flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-[#1E834B]" />
              <span>वेळापत्रक तपशील (Schedule Details)</span>
            </span>
            <span className="text-[10px] text-slate-500 font-medium">IST (Asia/Kolkata)</span>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              {t.scheduleTitleLabel} <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="उदा. सकाळचा नियमित पाणीपुरवठा किंवा विशेष टँकर पुरवठा"
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-800 bg-[#FDFCFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
            />
            {errors.title && <p className="text-xs text-red-600 mt-1">{errors.title}</p>}
          </div>

          {/* Ward Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              {t.affectedWardLabel} <span className="text-red-500">*</span>
            </label>
            <select
              value={ward}
              onChange={(e) => setWard(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-800 bg-[#FDFCFB] focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
            >
              <option value="संपूर्ण गाव (Entire Village)">{t.entireVillageOption}</option>
              {village.wards.map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>

          {/* Date & Time Range */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                {t.scheduleDateLabel} <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                {t.startTimeLabel} <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                {t.endTimeLabel} <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
              />
            </div>
          </div>

          {errors.time && (
            <p className="text-xs text-red-600 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{errors.time}</span>
            </p>
          )}

          {/* Overlap Warning */}
          {overlapWarning && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-1.5 animate-fade-in">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{overlapWarning}</span>
            </div>
          )}

          {/* Recurrence & Pressure */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                {t.recurrenceLabel}
              </label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as any)}
                className="w-full p-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white focus:outline-none"
              >
                <option value="daily">{t.recurrenceOptions.daily}</option>
                <option value="alternate">{t.recurrenceOptions.alternate}</option>
                <option value="weekdays">{t.recurrenceOptions.weekdays}</option>
                <option value="none">{t.recurrenceOptions.none}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                {t.scheduleStatusLabel}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as WaterScheduleStatus)}
                className="w-full p-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white focus:outline-none"
              >
                <option value="scheduled">{t.scheduleStatus.scheduled}</option>
                <option value="live">{t.scheduleStatus.live}</option>
                <option value="delayed">{t.scheduleStatus.delayed}</option>
                <option value="cancelled">{t.scheduleStatus.cancelled}</option>
              </select>
            </div>
          </div>

          {/* Conditional Reason & Restoration time if delayed or cancelled */}
          {(status === 'delayed' || status === 'cancelled') && (
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2 animate-fade-in">
              <div>
                <label className="block text-xs font-bold text-amber-950 mb-1">
                  {t.reasonChangeLabel} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={reasonForChange}
                  onChange={(e) => setReasonForChange(e.target.value)}
                  placeholder={t.reasonChangePlaceholder}
                  className="w-full p-2 rounded-xl border border-amber-200 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                {errors.reason && <p className="text-xs text-red-600 mt-1">{errors.reason}</p>}
              </div>

              {status === 'delayed' && (
                <div>
                  <label className="block text-xs font-bold text-amber-950 mb-1">
                    {t.estRestorationLabel}
                  </label>
                  <input
                    type="text"
                    value={estimatedRestorationTime}
                    onChange={(e) => setEstimatedRestorationTime(e.target.value)}
                    placeholder={t.estRestorationPlaceholder}
                    className="w-full p-2 rounded-xl border border-amber-200 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              )}
            </div>
          )}

          {/* Resident Message */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              {t.messageLabel} <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t.messagePlaceholder}
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-[#FDFCFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
            />
            {errors.message && <p className="text-xs text-red-600 mt-1">{errors.message}</p>}
          </div>
        </div>

        {/* Live Preview in Resident Home Hero matching visual spec */}
        <div className="card-tactile p-4 space-y-2.5 bg-gradient-to-r from-[#FAF8F2] to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#0F3822] uppercase tracking-wider flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-[#1E834B]" />
              <span>{t.previewInHomeHero}</span>
            </span>
            <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
              नागरिकांना असे दिसेल
            </span>
          </div>

          {/* Render Preview Card */}
          <div className={`p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2 border-l-4 ${
            status === 'delayed' ? 'border-l-amber-500' : status === 'cancelled' ? 'border-l-red-600' : 'border-l-blue-600'
          }`}>
            <div className="flex items-center justify-between text-xs">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                status === 'delayed' ? 'bg-amber-100 text-amber-900' : status === 'cancelled' ? 'bg-red-100 text-red-900' : 'bg-blue-100 text-blue-900'
              }`}>
                <Droplets className="w-3 h-3" />
                <span>{status === 'delayed' ? 'पाणीपुरवठा विलंब' : status === 'cancelled' ? 'पाणीपुरवठा रद्द' : 'पाणीपुरवठा'}</span>
              </span>
              <span className="text-[11px] text-slate-500 font-medium">{date}</span>
            </div>

            <h4 className="text-sm font-black text-slate-900">
              {title || 'वेळापत्रक शीर्षक'}
            </h4>

            <p className="text-xs text-slate-600">
              {message}
              {reasonForChange && ` • कारण: ${reasonForChange}`}
              {estimatedRestorationTime && ` • पूर्ववत वेळ: ${estimatedRestorationTime}`}
            </p>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
              <span className="font-bold flex items-center gap-1 text-slate-800">
                <MapPin className="w-3 h-3 text-[#1E834B]" />
                {ward}
              </span>
              <span className="font-bold bg-[#E8F5E9] text-[#0F3822] px-2 py-0.5 rounded">
                {startTime} ते {endTime}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2 pt-2">
          <button
            type="button"
            onClick={handleSaveDraft}
            className="btn-secondary py-3 px-4 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{t.saveDraftScheduleBtn}</span>
          </button>

          <button
            type="submit"
            className="btn-primary py-3 px-4 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
          >
            <Send className="w-4 h-4 text-amber-300" />
            <span>{t.publishScheduleBtn}</span>
          </button>
        </div>
      </form>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm sm:max-w-md w-full p-5 space-y-4 shadow-2xl animate-fade-in border border-emerald-900/10">
            <h3 className="text-base font-black text-[#0F3822]">
              वेळापत्रक प्रसिद्ध करण्याची खात्री
            </h3>

            <p className="text-xs text-slate-700 leading-relaxed">
              {t.confirmPublishChange}
            </p>

            <div className="p-3 bg-[#FAF8F2] rounded-xl text-xs space-y-1 text-slate-800 border border-[#EBE7D8]">
              <div><strong>शीर्षक:</strong> {title}</div>
              <div><strong>वॉर्ड:</strong> {ward}</div>
              <div><strong>वेळ:</strong> {date} ({startTime} - {endTime})</div>
              <div><strong>स्थिती:</strong> {t.scheduleStatus[status]}</div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                {t.cancel}
              </button>

              <button
                type="button"
                onClick={() => handleExecuteSave(true)}
                className="btn-primary py-2 px-4 text-xs font-bold cursor-pointer"
              >
                होय, आता प्रसिद्ध करा (Publish)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
