import React, { useState, useEffect } from 'react';
import { StaffUser, StaffAuditLog, Language, Village } from '../../types';
import { storage } from '../../services/storage';
import { supabaseService } from '../../services/supabaseService';
import { isStrictLiveMode } from '../../services/supabaseClient';
import { translations } from '../../i18n/translations';
import { 
  Users, 
  UserPlus, 
  Shield, 
  KeyRound, 
  Edit3, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Copy, 
  Check, 
  History, 
  ArrowLeft, 
  Building2, 
  Droplets, 
  Lock,
  Search,
  Filter
} from 'lucide-react';

interface StaffManagementProps {
  currentStaff: StaffUser;
  village: Village;
  lang: Language;
  onBack: () => void;
}

export const StaffManagement: React.FC<StaffManagementProps> = ({
  currentStaff,
  village,
  lang,
  onBack
}) => {
  const t = translations[lang];

  // Data state
  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<StaffAuditLog[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [showAuditDrawer, setShowAuditDrawer] = useState(false);

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffUser | null>(null);
  const [deactivatingStaff, setDeactivatingStaff] = useState<StaffUser | null>(null);
  const [oneTimePasscodeModal, setOneTimePasscodeModal] = useState<{
    staffName: string;
    staffId: string;
    passcode: string;
    isReset?: boolean;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Add Form State
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<'panchayat_admin' | 'panchayat_staff' | 'water_manager'>('panchayat_staff');
  const [newDepartment, setNewDepartment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Edit Form State
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<'panchayat_admin' | 'panchayat_staff' | 'water_manager'>('panchayat_staff');
  const [editDepartment, setEditDepartment] = useState('');
  const [showRoleChangeWarning, setShowRoleChangeWarning] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // Load staff list & audit logs
  const reloadData = async () => {
    if (isStrictLiveMode) {
      const [dirRes, logs] = await Promise.all([
        supabaseService.fetchStaffDirectory(village.id),
        supabaseService.fetchStaffAuditLogs(village.id)
      ]);
      if (dirRes.error) {
        setActionError(dirRes.error);
      } else {
        setStaffList(dirRes.staff);
      }
      setAuditLogs(logs);
      return;
    }
    setStaffList(storage.getStaffAccounts(village.id));
    setAuditLogs(storage.getStaffAuditLogs(village.id));
  };

  useEffect(() => {
    void reloadData();
  }, [village.id]);

  // Filtered staff list
  const filteredStaff = staffList.filter(s => {
    if (roleFilter !== 'all' && s.role !== roleFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = s.name.toLowerCase().includes(q);
      const matchId = (s.staffId || s.id).toLowerCase().includes(q);
      const matchDept = s.department.toLowerCase().includes(q);
      if (!matchName && !matchId && !matchDept) return false;
    }
    return true;
  });

  // Handle Add Staff
  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setActionError(null);

    if (!newName.trim() || newName.trim().length < 2) {
      setFormError(lang === 'mr' ? 'कृपया कर्मचाऱ्याचे वैध नाव प्रविष्ट करा.' : 'Please enter a valid staff name.');
      return;
    }

    if (!newDepartment.trim()) {
      setFormError(lang === 'mr' ? 'कृपया विभाग प्रविष्ट करा.' : 'Please enter a department.');
      return;
    }

    if (isStrictLiveMode) {
      setIsBusy(true);
      const res = await supabaseService.provisionStaffOnline({
        villageId: village.id,
        name: newName.trim(),
        role: newRole,
        department: newDepartment.trim()
      });
      setIsBusy(false);
      if (res.error) {
        setFormError(res.error);
        return;
      }
      if (res.staff && res.temporaryPasscode) {
        setShowAddModal(false);
        setNewName('');
        setNewDepartment('');
        await reloadData();
        setOneTimePasscodeModal({
          staffName: res.staff.name,
          staffId: res.staff.staffId || res.staff.id,
          passcode: res.temporaryPasscode,
          isReset: false
        });
      }
      return;
    }

    const res = storage.addStaffAccount(currentStaff, {
      name: newName.trim(),
      role: newRole,
      department: newDepartment.trim(),
      villageId: village.id
    });

    if (res.error) {
      setFormError(res.error);
      return;
    }

    if (res.staff && res.temporaryPasscode) {
      setShowAddModal(false);
      setNewName('');
      setNewDepartment('');
      void reloadData();
      // Show temporary passcode once
      setOneTimePasscodeModal({
        staffName: res.staff.name,
        staffId: res.staff.staffId || res.staff.id,
        passcode: res.temporaryPasscode,
        isReset: false
      });
    }
  };

  // Open Edit Modal
  const openEditModal = (staff: StaffUser) => {
    setEditingStaff(staff);
    setEditName(staff.name);
    const mappedRole = (staff.role === 'panchayat_admin' || staff.role === 'admin')
      ? 'panchayat_admin'
      : staff.role === 'water_manager'
        ? 'water_manager'
        : 'panchayat_staff';
    setEditRole(mappedRole);
    setEditDepartment(staff.department);
    setShowRoleChangeWarning(false);
    setFormError(null);
  };

  // Handle Update Staff
  const handleUpdateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setFormError(null);
    setActionError(null);

    if (!editName.trim()) {
      setFormError(lang === 'mr' ? 'कृपया नाव प्रविष्ट करा.' : 'Please enter a name.');
      return;
    }

    // If role changed and warning not confirmed yet
    if (editRole !== editingStaff.role && !showRoleChangeWarning) {
      setShowRoleChangeWarning(true);
      return;
    }

    if (isStrictLiveMode) {
      setIsBusy(true);
      const res = await supabaseService.updateStaffOnline({
        villageId: village.id,
        targetId: editingStaff.staffId || editingStaff.id,
        name: editName.trim(),
        role: editRole,
        department: editDepartment.trim()
      });
      setIsBusy(false);
      if (res.error) {
        setFormError(res.error);
        return;
      }
      setEditingStaff(null);
      await reloadData();
      return;
    }

    const res = storage.updateStaffAccount(currentStaff, editingStaff.id, {
      name: editName.trim(),
      role: editRole,
      department: editDepartment.trim()
    });

    if (res.error) {
      setFormError(res.error);
      return;
    }

    setEditingStaff(null);
    void reloadData();
  };

  // Handle Deactivate / Activate
  const handleToggleActive = async (staff: StaffUser) => {
    setActionError(null);
    const isActivating = staff.isActive === false;
    if (isStrictLiveMode) {
      setIsBusy(true);
      const role = (staff.role === 'panchayat_admin' || staff.role === 'admin')
        ? 'panchayat_admin'
        : staff.role === 'water_manager'
          ? 'water_manager'
          : 'panchayat_staff';
      const res = await supabaseService.updateStaffOnline({
        villageId: village.id,
        targetId: staff.staffId || staff.id,
        name: staff.name,
        role,
        department: staff.department,
        isActive: isActivating
      });
      setIsBusy(false);
      if (res.error) {
        setActionError(res.error);
        return;
      }
      setDeactivatingStaff(null);
      await reloadData();
      return;
    }

    const res = storage.setStaffStatus(currentStaff, staff.id, isActivating);
    if (res.error) {
      setActionError(res.error);
      return;
    }
    setDeactivatingStaff(null);
    void reloadData();
  };

  // Handle Reset Passcode
  const handleResetPasscode = async (staff: StaffUser) => {
    setActionError(null);
    const confirmPrompt = lang === 'mr'
      ? `कर्मचारी ${staff.name} चा सुरक्षा पासकोड रीसेट करायचा आहे का? नवीन तात्पुरता पासकोड तयार केला जाईल.`
      : `Reset security passcode for ${staff.name}? A new one-time temporary passcode will be generated.`;

    if (!window.confirm(confirmPrompt)) return;

    if (isStrictLiveMode) {
      setIsBusy(true);
      const res = await supabaseService.resetStaffPasscodeOnline(village.id, staff.staffId || staff.id);
      setIsBusy(false);
      if (res.error) {
        setActionError(res.error);
        return;
      }
      if (res.temporaryPasscode) {
        await reloadData();
        setOneTimePasscodeModal({
          staffName: staff.name,
          staffId: staff.staffId || staff.id,
          passcode: res.temporaryPasscode,
          isReset: true
        });
      }
      return;
    }

    const res = storage.resetStaffPasscode(currentStaff, staff.id);
    if (res.error) {
      setActionError(res.error);
      return;
    }

    if (res.temporaryPasscode) {
      void reloadData();
      setOneTimePasscodeModal({
        staffName: staff.name,
        staffId: staff.staffId || staff.id,
        passcode: res.temporaryPasscode,
        isReset: true
      });
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'panchayat_admin':
        return {
          bg: 'bg-amber-100 text-amber-900 border-amber-300',
          label: lang === 'mr' ? 'पंचायत ॲडमिन' : lang === 'hi' ? 'पंचायत एडमिन' : 'Panchayat Admin',
          icon: Shield
        };
      case 'water_manager':
        return {
          bg: 'bg-blue-100 text-blue-900 border-blue-300',
          label: lang === 'mr' ? 'पाणी व्यवस्थापक' : lang === 'hi' ? 'जल प्रबंधक' : 'Water Manager',
          icon: Droplets
        };
      default:
        return {
          bg: 'bg-emerald-100 text-emerald-900 border-emerald-300',
          label: lang === 'mr' ? 'पंचायत कर्मचारी' : lang === 'hi' ? 'पंचायत कर्मचारी' : 'Panchayat Staff',
          icon: Building2
        };
    }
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
                {t.manageStaffTitle}
              </h1>
              <p className="text-xs text-emerald-100">
                {t.manageStaffSubtitle}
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
            <span className="hidden sm:inline">{t.staffAuditLogs}</span>
          </button>
        </div>
      </div>

      {/* Inline Action Error Banner */}
      {actionError && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button type="button" onClick={() => setActionError(null)} className="text-red-500 font-bold cursor-pointer">✕</button>
        </div>
      )}

      {/* Action and Filter Bar */}
      <div className="card-tactile p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'mr' ? 'नाव, कर्मचारी आयडी किंवा विभाग शोधा...' : 'Search by name, staff ID, or department...'}
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#FDFCFB] rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1E834B] text-slate-800"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Role filter"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-2.5 py-2 text-xs font-bold text-slate-700 bg-[#FDFCFB] border border-slate-200 rounded-xl focus:outline-none cursor-pointer"
            >
              <option value="all">{lang === 'mr' ? 'सर्व भूमिका' : 'All Roles'}</option>
              <option value="panchayat_admin">{lang === 'mr' ? 'पंचायत ॲडमिन' : 'Admin'}</option>
              <option value="panchayat_staff">{lang === 'mr' ? 'कर्मचारी' : 'Staff'}</option>
              <option value="water_manager">{lang === 'mr' ? 'पाणी व्यवस्थापक' : 'Water Manager'}</option>
            </select>

            <button
              onClick={() => {
                setShowAddModal(true);
                setFormError(null);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#0F3822] hover:bg-[#165634] text-amber-300 font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t.addNewStaffBtn}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Staff Accounts List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#1E834B]" />
            <span>{t.staffList} ({filteredStaff.length})</span>
          </h2>
          <span className="text-[11px] text-slate-500">
            {lang === 'mr' ? 'केवळ अधिकृत पंचायत ॲडमिनद्वारे बदल शक्य' : 'Authorized Admin controlled only'}
          </span>
        </div>

        {filteredStaff.length === 0 ? (
          <div className="card-tactile p-8 text-center text-slate-500">
            <Users className="w-10 h-10 mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-bold">{lang === 'mr' ? 'कोणताही कर्मचारी आढळला नाही.' : 'No staff members found.'}</p>
          </div>
        ) : (
          filteredStaff.map((staff) => {
            const roleBadge = getRoleBadge(staff.role);
            const RoleIcon = roleBadge.icon;
            const isSelf = staff.id === currentStaff.id || (staff.staffId && staff.staffId === currentStaff.staffId);
            const isActive = staff.isActive !== false;

            return (
              <div 
                key={staff.id}
                className={`card-tactile p-4 transition-all border-l-4 ${
                  isActive ? 'border-l-emerald-600' : 'border-l-slate-400 opacity-75 bg-slate-50'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-900 text-sm sm:text-base">
                        {staff.name}
                      </span>
                      {isSelf && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          {lang === 'mr' ? 'तुम्ही (स्वयं)' : 'You (Current)'}
                        </span>
                      )}
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border flex items-center gap-1 ${roleBadge.bg}`}>
                        <RoleIcon className="w-3 h-3" />
                        {roleBadge.label}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {isActive ? t.activeStatus : t.inactiveStatus}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span className="flex items-center gap-1 font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                        <KeyRound className="w-3 h-3 text-slate-500" />
                        {staff.staffId || staff.id}
                      </span>
                      <span className="text-slate-500 font-medium">
                        {staff.department}
                      </span>
                      {staff.mustChangePasscode && (
                        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                          {lang === 'mr' ? 'पासकोड बदलणे बाकी' : 'Password change pending'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-1.5 self-end sm:self-center border-t sm:border-t-0 pt-2 sm:pt-0 w-full sm:w-auto justify-end">
                    <button
                      onClick={() => openEditModal(staff)}
                      className="p-2 rounded-lg hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer text-xs flex items-center gap-1"
                      title={t.editStaff}
                    >
                      <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                      <span className="hidden sm:inline">{lang === 'mr' ? 'बदला' : 'Edit'}</span>
                    </button>

                    <button
                      onClick={() => handleResetPasscode(staff)}
                      className="p-2 rounded-lg hover:bg-amber-50 text-amber-800 border border-amber-200 transition-colors cursor-pointer text-xs flex items-center gap-1"
                      title={t.resetPasscode}
                    >
                      <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                      <span className="hidden sm:inline">{t.resetPasscode}</span>
                    </button>

                    {isActive ? (
                      <button
                        onClick={() => {
                          if (isSelf) {
                            setActionError(t.cannotDeactivateSelf);
                            return;
                          }
                          setDeactivatingStaff(staff);
                        }}
                        disabled={Boolean(isSelf)}
                        className={`p-2 rounded-lg border text-xs flex items-center gap-1 transition-colors ${
                          isSelf 
                            ? 'opacity-40 cursor-not-allowed bg-slate-50 text-slate-400 border-slate-200' 
                            : 'hover:bg-red-50 text-red-700 border-red-200 cursor-pointer'
                        }`}
                        title={isSelf ? t.cannotDeactivateSelf : t.deactivateStaff}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{lang === 'mr' ? 'निष्क्रिय' : 'Deactivate'}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleToggleActive(staff)}
                        className="p-2 rounded-lg hover:bg-emerald-50 text-emerald-700 border border-emerald-300 transition-colors cursor-pointer text-xs flex items-center gap-1"
                        title={t.activateStaff}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{lang === 'mr' ? 'सक्रिय' : 'Activate'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Audit Drawer (Append-Only Log History) */}
      {showAuditDrawer && (
        <div className="card-tactile p-4 space-y-3 bg-[#FAF8F5] border border-amber-200">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0F3822] flex items-center gap-1.5">
              <History className="w-4 h-4 text-amber-600" />
              <span>{t.staffAuditLogs}</span>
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
                      {log.targetName} ({log.targetStaffId})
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

      {/* ADD STAFF MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-emerald-900/10 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-extrabold text-[#0F3822] flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#1E834B]" />
                {t.addNewStaffBtn}
              </h2>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddStaff} className="space-y-3.5">
              {formError && (
                <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs flex items-start gap-2 border border-red-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.staffName} *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={lang === 'mr' ? 'उदा. राहुल वि. देशमुख' : 'e.g. Rahul V. Deshmukh'}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.staffRoleLabel} *
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B] bg-white font-medium"
                >
                  <option value="panchayat_staff">{lang === 'mr' ? 'पंचायत कर्मचारी (Grievance Staff)' : 'Panchayat Staff'}</option>
                  <option value="water_manager">{lang === 'mr' ? 'पाणीपुरवठा व्यवस्थापक (Water Manager)' : 'Water Manager'}</option>
                  <option value="panchayat_admin">{lang === 'mr' ? 'पंचायत ॲडमिन (Panchayat Admin)' : 'Panchayat Admin'}</option>
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  {newRole === 'panchayat_admin' && (lang === 'mr' ? 'पूर्ण तक्रार व कर्मचारी प्रशासन अधिकार मिळतील.' : 'Grants full administrative privileges.')}
                  {newRole === 'water_manager' && (lang === 'mr' ? 'केवळ पाणी वेळापत्रक आणि जल अपडेट्सचे अधिकार मिळतील.' : 'Restricted to water schedules and supply notices.')}
                  {newRole === 'panchayat_staff' && (lang === 'mr' ? 'नेमून दिलेल्या तक्रारी निवारणाचे अधिकार मिळतील.' : 'Handles assigned grievance redressal.')}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.staffDept} *
                </label>
                <input
                  type="text"
                  required
                  value={newDepartment}
                  onChange={(e) => setNewDepartment(e.target.value)}
                  placeholder={lang === 'mr' ? 'उदा. स्वच्छता व आरोग्य विभाग' : 'e.g. Sanitation & Health'}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                />
              </div>

              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-900 space-y-1">
                <div className="font-bold flex items-center gap-1 text-amber-800">
                  <Shield className="w-3.5 h-3.5" />
                  <span>सुरक्षा नियम (Security Policy)</span>
                </div>
                <p>
                  {lang === 'mr'
                    ? 'खाते तयार होताच एक अद्वितीय कर्मचारी आयडी आणि तात्पुरता सुरक्षा पासकोड तयार होईल. तो सुरक्षितपणे कर्मचाऱ्यास द्या.'
                    : 'A unique Staff ID and one-time temporary passcode will be generated securely.'}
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
                  disabled={isBusy}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#0F3822] hover:bg-[#165634] text-amber-300 cursor-pointer shadow-sm disabled:opacity-60"
                >
                  {isBusy ? '...' : t.addNewStaffBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT STAFF MODAL */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-emerald-900/10">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-extrabold text-[#0F3822] flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-[#1E834B]" />
                {t.editStaff} ({editingStaff.staffId || editingStaff.id})
              </h2>
              <button
                onClick={() => setEditingStaff(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateStaff} className="space-y-3.5">
              {formError && (
                <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs flex items-start gap-2 border border-red-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.staffName} *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.staffRoleLabel} *
                </label>
                <select
                  value={editRole}
                  onChange={(e) => {
                    setEditRole(e.target.value as any);
                    if (e.target.value !== editingStaff.role) {
                      setShowRoleChangeWarning(true);
                    } else {
                      setShowRoleChangeWarning(false);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B] bg-white font-medium"
                >
                  <option value="panchayat_staff">{lang === 'mr' ? 'पंचायत कर्मचारी (Grievance Staff)' : 'Panchayat Staff'}</option>
                  <option value="water_manager">{lang === 'mr' ? 'पाणीपुरवठा व्यवस्थापक (Water Manager)' : 'Water Manager'}</option>
                  <option value="panchayat_admin">{lang === 'mr' ? 'पंचायत ॲडमिन (Panchayat Admin)' : 'Panchayat Admin'}</option>
                </select>
              </div>

              {showRoleChangeWarning && (
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-300 text-xs text-amber-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-amber-800">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{lang === 'mr' ? 'भूमिका बदल पडताळणी' : 'Role Change Confirmation'}</span>
                  </div>
                  <p>{t.roleChangeConfirm}</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.staffDept} *
                </label>
                <input
                  type="text"
                  required
                  value={editDepartment}
                  onChange={(e) => setEditDepartment(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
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

      {/* DEACTIVATE CONFIRMATION MODAL */}
      {deactivatingStaff && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl border border-red-200">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-extrabold text-slate-900">
                {t.deactivateStaff}
              </h3>
              <p className="text-xs text-slate-600">
                {t.confirmDeactivateStaff}
              </p>
              <div className="p-2 bg-slate-50 rounded-xl text-xs font-bold text-slate-800 mt-2">
                {deactivatingStaff.name} ({deactivatingStaff.staffId || deactivatingStaff.id})
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setDeactivatingStaff(null)}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                onClick={() => handleToggleActive(deactivatingStaff)}
                className="flex-1 py-2 rounded-xl text-xs font-bold bg-red-700 hover:bg-red-800 text-white cursor-pointer shadow-sm"
              >
                {t.deactivateStaff}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ONE-TIME TEMPORARY PASSCODE DISPLAY MODAL */}
      {oneTimePasscodeModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border-2 border-amber-400 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
              <KeyRound className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-400 text-slate-900 px-2 py-0.5 rounded-md">
                {lang === 'mr' ? 'सुरक्षा पासकोड' : 'Security Passcode'}
              </span>
              <h3 className="text-lg font-black text-[#0F3822]">
                {t.temporaryPasscodeTitle}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {t.temporaryPasscodeDesc}
              </p>
            </div>

            <div className="p-4 bg-amber-50 rounded-2xl border border-amber-300 text-center space-y-2">
              <div className="text-xs text-slate-600 font-medium">
                {oneTimePasscodeModal.staffName} ({oneTimePasscodeModal.staffId})
              </div>
              <div className="font-mono text-xl sm:text-2xl break-all font-black text-slate-900 tracking-wider bg-white py-2 px-4 rounded-xl border border-amber-200 inline-block shadow-inner">
                {oneTimePasscodeModal.passcode}
              </div>
              <div className="text-[11px] text-amber-800 font-semibold">
                {lang === 'mr' ? 'हा पासकोड पुन्हा दाखवला जाणार नाही.' : 'This passcode will not be shown again.'}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                onClick={() => copyToClipboard(oneTimePasscodeModal.passcode)}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-500 text-slate-900 flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
              >
                {copiedCode ? <Check className="w-4 h-4 text-emerald-800" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCode ? t.passcodeCopied : t.copyPasscodeBtn}</span>
              </button>
              <button
                onClick={() => setOneTimePasscodeModal(null)}
                className="py-2.5 px-5 rounded-xl text-xs font-bold bg-[#0F3822] hover:bg-[#165634] text-white transition-all cursor-pointer"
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
