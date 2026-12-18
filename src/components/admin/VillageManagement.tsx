import React, { useState, useEffect } from 'react';
import { StaffUser, Village, VillageAuditLog, Language } from '../../types';
import { storage } from '../../services/storage';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { translations } from '../../i18n/translations';
import { 
  Building2, 
  Plus, 
  Edit3, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  History, 
  ArrowLeft, 
  Shield, 
  Search,
  MapPin,
  Phone,
  Info,
  Check,
  UserCheck
} from 'lucide-react';

interface VillageManagementProps {
  currentStaff: StaffUser;
  village: Village;
  lang: Language;
  onBack: () => void;
  onVillageUpdated?: (updatedVillage: Village) => void;
}

export const VillageManagement: React.FC<VillageManagementProps> = ({
  currentStaff,
  village,
  lang,
  onBack,
  onVillageUpdated
}) => {
  const t = translations[lang];

  // State
  const [villages, setVillages] = useState<Village[]>([]);
  const [auditLogs, setAuditLogs] = useState<VillageAuditLog[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showInactive, setShowInactive] = useState(true);
  const [showAuditDrawer, setShowAuditDrawer] = useState(false);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingVillage, setEditingVillage] = useState<Village | null>(null);
  const [deactivatingVillage, setDeactivatingVillage] = useState<{
    village: Village;
    stats: { residentCount: number; complaintCount: number; wardCount: number; scheduleCount: number };
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Add Form
  const [addNameMr, setAddNameMr] = useState('');
  const [addNameHi, setAddNameHi] = useState('');
  const [addNameEn, setAddNameEn] = useState('');
  const [addDistrictMr, setAddDistrictMr] = useState('पुणे');
  const [addDistrictEn, setAddDistrictEn] = useState('Pune');
  const [addTaluka, setAddTaluka] = useState('शिरूर');
  const [addPincode, setAddPincode] = useState('412210');
  const [addOfficeAddress, setAddOfficeAddress] = useState('');
  const [addOfficePhone, setAddOfficePhone] = useState('');

  // Edit Form
  const [editNameMr, setEditNameMr] = useState('');
  const [editNameHi, setEditNameHi] = useState('');
  const [editNameEn, setEditNameEn] = useState('');
  const [editDistrictMr, setEditDistrictMr] = useState('');
  const [editDistrictEn, setEditDistrictEn] = useState('');
  const [editTaluka, setEditTaluka] = useState('');
  const [editPincode, setEditPincode] = useState('');
  const [editOfficeAddress, setEditOfficeAddress] = useState('');
  const [editOfficePhone, setEditOfficePhone] = useState('');
  const [editSarpanch, setEditSarpanch] = useState('');
  const [editGramSevak, setEditGramSevak] = useState('');

  const reloadData = () => {
    const list = storage.getVillages(true);
    setVillages(list);
    setAuditLogs(storage.getVillageAuditLogs());
  };

  useEffect(() => {
    reloadData();
  }, []);

  // Filtered villages list
  const filteredVillages = villages.filter(v => {
    if (!showInactive && v.isActive === false) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchMr = v.nameMr.toLowerCase().includes(q);
      const matchEn = v.nameEn.toLowerCase().includes(q);
      const matchDist = v.districtMr.toLowerCase().includes(q) || v.districtEn.toLowerCase().includes(q);
      const matchPin = v.pincode.includes(q);
      if (!matchMr && !matchEn && !matchDist && !matchPin) return false;
    }
    return true;
  });

  // Handle Add Village
  const handleAddVillage = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!addNameMr.trim()) {
      setFormError(lang === 'mr' ? 'कृपया गावाचे मराठी नाव प्रविष्ट करा.' : 'Please enter village Marathi name.');
      return;
    }

    if (!addNameEn.trim()) {
      setFormError(lang === 'mr' ? 'कृपया गावाचे इंग्रजी नाव प्रविष्ट करा.' : 'Please enter village English name.');
      return;
    }

    const cleanPin = addPincode.replace(/\D/g, '');
    if (cleanPin.length !== 6) {
      setFormError(lang === 'mr' ? 'कृपया ६ अंकी वैध पिनकोड प्रविष्ट करा.' : 'Please enter a valid 6-digit PIN code.');
      return;
    }

    const res = storage.addVillage(currentStaff, {
      nameMr: addNameMr.trim(),
      nameHi: addNameHi.trim() || addNameMr.trim(),
      nameEn: addNameEn.trim(),
      districtMr: addDistrictMr.trim(),
      districtEn: addDistrictEn.trim(),
      taluka: addTaluka.trim(),
      pincode: cleanPin,
      officeAddressMr: addOfficeAddress.trim() || undefined,
      officePhone: addOfficePhone.trim() || undefined
    });

    if (res.error) {
      setFormError(res.error);
      return;
    }

    setShowAddModal(false);
    setAddNameMr('');
    setAddNameHi('');
    setAddNameEn('');
    reloadData();
  };

  // Open Edit Modal
  const openEditModal = (v: Village) => {
    setEditingVillage(v);
    setEditNameMr(v.nameMr);
    setEditNameHi(v.nameHi || '');
    setEditNameEn(v.nameEn);
    setEditDistrictMr(v.districtMr);
    setEditDistrictEn(v.districtEn);
    setEditTaluka(v.taluka || '');
    setEditPincode(v.pincode);
    setEditOfficeAddress(v.officeAddressMr || '');
    setEditOfficePhone(v.officePhone || '');
    setEditSarpanch(v.sarpanchNameMr || '');
    setEditGramSevak(v.gramSevakNameMr || '');
    setFormError(null);
  };

  // Handle Update Village
  const handleUpdateVillage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVillage) return;
    setFormError(null);

    if (!editNameMr.trim() || !editNameEn.trim()) {
      setFormError(lang === 'mr' ? 'कृपया मराठी व इंग्रजी नाव प्रविष्ट करा.' : 'Please enter Marathi and English name.');
      return;
    }

    const cleanPin = editPincode.replace(/\D/g, '');
    if (cleanPin.length !== 6) {
      setFormError(lang === 'mr' ? 'कृपया ६ अंकी वैध पिनकोड प्रविष्ट करा.' : 'Please enter valid 6-digit PIN code.');
      return;
    }

    const res = storage.updateVillage(currentStaff, editingVillage.id, {
      nameMr: editNameMr.trim(),
      nameHi: editNameHi.trim() || editNameMr.trim(),
      nameEn: editNameEn.trim(),
      districtMr: editDistrictMr.trim(),
      districtEn: editDistrictEn.trim(),
      taluka: editTaluka.trim(),
      pincode: cleanPin,
      officeAddressMr: editOfficeAddress.trim() || undefined,
      officePhone: editOfficePhone.trim() || undefined,
      sarpanchNameMr: editSarpanch.trim() || undefined,
      gramSevakNameMr: editGramSevak.trim() || undefined
    });

    if (res.error) {
      setFormError(res.error);
      return;
    }

    if (res.village && onVillageUpdated && res.village.id === village.id) {
      onVillageUpdated(res.village);
    }

    setEditingVillage(null);
    reloadData();
  };

  // Prompt Deactivate
  const promptDeactivate = (v: Village) => {
    const stats = storage.getVillageUsage(v.id);
    setDeactivatingVillage({ village: v, stats });
  };

  // Handle Toggle Active
  const handleToggleActive = (v: Village, activate: boolean) => {
    setActionError(null);
    const res = storage.setVillageStatus(currentStaff, v.id, activate);
    if (res.error) {
      setActionError(res.error);
      return;
    }

    if (res.village && onVillageUpdated && res.village.id === village.id) {
      onVillageUpdated(res.village);
    }

    setDeactivatingVillage(null);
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
                {t.manageVillagesTitle}
              </h1>
              <p className="text-xs text-emerald-100">
                {t.manageVillagesSubtitle}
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
            <span className="hidden sm:inline">{t.villageAuditLogs}</span>
          </button>
        </div>
      </div>

      {/* Immutable ID Guarantee & Local Demo Mode Notice */}
      {actionError && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="text-red-600 cursor-pointer">✕</button>
        </div>
      )}
      <div className="space-y-2">
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-xs text-emerald-900 shadow-2xs">
          <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>{lang === 'mr' ? 'स्थिर ओळख हमी: ' : 'Immutable ID Guarantee: '}</strong>
            {t.villageImmutableIdNote}
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-xs text-amber-900">
            <span className="flex items-center gap-1.5 font-bold">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <span>{t.sampleVillageNotice}</span>
            </span>
            <span className="text-[11px] text-amber-700">
              {lang === 'mr' ? 'क्लाउड कीज कॉन्फिगर होईपर्यंत डेटा स्थानिक आहे.' : 'Changes are stored on this device.'}
            </span>
          </div>
        )}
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
              placeholder={lang === 'mr' ? 'गाव, जिल्हा किंवा पिनकोड शोधा...' : 'Search village, district, or PIN code...'}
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
              <span>{t.addNewVillageBtn}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Villages List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-[#1E834B]" />
            <span>{t.villageList} ({filteredVillages.length})</span>
          </h2>
          <span className="text-[11px] text-slate-500">
            {t.activeVillagesOnlyNote}
          </span>
        </div>

        {filteredVillages.length === 0 ? (
          <div className="card-tactile p-8 text-center text-slate-500">
            <Building2 className="w-10 h-10 mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-bold">{lang === 'mr' ? 'कोणतेही गाव आढळले नाही.' : 'No villages found.'}</p>
          </div>
        ) : (
          filteredVillages.map((v) => {
            const usage = storage.getVillageUsage(v.id);
            const isActive = v.isActive !== false;
            const isCurrent = v.id === village.id;

            return (
              <div
                key={v.id}
                className={`card-tactile p-4 transition-all border-l-4 ${
                  isActive ? 'border-l-emerald-600' : 'border-l-slate-400 opacity-75 bg-slate-50'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-900 text-sm sm:text-base">
                        {v.nameMr}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">
                        ({v.nameEn})
                      </span>
                      {isCurrent && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                          {lang === 'mr' ? 'सध्या निवडलेले गाव' : 'Selected Village'}
                        </span>
                      )}
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {isActive ? t.activeStatus : t.inactiveStatus}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span className="text-slate-700 font-semibold">
                        जिल्हा: <strong>{v.districtMr}</strong> ({v.districtEn})
                      </span>
                      {v.taluka && (
                        <span className="text-slate-500">
                          तालुका: {v.taluka}
                        </span>
                      )}
                      <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-700 font-bold">
                        PIN: {v.pincode}
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {usage.residentCount} नागरिक • {usage.complaintCount} तक्रारी • {usage.wardCount} प्रभाग
                      </span>
                    </div>

                    {(v.officePhone || v.officeAddressMr) && (
                      <div className="text-[11px] text-slate-500 flex items-center gap-2 pt-0.5">
                        {v.officePhone && (
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3 text-emerald-600" />
                            {v.officePhone}
                          </span>
                        )}
                        {v.officeAddressMr && (
                          <span className="truncate max-w-xs text-slate-400">
                            • {v.officeAddressMr}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 self-end sm:self-center border-t sm:border-t-0 pt-2 sm:pt-0 w-full sm:w-auto justify-end">
                    <button
                      onClick={() => openEditModal(v)}
                      className="p-2 rounded-lg hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer text-xs flex items-center gap-1"
                      title={t.editVillage}
                    >
                      <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                      <span className="hidden sm:inline">{lang === 'mr' ? 'बदला' : 'Edit'}</span>
                    </button>

                    {isActive ? (
                      <button
                        onClick={() => promptDeactivate(v)}
                        className="p-2 rounded-lg hover:bg-red-50 text-red-700 border border-red-200 transition-colors cursor-pointer text-xs flex items-center gap-1"
                        title={t.deactivateVillage}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{lang === 'mr' ? 'निष्क्रिय करा' : 'Deactivate'}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleToggleActive(v, true)}
                        className="p-2 rounded-lg hover:bg-emerald-50 text-emerald-700 border border-emerald-300 transition-colors cursor-pointer text-xs flex items-center gap-1"
                        title={t.activateVillage}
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

      {/* Audit Drawer (Append-Only Village History) */}
      {showAuditDrawer && (
        <div className="card-tactile p-4 space-y-3 bg-[#FAF8F5] border border-amber-200">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0F3822] flex items-center gap-1.5">
              <History className="w-4 h-4 text-amber-600" />
              <span>{t.villageAuditLogs}</span>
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
                      {log.villageNameMr} ({log.villageId})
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

      {/* ADD VILLAGE MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-emerald-900/10 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-extrabold text-[#0F3822] flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#1E834B]" />
                {t.addNewVillageBtn}
              </h2>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddVillage} className="space-y-3.5">
              {formError && (
                <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs flex items-start gap-2 border border-red-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.villageNameMr} *
                </label>
                <input
                  type="text"
                  required
                  value={addNameMr}
                  onChange={(e) => setAddNameMr(e.target.value)}
                  placeholder={t.villageNameMrPlaceholder}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.villageNameEn} *
                  </label>
                  <input
                    type="text"
                    required
                    value={addNameEn}
                    onChange={(e) => setAddNameEn(e.target.value)}
                    placeholder={t.villageNameEnPlaceholder}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.villageNameHi}
                  </label>
                  <input
                    type="text"
                    value={addNameHi}
                    onChange={(e) => setAddNameHi(e.target.value)}
                    placeholder={t.villageNameHiPlaceholder}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.villageDistrict} *
                  </label>
                  <input
                    type="text"
                    required
                    value={addDistrictMr}
                    onChange={(e) => setAddDistrictMr(e.target.value)}
                    placeholder={t.villageDistrictPlaceholder}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.villageTaluka}
                  </label>
                  <input
                    type="text"
                    value={addTaluka}
                    onChange={(e) => setAddTaluka(e.target.value)}
                    placeholder={t.villageTalukaPlaceholder}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.villagePincode} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={addPincode}
                  onChange={(e) => setAddPincode(e.target.value)}
                  placeholder={t.villagePincodePlaceholder}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B] font-mono font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.villageOfficePhone}
                  </label>
                  <input
                    type="text"
                    value={addOfficePhone}
                    onChange={(e) => setAddOfficePhone(e.target.value)}
                    placeholder={t.villageOfficePhonePlaceholder}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.villageOfficeAddress}
                  </label>
                  <input
                    type="text"
                    value={addOfficeAddress}
                    onChange={(e) => setAddOfficeAddress(e.target.value)}
                    placeholder={t.villageOfficeAddressPlaceholder}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
              </div>

              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-900 space-y-1">
                <div className="font-bold flex items-center gap-1 text-amber-800">
                  <Shield className="w-3.5 h-3.5" />
                  <span>एकसारखे गाव प्रतिबंध (Duplicate Prevention)</span>
                </div>
                <p>
                  एकाच जिल्ह्यात एकाच नावाचे गाव दोनदा जोडता येणार नाही.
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
                  {t.addNewVillageBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT VILLAGE MODAL */}
      {editingVillage && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-emerald-900/10 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-extrabold text-[#0F3822] flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-[#1E834B]" />
                {t.editVillage} ({editingVillage.nameMr})
              </h2>
              <button
                onClick={() => setEditingVillage(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateVillage} className="space-y-3.5">
              {formError && (
                <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs flex items-start gap-2 border border-red-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Immutable ID Notice */}
              <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-300 text-[11px] text-emerald-950 flex items-center gap-2">
                <Info className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  स्थिर आयडी: <strong className="font-mono">{editingVillage.id}</strong> (हा आयडी बदलला जाणार नाही; तक्रारींचे सर्व संदर्भ जतन राहतील)
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.villageNameMr} *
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
                    {t.villageNameEn} *
                  </label>
                  <input
                    type="text"
                    required
                    value={editNameEn}
                    onChange={(e) => setEditNameEn(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.villageNameHi}
                  </label>
                  <input
                    type="text"
                    value={editNameHi}
                    onChange={(e) => setEditNameHi(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.villageDistrict} *
                  </label>
                  <input
                    type="text"
                    required
                    value={editDistrictMr}
                    onChange={(e) => setEditDistrictMr(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.villageTaluka}
                  </label>
                  <input
                    type="text"
                    value={editTaluka}
                    onChange={(e) => setEditTaluka(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.villagePincode} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={editPincode}
                  onChange={(e) => setEditPincode(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B] font-mono font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.villageSarpanch}
                  </label>
                  <input
                    type="text"
                    value={editSarpanch}
                    onChange={(e) => setEditSarpanch(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.villageGramSevak}
                  </label>
                  <input
                    type="text"
                    value={editGramSevak}
                    onChange={(e) => setEditGramSevak(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.villageOfficePhone}
                  </label>
                  <input
                    type="text"
                    value={editOfficePhone}
                    onChange={(e) => setEditOfficePhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.villageOfficeAddress}
                  </label>
                  <input
                    type="text"
                    value={editOfficeAddress}
                    onChange={(e) => setEditOfficeAddress(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setEditingVillage(null)}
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
      {deactivatingVillage && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-amber-300">
            <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-extrabold text-slate-900">
                {t.deactivateVillage}
              </h3>
              <p className="text-xs text-slate-600">
                {t.villageDeactivateUsageWarning}
              </p>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 mt-2 space-y-1">
                <div className="text-sm text-[#0F3822]">{deactivatingVillage.village.nameMr} ({deactivatingVillage.village.nameEn})</div>
                <div className="text-amber-800 font-semibold text-[11px]">
                  {t.villageUsageStats
                    .replace('{residents}', String(deactivatingVillage.stats.residentCount))
                    .replace('{complaints}', String(deactivatingVillage.stats.complaintCount))
                    .replace('{wards}', String(deactivatingVillage.stats.wardCount))
                    .replace('{schedules}', String(deactivatingVillage.stats.scheduleCount))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setDeactivatingVillage(null)}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                onClick={() => handleToggleActive(deactivatingVillage.village, false)}
                className="flex-1 py-2 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white cursor-pointer shadow-sm"
              >
                {t.deactivateVillage}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
