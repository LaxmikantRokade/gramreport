import React, { useState, useEffect } from 'react';
import { StaffUser, WardArea, WardAuditLog, Language, Village } from '../../types';
import { storage } from '../../services/storage';
import { translations } from '../../i18n/translations';
import { 
  MapPin, 
  Plus, 
  Edit3, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  History, 
  ArrowLeft, 
  Shield, 
  Search,
  Building,
  Info,
  FileText
} from 'lucide-react';

interface WardManagementProps {
  currentStaff: StaffUser;
  village: Village;
  lang: Language;
  onBack: () => void;
}

export const WardManagement: React.FC<WardManagementProps> = ({
  currentStaff,
  village,
  lang,
  onBack
}) => {
  const t = translations[lang];

  // State
  const [wards, setWards] = useState<WardArea[]>([]);
  const [auditLogs, setAuditLogs] = useState<WardAuditLog[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showInactive, setShowInactive] = useState(true);
  const [showAuditDrawer, setShowAuditDrawer] = useState(false);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingWard, setEditingWard] = useState<WardArea | null>(null);
  const [deactivatingWard, setDeactivatingWard] = useState<{
    ward: WardArea;
    stats: { residentCount: number; complaintCount: number };
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Add Form
  const [newCode, setNewCode] = useState('');
  const [newNameMr, setNewNameMr] = useState('');
  const [newNameHi, setNewNameHi] = useState('');
  const [newNameEn, setNewNameEn] = useState('');

  // Edit Form
  const [editCode, setEditCode] = useState('');
  const [editNameMr, setEditNameMr] = useState('');
  const [editNameHi, setEditNameHi] = useState('');
  const [editNameEn, setEditNameEn] = useState('');

  const reloadData = () => {
    setWards(storage.getWards(village.id, true));
    setAuditLogs(storage.getWardAuditLogs(village.id));
  };

  useEffect(() => {
    reloadData();
  }, [village]);

  // Filtered wards
  const filteredWards = wards.filter(w => {
    if (!showInactive && !w.isActive) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchCode = w.code.toLowerCase().includes(q);
      const matchMr = w.nameMr.toLowerCase().includes(q);
      const matchEn = (w.nameEn || '').toLowerCase().includes(q);
      const matchHi = (w.nameHi || '').toLowerCase().includes(q);
      if (!matchCode && !matchMr && !matchEn && !matchHi) return false;
    }
    return true;
  });

  // Handle Add Ward
  const handleAddWard = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!newCode.trim()) {
      setFormError(lang === 'mr' ? 'कृपया प्रभाग क्रमांक / कोड प्रविष्ट करा.' : 'Please enter ward code/number.');
      return;
    }

    if (!newNameMr.trim()) {
      setFormError(lang === 'mr' ? 'कृपया प्रभागाचे मराठी नाव प्रविष्ट करा.' : 'Please enter Marathi name.');
      return;
    }

    const res = storage.addWard(currentStaff, {
      villageId: village.id,
      code: newCode.trim(),
      nameMr: newNameMr.trim(),
      nameHi: newNameHi.trim() || undefined,
      nameEn: newNameEn.trim() || undefined
    });

    if (res.error) {
      setFormError(res.error);
      return;
    }

    setShowAddModal(false);
    setNewCode('');
    setNewNameMr('');
    setNewNameHi('');
    setNewNameEn('');
    reloadData();
  };

  // Open Edit Modal
  const openEditModal = (ward: WardArea) => {
    setEditingWard(ward);
    setEditCode(ward.code);
    setEditNameMr(ward.nameMr);
    setEditNameHi(ward.nameHi || '');
    setEditNameEn(ward.nameEn || '');
    setFormError(null);
  };

  // Handle Edit Ward
  const handleEditWard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWard) return;
    setFormError(null);

    if (!editCode.trim() || !editNameMr.trim()) {
      setFormError(lang === 'mr' ? 'कृपया कोड आणि नाव प्रविष्ट करा.' : 'Please enter code and name.');
      return;
    }

    const res = storage.updateWard(currentStaff, editingWard.id, {
      code: editCode.trim(),
      nameMr: editNameMr.trim(),
      nameHi: editNameHi.trim() || undefined,
      nameEn: editNameEn.trim() || undefined
    });

    if (res.error) {
      setFormError(res.error);
      return;
    }

    setEditingWard(null);
    reloadData();
  };

  // Prompt Deactivate with usage stats
  const promptDeactivate = (ward: WardArea) => {
    const stats = storage.getWardUsage(village.id, ward.fullNameMr);
    setDeactivatingWard({ ward, stats });
  };

  // Handle Toggle Active
  const handleToggleActive = (ward: WardArea, activate: boolean) => {
    setActionError(null);
    const res = storage.setWardStatus(currentStaff, ward.id, activate);
    if (res.error) {
      setActionError(res.error);
      return;
    }
    setDeactivatingWard(null);
    reloadData();
  };

  return (
    <div className="max-w-md mx-auto sm:max-w-xl md:max-w-4xl px-4 pt-3 pb-24 space-y-4 font-sans">
      {/* Top Header Card */}
      <div className="relative overflow-hidden rounded-2xl bg-[#0F3822] text-white p-4 sm:p-5 border border-[#165634] shadow-md">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title={t.backToStaffDashboard}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-400 text-[#0F3822] px-2 py-0.5 rounded-md">
                  {t.adminSection}
                </span>
                <span className="text-xs text-emerald-200">
                  {village.nameMr}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black mt-0.5 text-white tracking-tight">
                {t.manageWardsTitle}
              </h1>
              <p className="text-xs text-emerald-100">
                {t.manageWardsSubtitle}
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowAuditDrawer(!showAuditDrawer)}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs ${
              showAuditDrawer ? 'bg-amber-400 text-[#0F3822]' : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <History className="w-4 h-4" />
            <span className="hidden sm:inline">{t.wardAuditLogs}</span>
          </button>
        </div>
      </div>

      {/* Preservation Rule Alert Banner */}
      {actionError && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="text-red-600 cursor-pointer">✕</button>
        </div>
      )}
      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-xs text-emerald-900 shadow-2xs">
        <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>{lang === 'mr' ? 'ऐतिहासिक अखंडता हमी: ' : 'Data Integrity Guarantee: '}</strong>
          {t.wardHistoryPreservedNote}
        </p>
      </div>

      {/* Action and Filter Bar */}
      <div className="card-tactile p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'mr' ? 'प्रभाग कोड किंवा नाव शोधा...' : 'Search ward code or area name...'}
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#FDFCFB] rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1E834B] text-slate-800"
            />
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer bg-white px-2.5 py-2 rounded-xl border border-slate-200">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="rounded text-[#1E834B] focus:ring-[#1E834B]"
              />
              <span>{lang === 'mr' ? 'निष्क्रिय दाखवा' : 'Show Inactive'}</span>
            </label>

            <button
              onClick={() => {
                setShowAddModal(true);
                setFormError(null);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#0F3822] hover:bg-[#165634] text-amber-300 font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addNewWardBtn}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Wards List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#1E834B]" />
            <span>{t.wardList} ({filteredWards.length})</span>
          </h2>
          <span className="text-[11px] text-slate-500">
            {lang === 'mr' ? 'नवीन तक्रारी व नोंदींमध्ये सक्रिय प्रभाग उपलब्ध राहतील' : 'Active wards populate citizen dropdowns'}
          </span>
        </div>

        {filteredWards.length === 0 ? (
          <div className="card-tactile p-8 text-center text-slate-500 space-y-2">
            <MapPin className="w-10 h-10 mx-auto text-slate-300" />
            <p className="text-sm font-bold text-slate-700">{t.noWardsFound}</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {lang === 'mr' 
                ? 'गावात नागरिकांना तक्रार नोंदवण्यासाठी आणि खाते तयार करण्यासाठी किमान एक सक्रिय प्रभाग आवश्यक आहे.' 
                : 'At least one active ward is required for residents to report issues and register accounts.'}
            </p>
            <button
              onClick={() => setShowAddModal(true)}
              className="mt-2 inline-flex items-center gap-1 px-4 py-2 bg-[#0F3822] text-amber-300 text-xs font-bold rounded-xl cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addNewWardBtn}</span>
            </button>
          </div>
        ) : (
          filteredWards.map((ward) => {
            const usage = storage.getWardUsage(village.id, ward.fullNameMr);
            const isActive = ward.isActive !== false;

            return (
              <div 
                key={ward.id}
                className={`card-tactile p-4 transition-all border-l-4 ${
                  isActive ? 'border-l-emerald-600' : 'border-l-slate-400 opacity-75 bg-slate-50'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-900 text-sm sm:text-base">
                        {ward.fullNameMr}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {isActive ? t.activeStatus : t.inactiveStatus}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      {ward.nameEn && (
                        <span className="text-slate-500">
                          EN: <strong className="text-slate-700">{ward.nameEn}</strong>
                        </span>
                      )}
                      {ward.nameHi && (
                        <span className="text-slate-500">
                          HI: <strong className="text-slate-700">{ward.nameHi}</strong>
                        </span>
                      )}
                      <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50/80 px-2 py-0.5 rounded">
                        {usage.complaintCount} तक्रारी • {usage.residentCount} नागरिक
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 self-end sm:self-center border-t sm:border-t-0 pt-2 sm:pt-0 w-full sm:w-auto justify-end">
                    <button
                      onClick={() => openEditModal(ward)}
                      className="p-2 rounded-lg hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer text-xs flex items-center gap-1"
                      title={t.editWard}
                    >
                      <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                      <span className="hidden sm:inline">{lang === 'mr' ? 'बदला' : 'Edit'}</span>
                    </button>

                    {isActive ? (
                      <button
                        onClick={() => promptDeactivate(ward)}
                        className="p-2 rounded-lg hover:bg-red-50 text-red-700 border border-red-200 transition-colors cursor-pointer text-xs flex items-center gap-1"
                        title={t.deactivateWard}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{lang === 'mr' ? 'निष्क्रिय करा' : 'Deactivate'}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleToggleActive(ward, true)}
                        className="p-2 rounded-lg hover:bg-emerald-50 text-emerald-700 border border-emerald-300 transition-colors cursor-pointer text-xs flex items-center gap-1"
                        title={t.activateWard}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{lang === 'mr' ? 'सक्रिय करा' : 'Activate'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Audit Drawer (Append-Only Ward History) */}
      {showAuditDrawer && (
        <div className="card-tactile p-4 space-y-3 bg-[#FAF8F5] border border-amber-200">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0F3822] flex items-center gap-1.5">
              <History className="w-4 h-4 text-amber-600" />
              <span>{t.wardAuditLogs}</span>
            </h3>
            <span className="text-[10px] text-slate-500 font-mono">
              {auditLogs.length} नोंदी
            </span>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1 text-xs">
            {auditLogs.length === 0 ? (
              <p className="text-slate-500 py-3 text-center">{t.noAuditLogs}</p>
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-800">
                      {log.wardFullName}
                    </span>
                    <span className="text-slate-400 font-mono">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {new Date(log.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-slate-600 font-medium">
                    {log.details}
                  </p>
                  <div className="text-[10px] text-emerald-800 font-semibold">
                    कारवाईकर्ता: {log.actorName} ({log.actorStaffId})
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ADD WARD MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-emerald-900/10">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-extrabold text-[#0F3822] flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#1E834B]" />
                {t.addNewWardBtn}
              </h2>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddWard} className="space-y-3.5">
              {formError && (
                <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs flex items-start gap-2 border border-red-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.wardCode} *
                </label>
                <input
                  type="text"
                  required
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder={t.wardCodePlaceholder}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.wardNameMr} *
                </label>
                <input
                  type="text"
                  required
                  value={newNameMr}
                  onChange={(e) => setNewNameMr(e.target.value)}
                  placeholder={t.wardNameMrPlaceholder}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.wardNameHi}
                  </label>
                  <input
                    type="text"
                    value={newNameHi}
                    onChange={(e) => setNewNameHi(e.target.value)}
                    placeholder="उदा. हनुमान नगर"
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.wardNameEn}
                  </label>
                  <input
                    type="text"
                    value={newNameEn}
                    onChange={(e) => setNewNameEn(e.target.value)}
                    placeholder="e.g. Hanuman Nagar"
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
              </div>

              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-900 space-y-1">
                <div className="font-bold flex items-center gap-1 text-amber-800">
                  <Shield className="w-3.5 h-3.5" />
                  <span>एकसारखे प्रभाग प्रतिबंध (Duplicate Check)</span>
                </div>
                <p>
                  गावात एकाच कोड किंवा नावाचा प्रभाग दोनदा नोंदवता येणार नाही.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#0F3822] hover:bg-[#165634] text-amber-300 cursor-pointer shadow-sm"
                >
                  {t.addNewWardBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT WARD MODAL */}
      {editingWard && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-emerald-900/10">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-extrabold text-[#0F3822] flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-[#1E834B]" />
                {t.editWard} ({editingWard.code})
              </h2>
              <button
                onClick={() => setEditingWard(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditWard} className="space-y-3.5">
              {formError && (
                <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs flex items-start gap-2 border border-red-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.wardCode} *
                </label>
                <input
                  type="text"
                  required
                  value={editCode}
                  onChange={(e) => setEditCode(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.wardNameMr} *
                </label>
                <input
                  type="text"
                  required
                  value={editNameMr}
                  onChange={(e) => setEditNameMr(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.wardNameHi}
                  </label>
                  <input
                    type="text"
                    value={editNameHi}
                    onChange={(e) => setEditNameHi(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.wardNameEn}
                  </label>
                  <input
                    type="text"
                    value={editNameEn}
                    onChange={(e) => setEditNameEn(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
              </div>

              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-[11px] text-emerald-900 space-y-1">
                <div className="font-bold flex items-center gap-1 text-emerald-800">
                  <Info className="w-3.5 h-3.5" />
                  <span>{lang === 'mr' ? 'ऐतिहासिक नोंद हमी' : 'Historical Record Notice'}</span>
                </div>
                <p>
                  प्रभाग नाव बदलल्यास नवीन नोंदींसाठी अद्ययावत नाव वापरले जाईल; भूतकाळातील तक्रारींचा मूळ संदर्भ सुरक्षित राहील.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setEditingWard(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#0F3822] hover:bg-[#165634] text-white cursor-pointer shadow-sm"
                >
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DEACTIVATE CONFIRMATION WITH USAGE STATS MODAL */}
      {deactivatingWard && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-amber-300">
            <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-extrabold text-slate-900">
                {t.deactivateWard}
              </h3>
              <p className="text-xs text-slate-600">
                {t.wardDeactivateUsageWarning}
              </p>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 mt-2 space-y-1">
                <div className="text-sm text-[#0F3822]">{deactivatingWard.ward.fullNameMr}</div>
                <div className="text-amber-800 font-semibold text-[11px]">
                  {t.wardUsageStats
                    .replace('{complaints}', String(deactivatingWard.stats.complaintCount))
                    .replace('{residents}', String(deactivatingWard.stats.residentCount))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setDeactivatingWard(null)}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                onClick={() => handleToggleActive(deactivatingWard.ward, false)}
                className="flex-1 py-2 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white cursor-pointer shadow-sm"
              >
                {t.deactivateWard}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
