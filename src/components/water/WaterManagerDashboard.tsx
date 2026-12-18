import React, { useState, useMemo } from 'react';
import { WaterSchedule, StaffUser, Language, Village, WaterScheduleStatus } from '../../types';
import { translations } from '../../i18n/translations';
import { storage } from '../../services/storage';
import { 
  Droplets, 
  Plus, 
  Calendar, 
  Clock, 
  MapPin, 
  AlertTriangle, 
  XCircle, 
  CheckCircle, 
  History, 
  ArrowLeft, 
  Edit, 
  RefreshCw, 
  AlertCircle,
  Eye,
  Trash2
} from 'lucide-react';

interface WaterManagerDashboardProps {
  staffUser: StaffUser;
  village: Village;
  lang: Language;
  waterSchedules: WaterSchedule[];
  onRefresh: () => void;
  onCreateNew: () => void;
  onEditSchedule: (schedule: WaterSchedule) => void;
  onBack: () => void;
  onLogout?: () => void;
}

export const WaterManagerDashboard: React.FC<WaterManagerDashboardProps> = ({
  staffUser,
  village,
  lang,
  waterSchedules,
  onRefresh,
  onCreateNew,
  onEditSchedule,
  onBack,
  onLogout
}) => {
  const t = translations[lang];

  // Filters
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'upcoming'>('all');
  const [selectedWard, setSelectedWard] = useState<string>('all');

  // Status Action Modals
  const [selectedScheduleForAction, setSelectedScheduleForAction] = useState<WaterSchedule | null>(null);
  const [actionType, setActionType] = useState<'delay' | 'cancel' | 'live' | 'reschedule' | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [actionRestorationTime, setActionRestorationTime] = useState('');
  const [showAuditModalFor, setShowAuditModalFor] = useState<WaterSchedule | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Today ISO date in IST YYYY-MM-DD
  const todayStr = useMemo(() => {
    return new Date().toISOString().split('T')[0];
  }, []);

  // Filtered schedules
  const filteredSchedules = useMemo(() => {
    return waterSchedules.filter((s) => {
      if (dateFilter === 'today' && s.date !== todayStr) return false;
      if (dateFilter === 'upcoming' && s.date < todayStr) return false;
      if (selectedWard !== 'all') {
        if (!s.ward.includes(selectedWard) && !s.ward.includes('Entire Village')) return false;
      }
      return true;
    });
  }, [waterSchedules, dateFilter, selectedWard, todayStr]);

  const handleTriggerAction = (schedule: WaterSchedule, type: 'delay' | 'cancel' | 'live') => {
    setSelectedScheduleForAction(schedule);
    setActionType(type);
    setActionReason(schedule.reasonForChange || '');
    setActionRestorationTime(schedule.estimatedRestorationTime || '');
  };

  const handleConfirmStatusChange = () => {
    if (!selectedScheduleForAction || !actionType) return;

    let targetStatus: WaterScheduleStatus = 'scheduled';
    if (actionType === 'delay') targetStatus = 'delayed';
    if (actionType === 'cancel') targetStatus = 'cancelled';
    if (actionType === 'live') targetStatus = 'live';

    try {
      storage.updateWaterScheduleStatus(
        selectedScheduleForAction.id,
        targetStatus,
        actionReason.trim() || undefined,
        actionRestorationTime.trim() || undefined,
        staffUser
      );

      setToastMessage('पाणीपुरवठा स्थिती यशस्वीरित्या अद्यतनित झाली!');
      setTimeout(() => setToastMessage(null), 3000);
      setSelectedScheduleForAction(null);
      setActionType(null);
      setActionReason('');
      setActionRestorationTime('');
      onRefresh();
    } catch (e: any) {
      setActionError(e.message || 'Error updating schedule');
    }
  };

  const handleDeleteSchedule = (id: string) => {
    if (window.confirm('तुम्हाला हे पाणीपुरवठा वेळापत्रक हटवायचे आहे का?')) {
      storage.deleteWaterSchedule(id);
      onRefresh();
    }
  };

  const getStatusBadge = (status: WaterScheduleStatus) => {
    switch (status) {
      case 'delayed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
            <AlertTriangle className="w-3 h-3 text-amber-700" />
            <span>{t.scheduleStatus.delayed}</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-900 border border-red-300">
            <XCircle className="w-3 h-3 text-red-700" />
            <span>{t.scheduleStatus.cancelled}</span>
          </span>
        );
      case 'live':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-900 border border-blue-300 animate-pulse">
            <Droplets className="w-3 h-3 text-blue-600" />
            <span>{t.scheduleStatus.live}</span>
          </span>
        );
      case 'scheduled':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
            <CheckCircle className="w-3 h-3 text-emerald-600" />
            <span>{t.scheduleStatus.scheduled}</span>
          </span>
        );
    }
  };

  return (
    <div className="max-w-md mx-auto sm:max-w-xl md:max-w-3xl px-4 pt-3 pb-24 space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="p-2 rounded-xl bg-white border border-slate-200 text-[#0F3822] hover:bg-slate-50 transition-colors flex items-center gap-1.5 text-xs font-bold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>डॅशबोर्डवर परत जा</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-blue-900 bg-blue-100 px-2.5 py-1 rounded-full border border-blue-200">
            💧 {staffUser.roleTitleMr}
          </span>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="px-2.5 py-1 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold cursor-pointer"
            >
              {t.signOutBtn}
            </button>
          )}
        </div>
      </div>

      {toastMessage && (
        <div role="status" className="p-3 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold text-center animate-fade-in">
          ✓ {toastMessage}
        </div>
      )}

      {actionError && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="text-red-600 cursor-pointer">✕</button>
        </div>
      )}

      {/* Main Hero Card for Water Desk */}
      <div className="rounded-2xl shadow-md border border-emerald-950/20 p-4 sm:p-5 bg-gradient-to-tr from-[#0F3822] via-[#165634] to-[#1E834B] text-white space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 bg-black/20 px-2 py-0.5 rounded">
              जल व्यवस्थापन कक्ष (Water Desk)
            </span>
            <h1 className="text-xl sm:text-2xl font-black mt-1 text-white tracking-tight">
              {t.waterDashboardTitle}
            </h1>
            <p className="text-xs text-emerald-100 mt-0.5">
              {village.nameMr} • पाणीपुरवठा वेळापत्रक, विलंब व दुरुस्ती नियंत्रण
            </p>
          </div>

          <button
            onClick={onCreateNew}
            className="py-2.5 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-[#0F3822] font-black text-xs flex items-center gap-1.5 shadow-md transition-all shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>{t.createScheduleBtn}</span>
          </button>
        </div>
      </div>

      {/* Filter Row */}
      <div className="card-tactile p-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 text-xs">
        {/* Date Filters */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          {[
            { id: 'all', label: 'सर्व वेळापत्रके (All)' },
            { id: 'today', label: 'आजचे (Today)' },
            { id: 'upcoming', label: 'आगामी (Upcoming)' }
          ].map((df) => (
            <button
              key={df.id}
              onClick={() => setDateFilter(df.id as any)}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                dateFilter === df.id
                  ? 'bg-white text-[#0F3822] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {df.label}
            </button>
          ))}
        </div>

        {/* Ward Filter */}
        <div className="flex items-center gap-1.5 min-w-[170px]">
          <span className="text-[11px] font-bold text-slate-500 shrink-0">प्रभाग:</span>
          <select
            value={selectedWard}
            onChange={(e) => setSelectedWard(e.target.value)}
            className="w-full p-1.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 font-semibold focus:outline-none"
          >
            <option value="all">सर्व वॉर्ड (All Wards)</option>
            {village.wards.map((w) => (
              <option key={w} value={w.split(':')[0]}>{w}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Water Schedules List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold text-[#0F3822] uppercase tracking-wider">
            नोंदणीकृत वेळापत्रके ({filteredSchedules.length})
          </h2>
          <span className="text-[10px] text-slate-500">
            स्थानिक वेळ: <strong>Asia/Kolkata (IST)</strong>
          </span>
        </div>

        {filteredSchedules.length === 0 ? (
          <div className="card-tactile p-8 text-center text-slate-500 text-xs">
            <p>कोणतेही पाणीपुरवठा वेळापत्रक आढळले नाही.</p>
          </div>
        ) : (
          filteredSchedules.map((schedule) => (
            <div
              key={schedule.id}
              className="card-tactile p-4 space-y-3 hover:border-blue-400 transition-all border-l-4 border-l-blue-600"
            >
              {/* Header row */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    {schedule.title}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-slate-600 mt-0.5">
                    <span className="flex items-center gap-1 font-bold text-slate-800">
                      <MapPin className="w-3.5 h-3.5 text-[#1E834B]" />
                      {schedule.ward}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1 font-semibold">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {schedule.date}
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                  {getStatusBadge(schedule.status)}
                </div>
              </div>

              {/* Timing & Pressure Pill */}
              <div className="p-2.5 rounded-xl bg-[#F8F6F0] border border-[#E3DFC9] flex items-center justify-between text-xs font-bold text-[#0F3822] flex-wrap gap-2">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#1E834B]" />
                  <span>वेळ: {schedule.startTime} ते {schedule.endTime} (IST)</span>
                </div>

                {schedule.recurrence && schedule.recurrence !== 'none' && (
                  <span className="text-[10px] bg-white px-2 py-0.5 rounded-md border border-slate-200 text-slate-600 font-semibold">
                    पुनरावृत्ती: {t.recurrenceOptions[schedule.recurrence]}
                  </span>
                )}
              </div>

              {/* Message */}
              <p className="text-xs text-slate-700 bg-white p-2.5 rounded-xl border border-slate-100 leading-relaxed">
                "{schedule.message}"
              </p>

              {/* Reason & Estimated restoration if delayed/cancelled */}
              {(schedule.status === 'delayed' || schedule.status === 'cancelled') && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
                  {schedule.reasonForChange && (
                    <div>
                      <strong className="text-amber-900">कारणास्तव बदल:</strong> {schedule.reasonForChange}
                    </div>
                  )}
                  {schedule.estimatedRestorationTime && (
                    <div>
                      <strong className="text-amber-900">अंदाजे पूर्ववत वेळ:</strong> {schedule.estimatedRestorationTime}
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons Row */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between flex-wrap gap-1.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onEditSchedule(schedule)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>{t.editScheduleBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAuditModalFor(schedule)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>इतिहास ({schedule.changeHistory?.length || 1})</span>
                  </button>
                </div>

                {/* Quick Status Control Buttons */}
                <div className="flex items-center gap-1.5">
                  {schedule.status !== 'live' && schedule.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => handleTriggerAction(schedule, 'live')}
                      className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Droplets className="w-3 h-3 text-blue-600" />
                      <span>सुरू करा</span>
                    </button>
                  )}

                  {schedule.status !== 'delayed' && (
                    <button
                      type="button"
                      onClick={() => handleTriggerAction(schedule, 'delay')}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <AlertTriangle className="w-3 h-3 text-amber-600" />
                      <span>विलंब</span>
                    </button>
                  )}

                  {schedule.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => handleTriggerAction(schedule, 'cancel')}
                      className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-900 border border-red-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3 h-3 text-red-600" />
                      <span>रद्द</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteSchedule(schedule.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    title="हटवा"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Delay / Cancel / Status Action Modal */}
      {actionType && selectedScheduleForAction && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm sm:max-w-md w-full p-5 space-y-4 shadow-2xl animate-fade-in border border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#0F3822]">
                {actionType === 'delay' ? t.reportDelayBtn : actionType === 'cancel' ? t.cancelSupplyBtn : t.markLiveBtn}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setActionType(null);
                  setSelectedScheduleForAction(null);
                }}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-2.5 bg-slate-50 rounded-xl text-xs text-slate-700">
              वेळापत्रक: <strong>{selectedScheduleForAction.title}</strong> ({selectedScheduleForAction.ward})
            </div>

            {(actionType === 'delay' || actionType === 'cancel') && (
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  {t.reasonChangeLabel} *
                </label>
                <textarea
                  rows={2}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder={t.reasonChangePlaceholder}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  required
                />
              </div>
            )}

            {actionType === 'delay' && (
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  {t.estRestorationLabel}
                </label>
                <input
                  type="text"
                  value={actionRestorationTime}
                  onChange={(e) => setActionRestorationTime(e.target.value)}
                  placeholder={t.estRestorationPlaceholder}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                />
              </div>
            )}

            <p className="text-[11px] text-slate-500">
              हा बदल नागरिकांच्या "गावातील घडामोडी" पानावरील अपडेटमध्ये त्वरित प्रतिबिंबित होईल.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setActionType(null);
                  setSelectedScheduleForAction(null);
                }}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmStatusChange}
                className="btn-primary py-2 px-4 text-xs font-bold cursor-pointer"
              >
                बदल प्रसिद्ध करा (Publish Change)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audit History Modal */}
      {showAuditModalFor && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm sm:max-w-md w-full p-5 space-y-4 shadow-2xl animate-fade-in border border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#0F3822] flex items-center gap-1.5">
                <History className="w-4 h-4 text-[#1E834B]" />
                <span>{t.auditHistoryTitle}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAuditModalFor(null)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-500">
              वेळापत्रक: <strong>{showAuditModalFor.title}</strong>
            </p>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {showAuditModalFor.changeHistory && showAuditModalFor.changeHistory.length > 0 ? (
                showAuditModalFor.changeHistory.map((entry) => (
                  <div key={entry.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span className="font-bold text-slate-800">{entry.changedBy}</span>
                      <span>{new Date(entry.timestamp).toLocaleString('en-GB')}</span>
                    </div>
                    <p className="font-semibold text-slate-800">{entry.summary}</p>
                    {entry.reason && (
                      <p className="text-[11px] text-slate-600">कारण: {entry.reason}</p>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 italic text-center p-4">
                  कोणतीही मागील नोंद उपलब्ध नाही.
                </p>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 text-right">
              <button
                type="button"
                onClick={() => setShowAuditModalFor(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800"
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
