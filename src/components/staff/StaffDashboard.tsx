import React, { useState, useMemo } from 'react';
import { Complaint, StaffUser, Language, Village, ComplaintStatus, ComplaintCategory, PriorityLevel } from '../../types';
import { translations } from '../../i18n/translations';
import { Badge } from '../common/Badge';
import { 
  Search, 
  Filter, 
  Clock, 
  CheckCircle2, 
  AlertOctagon, 
  UserCheck, 
  ChevronRight, 
  MapPin, 
  LogOut,
  Building2,
  Calendar,
  Droplets,
  Users,
  ShieldAlert,
  Bell
} from 'lucide-react';

interface StaffDashboardProps {
  staffUser: StaffUser;
  village: Village;
  complaints: Complaint[];
  lang: Language;
  onSelectComplaint: (complaint: Complaint) => void;
  onLogout: () => void;
  onNavigateWaterDesk?: () => void;
  onNavigateAnnouncements?: () => void;
  onNavigateStaffManagement?: () => void;
  onNavigateWardManagement?: () => void;
  onNavigateVillageManagement?: () => void;
}

export const StaffDashboard: React.FC<StaffDashboardProps> = ({
  staffUser,
  village,
  complaints,
  lang,
  onSelectComplaint,
  onLogout,
  onNavigateWaterDesk,
  onNavigateAnnouncements,
  onNavigateStaffManagement,
  onNavigateWardManagement,
  onNavigateVillageManagement
}) => {
  const t = translations[lang];

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [selectedWard, setSelectedWard] = useState<string>('all');
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);

  // Compute 4 KPI counts matching Visual Reference Screen 4
  const kpiStats = useMemo(() => {
    const pending = complaints.filter(c => c.status === 'submitted' || c.status === 'under_review').length;
    const assigned = complaints.filter(c => c.assignedDepartment && c.status !== 'resolved').length;
    const resolved = complaints.filter(c => c.status === 'resolved').length;
    const overdue = complaints.filter(c => {
      if (c.status === 'resolved') return false;
      const created = new Date(c.createdAt).getTime();
      const ageHours = (Date.now() - created) / (1000 * 60 * 60);
      return ageHours > 72 || c.priority === 'urgent';
    }).length;

    return { pending, assigned, resolved, overdue };
  }, [complaints]);

  // Filtered complaint list
  const filteredComplaints = useMemo(() => {
    return complaints.filter(c => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesId = c.id.toLowerCase().includes(q);
        const matchesTitle = c.title.toLowerCase().includes(q);
        const matchesWard = c.ward.toLowerCase().includes(q);
        const matchesReporter = c.reporterName?.toLowerCase().includes(q);
        if (!matchesId && !matchesTitle && !matchesWard && !matchesReporter) return false;
      }

      // Status
      if (selectedStatus !== 'all' && c.status !== selectedStatus) return false;

      // Category
      if (selectedCategory !== 'all' && c.category !== selectedCategory) return false;

      // Priority
      if (selectedPriority !== 'all' && c.priority !== selectedPriority) return false;

      // Ward
      if (selectedWard !== 'all' && c.ward !== selectedWard) return false;

      return true;
    });
  }, [complaints, searchQuery, selectedStatus, selectedCategory, selectedPriority, selectedWard]);

  return (
    <div className="max-w-md mx-auto sm:max-w-xl md:max-w-4xl px-4 pt-3 pb-24 space-y-4">
      {/* Staff Greeting Hero matching Screen 4 of visual reference */}
      <div className="relative overflow-hidden rounded-2xl bg-[#0F3822] text-white p-4 sm:p-5 border border-[#165634] shadow-md">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-400 text-[#0F3822] px-2 py-0.5 rounded-md">
                {staffUser.roleTitleMr}
              </span>
              <span className="text-xs text-emerald-200">
                {village.nameMr}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black mt-1 text-white tracking-tight">
              {t.staffGreeting}
            </h1>
            <p className="text-xs text-emerald-100 mt-0.5">
              {t.staffWelcomeDesc}
            </p>
          </div>

          <button
            onClick={onLogout}
            title="Sign out staff session"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <LogOut className="w-4 h-4 text-emerald-200" />
          </button>
        </div>
      </div>

      {/* 4 KPI Grid matching Visual Reference Screen 4 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        {/* 1. Pending (Amber) */}
        <div 
          onClick={() => setSelectedStatus(selectedStatus === 'submitted' ? 'all' : 'submitted')}
          className={`card-tactile p-3.5 cursor-pointer transition-all border-l-4 border-l-amber-500 hover:shadow-md ${
            selectedStatus === 'submitted' ? 'ring-2 ring-amber-500 bg-amber-50/50' : ''
          }`}
        >
          <div className="flex items-center justify-between text-amber-700">
            <span className="text-xs font-bold">{t.kpiPending}</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
            {kpiStats.pending}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">समीक्षा बाकी</span>
        </div>

        {/* 2. Assigned (Blue) */}
        <div 
          onClick={() => setSelectedStatus(selectedStatus === 'in_progress' ? 'all' : 'in_progress')}
          className={`card-tactile p-3.5 cursor-pointer transition-all border-l-4 border-l-blue-500 hover:shadow-md ${
            selectedStatus === 'in_progress' ? 'ring-2 ring-blue-500 bg-blue-50/50' : ''
          }`}
        >
          <div className="flex items-center justify-between text-blue-700">
            <span className="text-xs font-bold">{t.kpiAssigned}</span>
            <UserCheck className="w-4 h-4" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
            {kpiStats.assigned}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">पथकाकडे सोपविले</span>
        </div>

        {/* 3. Resolved (Green) */}
        <div 
          onClick={() => setSelectedStatus(selectedStatus === 'resolved' ? 'all' : 'resolved')}
          className={`card-tactile p-3.5 cursor-pointer transition-all border-l-4 border-l-green-600 hover:shadow-md ${
            selectedStatus === 'resolved' ? 'ring-2 ring-green-600 bg-green-50/50' : ''
          }`}
        >
          <div className="flex items-center justify-between text-green-700">
            <span className="text-xs font-bold">{t.kpiResolved}</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
            {kpiStats.resolved}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">निकाली काढलेल्या</span>
        </div>

        {/* 4. Overdue (Red) */}
        <div 
          onClick={() => setSelectedPriority(selectedPriority === 'urgent' ? 'all' : 'urgent')}
          className={`card-tactile p-3.5 cursor-pointer transition-all border-l-4 border-l-red-500 hover:shadow-md ${
            selectedPriority === 'urgent' ? 'ring-2 ring-red-500 bg-red-50/50' : ''
          }`}
        >
          <div className="flex items-center justify-between text-red-700">
            <span className="text-xs font-bold">{t.kpiOverdue}</span>
            <AlertOctagon className="w-4 h-4" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
            {kpiStats.overdue}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">तातडीचे / मुदत पार</span>
        </div>
      </div>

      {/* Admin Controls Section (Restricted strictly to Panchayat Admin role) */}
      {staffUser.role === 'panchayat_admin' && (
        <div className="card-tactile p-3.5 bg-gradient-to-r from-[#FAF8F5] to-emerald-50/50 border border-amber-300/80 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-black text-[#0F3822]">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
              <span>{t.adminSection}</span>
              <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded border border-amber-200">
                Panchayat Admin
              </span>
            </div>
            <span className="text-[10px] text-slate-500">
              {lang === 'mr' ? 'अधिकृत ग्रामपंचायत प्रशासन' : 'Village Administration'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {onNavigateStaffManagement && (
              <button
                onClick={onNavigateStaffManagement}
                className="p-3 rounded-xl bg-white border border-slate-200 hover:border-[#1E834B] hover:shadow-sm text-left flex items-center justify-between group cursor-pointer transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-emerald-100 text-[#0F3822] flex items-center justify-center font-bold group-hover:scale-105 transition-transform shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-black text-slate-900 group-hover:text-[#1E834B] truncate">
                      {t.staffManagementNav}
                    </h4>
                    <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                      {lang === 'mr' ? 'कर्मचारी खाती व भूमिका' : 'Accounts & roles'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 group-hover:text-[#1E834B] transition-all shrink-0 ml-1" />
              </button>
            )}

            {onNavigateWardManagement && (
              <button
                onClick={onNavigateWardManagement}
                className="p-3 rounded-xl bg-white border border-slate-200 hover:border-[#1E834B] hover:shadow-sm text-left flex items-center justify-between group cursor-pointer transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-900 flex items-center justify-center font-bold group-hover:scale-105 transition-transform shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-black text-slate-900 group-hover:text-[#1E834B] truncate">
                      {t.wardManagementNav}
                    </h4>
                    <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                      {lang === 'mr' ? 'प्रभाग यादी व स्थिती' : 'Wards & areas'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 group-hover:text-[#1E834B] transition-all shrink-0 ml-1" />
              </button>
            )}

            {onNavigateVillageManagement && (
              <button
                onClick={onNavigateVillageManagement}
                className="p-3 rounded-xl bg-white border border-slate-200 hover:border-[#1E834B] hover:shadow-sm text-left flex items-center justify-between group cursor-pointer transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-teal-100 text-teal-900 flex items-center justify-center font-bold group-hover:scale-105 transition-transform shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-black text-slate-900 group-hover:text-[#1E834B] truncate">
                      {t.manageVillagesNav || 'गाव व्यवस्थापन'}
                    </h4>
                    <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                      {lang === 'mr' ? 'ग्रामपंचायत माहिती व तपशील' : 'Villages & details'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 group-hover:text-[#1E834B] transition-all shrink-0 ml-1" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Water Supply Desk & Announcements Shortcuts */}
      {(onNavigateWaterDesk || onNavigateAnnouncements) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {onNavigateWaterDesk && (
            <button
              type="button"
              onClick={onNavigateWaterDesk}
              className="rounded-2xl shadow-sm border border-blue-950/20 p-3.5 bg-gradient-to-r from-blue-900 to-[#0F3822] text-white flex items-center justify-between cursor-pointer hover:shadow-md transition-all group text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300 font-bold group-hover:scale-105 transition-transform shrink-0">
                  <Droplets className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="text-xs sm:text-sm font-black text-white truncate">
                      {lang === 'mr' ? 'जल व्यवस्थापन कक्ष' : lang === 'hi' ? 'जल प्रबंधन कक्ष' : 'Water Supply Desk'}
                    </h3>
                  </div>
                  <p className="text-[11px] text-blue-200 mt-0.5 truncate">
                    {lang === 'mr' ? 'पाणी वेळापत्रक व विलंब नोंद' : lang === 'hi' ? 'जलापूर्ति समय व सूचना' : 'Schedules & delay notices'}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-blue-300 group-hover:translate-x-1 transition-transform shrink-0" />
            </button>
          )}

          {onNavigateAnnouncements && (
            <button
              type="button"
              onClick={onNavigateAnnouncements}
              className="rounded-2xl shadow-sm border border-emerald-950/20 p-3.5 bg-gradient-to-r from-[#165634] to-[#0F3822] text-white flex items-center justify-between cursor-pointer hover:shadow-md transition-all group text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center text-amber-300 font-bold group-hover:scale-105 transition-transform shrink-0">
                  <Bell className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-black text-white truncate">
                    {t.manageAnnouncementsTitle || (lang === 'mr' ? 'जाहीर सूचना व संपर्क' : 'Notices & Contacts')}
                  </h3>
                  <p className="text-[11px] text-emerald-200 mt-0.5 truncate">
                    {lang === 'mr' ? 'ग्रामपंचायत घोषणा प्रसिद्ध करा' : lang === 'hi' ? 'ग्राम पंचायत सूचना प्रकाशित करें' : 'Publish Panchayat notices'}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-emerald-300 group-hover:translate-x-1 transition-transform shrink-0" />
            </button>
          )}
        </div>
      )}

      {/* Search & Filter Bar matching Screen 4 of visual reference */}
      <div className="card-tactile p-3 space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#FDFCFB] rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1E834B] text-slate-800"
            />
          </div>

          <button
            onClick={() => setShowFilterDrawer(!showFilterDrawer)}
            className={`p-2.5 rounded-xl border transition-colors flex items-center gap-1 ${
              showFilterDrawer || selectedStatus !== 'all' || selectedCategory !== 'all' || selectedPriority !== 'all'
                ? 'bg-[#0F3822] text-white border-[#0F3822]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Filter className="w-4 h-4" />
          </button>
        </div>

        {/* Expandable Filter drawer */}
        {showFilterDrawer && (
          <div className="pt-2 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-2 animate-fade-in text-xs">
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                स्थिती (Status)
              </label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full p-1.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800"
              >
                <option value="all">सर्व स्थिती (All)</option>
                <option value="submitted">नोंदवलेली (Submitted)</option>
                <option value="under_review">पुनरावलोकन (Under Review)</option>
                <option value="in_progress">कार्यवाहीत (In Progress)</option>
                <option value="resolved">निकाली (Resolved)</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                समस्या प्रकार (Category)
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full p-1.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800"
              >
                <option value="all">सर्व प्रकार (All)</option>
                <option value="road">रस्ता (Road)</option>
                <option value="water">पाणीपुरवठा (Water)</option>
                <option value="electricity">वीज (Electricity)</option>
                <option value="waste">कचरा (Waste)</option>
                <option value="cleanliness">स्वच्छता (Cleanliness)</option>
                <option value="other">इतर (Other)</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                प्राधान्य (Priority)
              </label>
              <select
                value={selectedPriority}
                onChange={(e) => setSelectedPriority(e.target.value)}
                className="w-full p-1.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800"
              >
                <option value="all">सर्व प्राधान्य (All)</option>
                <option value="normal">सामान्य (Normal)</option>
                <option value="high">महत्वाचे (High)</option>
                <option value="urgent">तातडीचे (Urgent)</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                वॉर्ड (Ward)
              </label>
              <select
                value={selectedWard}
                onChange={(e) => setSelectedWard(e.target.value)}
                className="w-full p-1.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800"
              >
                <option value="all">सर्व वॉर्ड (All)</option>
                {village.wards.map(w => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Complaint Queue List matching Screen 4 of visual reference */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black text-[#0F3822] uppercase tracking-wider">
            {t.queueTitle} ({filteredComplaints.length})
          </h2>
          {(selectedStatus !== 'all' || selectedCategory !== 'all' || selectedPriority !== 'all' || selectedWard !== 'all') && (
            <button
              onClick={() => {
                setSelectedStatus('all');
                setSelectedCategory('all');
                setSelectedPriority('all');
                setSelectedWard('all');
                setSearchQuery('');
              }}
              className="text-[11px] font-bold text-red-600 hover:underline"
            >
              फिल्टर साफ करा (Clear Filters)
            </button>
          )}
        </div>

        {filteredComplaints.length === 0 ? (
          <div className="card-tactile p-8 text-center text-slate-500 text-xs">
            <p>{t.emptyQueue}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredComplaints.map((complaint) => (
              <div
                key={complaint.id}
                onClick={() => onSelectComplaint(complaint)}
                className="card-tactile p-3 flex items-center gap-3 cursor-pointer hover:border-emerald-500 hover:shadow-md transition-all group"
              >
                {/* Photo Thumbnail */}
                <div className="w-14 h-14 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                  {complaint.photoUrl ? (
                    <img
                      src={complaint.photoUrl}
                      alt={complaint.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#F1EFEA] text-[#0F3822] text-xs font-bold">
                      {complaint.category.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>

                {/* Complaint Info matching reference Screen 4 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-bold text-[#0F3822] font-mono">
                      {complaint.id}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Badge type="priority" value={complaint.priority} lang={lang} size="sm" />
                      <Badge type="status" value={complaint.status} lang={lang} size="sm" />
                    </div>
                  </div>

                  <h3 className="text-xs font-bold text-slate-800 truncate mt-0.5 group-hover:text-[#0F3822] transition-colors">
                    {complaint.title}
                  </h3>

                  <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-1">
                    <span className="flex items-center gap-0.5 truncate">
                      <MapPin className="w-3 h-3 text-[#1E834B]" />
                      {complaint.ward.slice(0, 15)}
                    </span>
                    <span>•</span>
                    <span className="text-slate-700 font-semibold truncate">
                      {complaint.assignedDepartment ? complaint.assignedDepartment.split('(')[0] : 'असोपविलेले'}
                    </span>
                  </div>
                </div>

                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#0F3822] group-hover:translate-x-0.5 transition-all" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
