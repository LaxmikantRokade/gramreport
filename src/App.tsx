import React, { useState, useEffect } from 'react';
import { 
  Language, 
  Village, 
  Complaint, 
  StaffUser, 
  ResidentAccount,
  Announcement, 
  EmergencyContact,
  VillageUpdate,
  WaterSchedule
} from './types';
import { storage } from './services/storage';
import { supabaseService } from './services/supabaseService';
import { getBackendStatus, isStrictLiveMode, isSupabaseConfigured } from './services/supabaseClient';
import { Header } from './components/common/Header';
import { BottomNav } from './components/common/BottomNav';
import { ResidentHome } from './components/resident/ResidentHome';
import { NewComplaintForm } from './components/resident/NewComplaintForm';
import { ComplaintConfirmation } from './components/resident/ComplaintConfirmation';
import { TrackComplaint } from './components/resident/TrackComplaint';
import { AnnouncementsView } from './components/resident/AnnouncementsView';
import { VillageUpdatesPage } from './components/resident/VillageUpdatesPage';
import { ResidentProfile } from './components/resident/ResidentProfile';
import { LoginPortal } from './components/auth/LoginPortal';
import { StaffDashboard } from './components/staff/StaffDashboard';
import { StaffComplaintDetail } from './components/staff/StaffComplaintDetail';
import { StaffAnnouncements } from './components/staff/StaffAnnouncements';
import { StaffPasscodeCard } from './components/staff/StaffPasscodeCard';
import { WaterManagerDashboard } from './components/water/WaterManagerDashboard';
import { CreateEditWaterSchedule } from './components/water/CreateEditWaterSchedule';
import { StaffManagement } from './components/admin/StaffManagement';
import { WardManagement } from './components/admin/WardManagement';
import { VillageManagement } from './components/admin/VillageManagement';
import { VillageSelectorModal } from './components/shared/VillageSelectorModal';
import { RoleSwitcherModal } from './components/shared/RoleSwitcherModal';
import { OfflineNoticeBar } from './components/shared/OfflineNoticeBar';

export const App: React.FC = () => {
  // Global App State
  const [lang, setLang] = useState<Language>(() => {
    return (localStorage.getItem('gramreport_language') as Language) || 'mr';
  });
  const [village, setVillage] = useState<Village>(() => storage.getSelectedVillage());
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [staffUser, setStaffUser] = useState<StaffUser | null>(() => storage.getCurrentStaffSession());
  const [currentResident, setCurrentResident] = useState<ResidentAccount | null>(() => storage.getCurrentResident());
  const [currentRole, setCurrentRole] = useState<'resident' | 'staff'>(() =>
    storage.getCurrentStaffSession() && !storage.getCurrentResident() ? 'staff' : 'resident'
  );

  // Navigation State
  // Tabs: 'home' | 'new' | 'track' | 'announcements' | 'confirmation' | 'login' | 'profile' | 'staff_dashboard' | 'staff_detail' | 'staff_announcements' | 'village_updates' | 'water_dashboard' | 'water_form'
  const [currentTab, setCurrentTab] = useState<string>(() => {
    const savedStaff = storage.getCurrentStaffSession();
    if (savedStaff && !storage.getCurrentResident()) {
      return savedStaff.role === 'water_manager' ? 'water_dashboard' : 'staff_dashboard';
    }
    return 'home';
  });
  const [loginInitialPath, setLoginInitialPath] = useState<'resident' | 'staff'>('resident');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | undefined>(undefined);
  const [selectedComplaintForDetail, setSelectedComplaintForDetail] = useState<Complaint | null>(null);
  const [lastSubmittedComplaint, setLastSubmittedComplaint] = useState<{ complaint: Complaint; isOffline: boolean } | null>(null);
  const [editingSchedule, setEditingSchedule] = useState<WaterSchedule | null>(null);

  // Modals
  const [isVillageModalOpen, setIsVillageModalOpen] = useState(false);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);

  // Data cache
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([]);
  const [villageUpdates, setVillageUpdates] = useState<VillageUpdate[]>([]);
  const [waterSchedules, setWaterSchedules] = useState<WaterSchedule[]>([]);
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(0);
  const [liveRefreshNonce, setLiveRefreshNonce] = useState<number>(0);
  const [backendUnavailable, setBackendUnavailable] = useState<boolean>(
    isStrictLiveMode && !isSupabaseConfigured
  );
  const [syncNotice, setSyncNotice] = useState<{
    tone: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);

  // Sync data from storage (strictly skips demo seed fixtures in Supabase mode)
  const refreshData = () => {
    setOfflineQueueCount(storage.getOfflineQueue().length);
    if (isStrictLiveMode) {
      // Trigger an authoritative Supabase re-fetch without overwriting fresh in-memory
      // complaints with an older localStorage snapshot while the request is in flight.
      setLiveRefreshNonce((n) => n + 1);
      return;
    }

    if (currentRole === 'staff') {
      setComplaints(storage.getAllComplaints());
    } else {
      setComplaints(storage.getResidentComplaints(currentResident?.authUid));
    }
    setAnnouncements(storage.getAnnouncements(village.id));
    setEmergencyContacts(storage.getEmergencyContacts(village.id));
    setVillageUpdates(storage.getVillageUpdates(village.id));
    setWaterSchedules(storage.getWaterSchedules(village.id));
  };

  useEffect(() => {
    refreshData();
  }, [village, currentRole, currentResident]);

  // Hydrate from the live backend when explicitly enabled (`VITE_DATA_SOURCE=supabase`).
  // Never silently mixes demo fixtures into live state when credentials are missing or reads fail.
  useEffect(() => {
    if (!isStrictLiveMode) return;
    if (!isSupabaseConfigured) {
      setBackendUnavailable(true);
      setComplaints([]);
      setAnnouncements([]);
      setEmergencyContacts([]);
      setVillageUpdates([]);
      setWaterSchedules([]);
      return;
    }

    let cancelled = false;

    const loadLiveData = async () => {
      if (currentRole === 'staff' && staffUser) {
        const [liveComplaints, liveUpdates, liveSchedules] = await Promise.all([
          supabaseService.fetchStaffComplaints(village.id),
          supabaseService.fetchVillageUpdates(village.id),
          supabaseService.fetchWaterSchedules(village.id)
        ]);
        if (cancelled) return;
        const anyFailed = liveComplaints === null || liveUpdates === null || liveSchedules === null;
        setBackendUnavailable(anyFailed);
        if (liveComplaints) {
          storage.replaceLiveComplaintsCache(liveComplaints);
          setComplaints(liveComplaints);
        }
        if (liveUpdates) setVillageUpdates(liveUpdates);
        if (liveSchedules) setWaterSchedules(liveSchedules);
        return;
      }

      if (currentRole === 'resident' && currentResident) {
        const [liveComplaints, liveUpdates, liveSchedules] = await Promise.all([
          supabaseService.fetchResidentComplaints(village.id),
          supabaseService.fetchVillageUpdates(village.id),
          supabaseService.fetchWaterSchedules(village.id)
        ]);
        if (cancelled) return;
        const anyFailed = liveComplaints === null || liveUpdates === null || liveSchedules === null;
        setBackendUnavailable(anyFailed);
        if (liveComplaints) {
          storage.replaceLiveComplaintsCache(liveComplaints);
          setComplaints(liveComplaints);
        }
        if (liveUpdates) setVillageUpdates(liveUpdates);
        if (liveSchedules) setWaterSchedules(liveSchedules);
        return;
      }

      // Signed-out visitor in live mode: clear private complaints and load public updates & water schedules only
      setComplaints([]);
      storage.replaceLiveComplaintsCache([]);
      const [liveUpdates, liveSchedules] = await Promise.all([
        supabaseService.fetchVillageUpdates(village.id),
        supabaseService.fetchWaterSchedules(village.id)
      ]);
      if (cancelled) return;
      setBackendUnavailable(liveUpdates === null || liveSchedules === null);
      if (liveUpdates) setVillageUpdates(liveUpdates);
      if (liveSchedules) setWaterSchedules(liveSchedules);
    };

    void loadLiveData();
    return () => {
      cancelled = true;
    };
  }, [village.id, currentRole, currentResident?.authUid, staffUser?.authUid, liveRefreshNonce]);

  // Route Guard check: Prevent unauthorized access to staff routes
  useEffect(() => {
    const staffOnlyTabs = [
      'staff_dashboard', 
      'staff_detail', 
      'staff_announcements', 
      'water_dashboard', 
      'water_form',
      'admin_staff',
      'admin_wards',
      'admin_villages'
    ];

    if (staffOnlyTabs.includes(currentTab)) {
      if (currentRole !== 'staff' || !staffUser) {
        // Enforce route guard: redirect to login
        setLoginInitialPath('staff');
        setCurrentTab('login');
      } else if (['admin_staff', 'admin_wards', 'admin_villages'].includes(currentTab) && !storage.isAdminStaff(staffUser)) {
        // Enforce Panchayat Admin route guard: only authorized admins can access staff, ward & village management
        if (staffUser.role === 'water_manager') {
          setCurrentTab('water_dashboard');
        } else {
          setCurrentTab('staff_dashboard');
        }
      } else if (staffUser.role === 'water_manager' && ['staff_dashboard', 'staff_detail', 'staff_announcements'].includes(currentTab)) {
        // Enforce Water Manager role guard: redirect to water dashboard
        setCurrentTab('water_dashboard');
      }
    }
  }, [currentTab, currentRole, staffUser]);

  // Follow real connectivity changes. The header switch remains available so
  // the offline flow can still be demonstrated without cutting the network.
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOnline(false);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Persist language
  const handleLanguageChange = (newLang: Language) => {
    setLang(newLang);
    localStorage.setItem('gramreport_language', newLang);
  };

  // Toggle role trigger
  const handleToggleRoleClick = () => {
    setIsRoleModalOpen(true);
  };

  // Switch to resident view
  const handleSelectResidentRole = () => {
    setCurrentRole('resident');
    setCurrentTab('home');
  };

  // Open staff sign in modal or view
  const handleOpenStaffAuth = () => {
    if (staffUser) {
      setCurrentRole('staff');
      if (staffUser.role === 'water_manager') {
        setCurrentTab('water_dashboard');
      } else {
        setCurrentTab('staff_dashboard');
      }
    } else {
      setLoginInitialPath('staff');
      setCurrentTab('login');
    }
  };

  // Resident Login handler
  const handleResidentLogin = (account: ResidentAccount) => {
    // A Supabase session can only belong to one auth user. Clear any stale
    // staff session so role switching cannot leak staff-visible data.
    if (isSupabaseConfigured) {
      storage.logoutStaff();
      setStaffUser(null);
    }
    storage.loginResidentSession(account);
    setCurrentResident(account);
    setCurrentRole('resident');
    setCurrentTab('home');
    if (account.preferredLanguage && account.preferredLanguage !== lang) {
      handleLanguageChange(account.preferredLanguage);
    }
    refreshData();
  };

  // Resident Logout handler
  const handleResidentLogout = async () => {
    storage.logoutResident();
    setCurrentResident(null);
    setCurrentRole('resident');
    setCurrentTab('home');
    setSelectedComplaintForDetail(null);
    if (isStrictLiveMode) {
      setComplaints([]);
      storage.replaceLiveComplaintsCache([]);
    }
    if (isSupabaseConfigured) {
      await supabaseService.signOut();
    }
    refreshData();
  };

  // Staff login success
  const handleStaffLogin = (user: StaffUser) => {
    // See handleResidentLogin: never keep two live identities at once.
    if (isSupabaseConfigured) {
      storage.logoutResident();
      setCurrentResident(null);
    }
    storage.loginStaff(user);
    setStaffUser(user);
    setCurrentRole('staff');
    if (user.role === 'water_manager') {
      setCurrentTab('water_dashboard');
    } else {
      setCurrentTab('staff_dashboard');
    }
    refreshData();
  };

  // Staff logout
  const handleStaffLogout = async () => {
    storage.logoutStaff();
    setStaffUser(null);
    setCurrentRole('resident');
    setCurrentTab('home');
    setSelectedComplaintForDetail(null);
    if (isStrictLiveMode) {
      setComplaints([]);
      storage.replaceLiveComplaintsCache([]);
    }
    if (isSupabaseConfigured) {
      await supabaseService.signOut();
    }
    refreshData();
  };

  // Complaint submission complete
  const handleComplaintSubmitted = (complaint: Complaint, isOfflineQueued: boolean) => {
    setLastSubmittedComplaint({ complaint, isOffline: isOfflineQueued });
    setCurrentTab('confirmation');
    refreshData();
  };

  // Select complaint in staff queue
  const handleSelectComplaintForDetail = (complaint: Complaint) => {
    setSelectedComplaintForDetail(complaint);
    setCurrentTab('staff_detail');
  };

  // Handle Bottom Nav clicks
  const handleBottomNavChange = (tabId: string) => {
    if (tabId === 'resident_preview') {
      setCurrentRole('resident');
      setCurrentTab('home');
      return;
    }
    if (tabId === 'profile') {
      if (!currentResident) {
        setLoginInitialPath('resident');
        setCurrentTab('login');
        return;
      }
    }
    if (tabId === 'track') {
      setSelectedComplaintId(undefined);
    }
    setCurrentTab(tabId);
  };

  return (
    <div className="min-h-screen bg-[#F8F6F0] text-[#1A2E22] flex flex-col font-sans">
      {/* Top Header */}
      <Header
        currentLang={lang}
        onLanguageChange={handleLanguageChange}
        currentVillage={village}
        onOpenVillageModal={() => setIsVillageModalOpen(true)}
        staffUser={staffUser}
        currentResident={currentResident}
        currentRole={currentRole}
        onToggleRole={handleToggleRoleClick}
        onOpenProfile={() => setCurrentTab('profile')}
        onOpenLogin={() => {
          setLoginInitialPath('resident');
          setCurrentTab('login');
        }}
        isOnline={isOnline}
        onToggleOnline={() => setIsOnline(!isOnline)}
        backendUnavailable={backendUnavailable}
      />

      {/* Explicit Data Source Configuration Error / Backend Unavailable Banner */}
      {isStrictLiveMode && !isSupabaseConfigured && (
        <div role="alert" className="bg-red-900 text-red-50 px-4 py-2 text-xs font-semibold text-center border-b border-red-800">
          {getBackendStatus().statusMessage}
        </div>
      )}

      {isStrictLiveMode && isSupabaseConfigured && backendUnavailable && (
        <div role="status" className="bg-amber-100 text-amber-950 px-4 py-2 text-xs font-semibold text-center border-b border-amber-300">
          {lang === 'mr'
            ? 'सूचना: थेट सर्व्हर तात्पुरता अनुपलब्ध आहे किंवा सर्व्हर डेटा लोड करता आला नाही. डेमो डेटा दाखवला गेलेला नाही.'
            : lang === 'hi'
            ? 'सूचना: लाइव सर्वर अस्थायी रूप से अनुपलब्ध है या डेटा लोड नहीं हो सका। डेमो डेटा नहीं दिखाया गया है।'
            : 'Notice: Live backend is temporarily unavailable or could not be loaded. Demo data is not shown.'}
        </div>
      )}

      {/* Offline / Sync Notification Bar */}
      <OfflineNoticeBar
        isOnline={isOnline}
        queuedCount={offlineQueueCount}
        onSyncComplete={({ syncedCount, remainingCount, error }) => {
          refreshData();
          if (syncedCount > 0 && remainingCount === 0) {
            setSyncNotice({
              tone: 'success',
              message:
                lang === 'mr'
                  ? `${syncedCount} तक्रारी सर्व्हरवर यशस्वीरित्या सिंक झाल्या!`
                  : lang === 'hi'
                  ? `${syncedCount} शिकायतें सर्वर पर सफलतापूर्वक सिंक हो गईं!`
                  : `${syncedCount} complaint(s) synced successfully!`
            });
          } else if (syncedCount > 0 && remainingCount > 0) {
            setSyncNotice({
              tone: 'warning',
              message:
                lang === 'mr'
                  ? `${syncedCount} तक्रार सिंक झाली, ${remainingCount} अजून रांगेत आहेत (${error || 'retry pending'}).`
                  : lang === 'hi'
                  ? `${syncedCount} शिकायत सिंक हुई, ${remainingCount} अभी भी कतार में हैं।`
                  : `${syncedCount} synced, ${remainingCount} still queued (${error || 'retry pending'}).`
            });
          } else {
            setSyncNotice({
              tone: 'error',
              message:
                lang === 'mr'
                  ? `सिंक होऊ शकले नाही (${error || 'सर्व्हर अनुपलब्ध'}). तक्रारी डिव्हाइसवर सुरक्षित आहेत.`
                  : lang === 'hi'
                  ? `सिंक नहीं हो सका (${error || 'सर्वर अनुपलब्ध'})। शिकायतें डिवाइस पर सुरक्षित हैं।`
                  : `Sync failed (${error || 'backend unavailable'}). Queued complaints remain saved on this device.`
            });
          }
          setTimeout(() => setSyncNotice(null), 5000);
        }}
      />

      {syncNotice && (
        <div
          role="status"
          className={`px-4 py-2 text-xs font-bold text-center border-b ${
            syncNotice.tone === 'success'
              ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
              : syncNotice.tone === 'warning'
              ? 'bg-amber-100 text-amber-950 border-amber-300'
              : 'bg-red-100 text-red-900 border-red-300'
          }`}
        >
          {syncNotice.message}
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 pb-16">
        {/* RESIDENT FLOWS */}
        {currentRole === 'resident' && currentTab === 'home' && (
          <ResidentHome
            lang={lang}
            village={village}
            complaints={complaints}
            announcements={announcements}
            emergencyContacts={emergencyContacts}
            villageUpdates={villageUpdates}
            onNavigateNew={() => setCurrentTab('new')}
            onNavigateTrack={(id) => {
              setSelectedComplaintId(id);
              setCurrentTab('track');
            }}
            onNavigateAnnouncements={() => setCurrentTab('announcements')}
            onNavigateVillageUpdates={() => setCurrentTab('village_updates')}
          />
        )}

        {/* FULL VILLAGE UPDATES & WATER SCHEDULES PAGE */}
        {currentTab === 'village_updates' && (
          <VillageUpdatesPage
            updates={villageUpdates}
            village={village}
            lang={lang}
            staffUser={staffUser}
            onBack={() => {
              if (currentRole === 'staff' && staffUser?.role === 'water_manager') {
                setCurrentTab('water_dashboard');
              } else if (currentRole === 'staff') {
                setCurrentTab('staff_dashboard');
              } else {
                setCurrentTab('home');
              }
            }}
            onNavigateWaterManager={() => setCurrentTab('water_dashboard')}
          />
        )}

        {currentRole === 'resident' && currentTab === 'new' && (
          <NewComplaintForm
            lang={lang}
            village={village}
            isOnline={isOnline}
            onSuccess={handleComplaintSubmitted}
            onCancel={() => setCurrentTab('home')}
          />
        )}

        {currentRole === 'resident' && currentTab === 'confirmation' && lastSubmittedComplaint && (
          <ComplaintConfirmation
            complaint={lastSubmittedComplaint.complaint}
            isOfflineQueued={lastSubmittedComplaint.isOffline}
            lang={lang}
            onTrack={(id) => {
              setSelectedComplaintId(id);
              setCurrentTab('track');
            }}
            onGoHome={() => setCurrentTab('home')}
          />
        )}

        {currentRole === 'resident' && currentTab === 'track' && (
          <TrackComplaint
            initialComplaintId={selectedComplaintId}
            lang={lang}
            onBack={() => setCurrentTab('home')}
          />
        )}

        {currentRole === 'resident' && currentTab === 'announcements' && (
          <AnnouncementsView
            lang={lang}
            village={village}
            announcements={announcements}
            emergencyContacts={emergencyContacts}
            onBack={() => setCurrentTab('home')}
          />
        )}

        {/* RESIDENT PROFILE / ACCOUNT PAGE */}
        {currentRole === 'resident' && currentTab === 'profile' && currentResident && (
          <ResidentProfile
            resident={currentResident}
            village={village}
            lang={lang}
            onLanguageChange={handleLanguageChange}
            complaints={complaints}
            onBack={() => setCurrentTab('home')}
            onLogout={handleResidentLogout}
            onUpdateResident={(updated) => {
              setCurrentResident(updated);
              refreshData();
            }}
            onNavigateTrack={(id) => {
              setSelectedComplaintId(id);
              setCurrentTab('track');
            }}
          />
        )}

        {/* UNIFIED LOGIN PORTAL (RESIDENT & STAFF) */}
        {currentTab === 'login' && (
          <LoginPortal
            lang={lang}
            onLanguageChange={handleLanguageChange}
            village={village}
            initialPath={loginInitialPath}
            onResidentLoginSuccess={handleResidentLogin}
            onStaffLoginSuccess={handleStaffLogin}
            onContinueAsGuest={() => {
              setCurrentRole('resident');
              setCurrentTab('home');
            }}
          />
        )}

        {/* STAFF / WATER MANAGER SIGN-IN BOUNDARY */}
        {currentTab === 'staff_auth' && (
          <LoginPortal
            lang={lang}
            onLanguageChange={handleLanguageChange}
            village={village}
            initialPath="staff"
            onResidentLoginSuccess={handleResidentLogin}
            onStaffLoginSuccess={handleStaffLogin}
            onContinueAsGuest={() => {
              setCurrentRole('resident');
              setCurrentTab('home');
            }}
          />
        )}

        {/* MANDATORY PASSCODE REPLACEMENT BANNER IN LIVE MODE */}
        {currentRole === 'staff' && staffUser?.mustChangePasscode && isStrictLiveMode && (
          <StaffPasscodeCard
            staffUser={staffUser}
            lang={lang}
            onUpdated={(updated) => {
              storage.loginStaff(updated);
              setStaffUser(updated);
            }}
          />
        )}

        {/* WATER MANAGER DESK FLOWS */}
        {currentRole === 'staff' && staffUser && currentTab === 'water_dashboard' && (
          <WaterManagerDashboard
            staffUser={staffUser}
            village={village}
            lang={lang}
            waterSchedules={waterSchedules}
            onRefresh={refreshData}
            onLogout={handleStaffLogout}
            onCreateNew={() => {
              setEditingSchedule(null);
              setCurrentTab('water_form');
            }}
            onEditSchedule={(schedule) => {
              setEditingSchedule(schedule);
              setCurrentTab('water_form');
            }}
            onBack={() => {
              if (staffUser.role === 'water_manager') {
                setCurrentRole('resident');
                setCurrentTab('home');
              } else {
                setCurrentTab('staff_dashboard');
              }
            }}
          />
        )}

        {/* CREATE / EDIT WATER SCHEDULE FORM */}
        {currentRole === 'staff' && staffUser && currentTab === 'water_form' && (
          <CreateEditWaterSchedule
            existingSchedule={editingSchedule}
            staffUser={staffUser}
            village={village}
            lang={lang}
            onSaveSuccess={() => {
              refreshData();
              setCurrentTab('water_dashboard');
            }}
            onCancel={() => setCurrentTab('water_dashboard')}
          />
        )}

        {/* STAFF GRIEVANCE FLOWS */}
        {currentRole === 'staff' && staffUser && currentTab === 'staff_dashboard' && (
          <StaffDashboard
            staffUser={staffUser}
            village={village}
            complaints={complaints}
            lang={lang}
            onSelectComplaint={handleSelectComplaintForDetail}
            onLogout={handleStaffLogout}
            onNavigateWaterDesk={() => setCurrentTab('water_dashboard')}
            onNavigateAnnouncements={() => setCurrentTab('staff_announcements')}
            onNavigateStaffManagement={() => setCurrentTab('admin_staff')}
            onNavigateWardManagement={() => setCurrentTab('admin_wards')}
            onNavigateVillageManagement={() => setCurrentTab('admin_villages')}
          />
        )}

        {/* PANCHAYAT ADMIN: STAFF MANAGEMENT */}
        {currentRole === 'staff' && staffUser && currentTab === 'admin_staff' && storage.isAdminStaff(staffUser) && (
          <StaffManagement
            currentStaff={staffUser}
            village={village}
            lang={lang}
            onBack={() => {
              refreshData();
              setCurrentTab('staff_dashboard');
            }}
          />
        )}

        {/* PANCHAYAT ADMIN: WARD MANAGEMENT */}
        {currentRole === 'staff' && staffUser && currentTab === 'admin_wards' && storage.isAdminStaff(staffUser) && (
          <WardManagement
            currentStaff={staffUser}
            village={village}
            lang={lang}
            onBack={() => {
              refreshData();
              setCurrentTab('staff_dashboard');
            }}
          />
        )}

        {/* PANCHAYAT ADMIN: VILLAGE MANAGEMENT */}
        {currentRole === 'staff' && staffUser && currentTab === 'admin_villages' && storage.isAdminStaff(staffUser) && (
          <VillageManagement
            currentStaff={staffUser}
            village={village}
            lang={lang}
            onBack={() => {
              refreshData();
              setCurrentTab('staff_dashboard');
            }}
            onVillageUpdated={(updatedVillage) => {
              setVillage(updatedVillage);
              refreshData();
            }}
          />
        )}

        {currentRole === 'staff' && staffUser && currentTab === 'staff_detail' && selectedComplaintForDetail && (
          <StaffComplaintDetail
            complaint={selectedComplaintForDetail}
            staffUser={staffUser}
            village={village}
            lang={lang}
            onBack={() => {
              refreshData();
              setCurrentTab('staff_dashboard');
            }}
            onComplaintUpdated={(updated) => {
              setSelectedComplaintForDetail(updated);
              storage.upsertComplaintInCache(updated);
              setComplaints((previous) =>
                previous.map((item) => (item.id === updated.id ? updated : item))
              );
            }}
          />
        )}

        {currentRole === 'staff' && staffUser && currentTab === 'staff_announcements' && (
          <StaffAnnouncements
            staffUser={staffUser}
            village={village}
            lang={lang}
            announcements={announcements}
            emergencyContacts={emergencyContacts}
            onRefresh={refreshData}
            onBack={() => setCurrentTab('staff_dashboard')}
          />
        )}
      </main>

      {/* Bottom App Navigation for native mobile feel */}
      {currentTab !== 'login' && currentTab !== 'staff_auth' && currentTab !== 'water_form' && (
        <BottomNav
          currentTab={currentTab}
          onTabChange={handleBottomNavChange}
          lang={lang}
          currentRole={currentRole}
          staffUser={staffUser}
        />
      )}

      {/* Village Selector Modal */}
      {isVillageModalOpen && (
        <VillageSelectorModal
          currentVillage={village}
          lang={lang}
          onSelect={(v) => {
            setVillage(v);
            refreshData();
          }}
          onClose={() => setIsVillageModalOpen(false)}
        />
      )}

      {/* Role Switcher & Security Explainer Modal */}
      {isRoleModalOpen && (
        <RoleSwitcherModal
          currentRole={currentRole}
          staffUser={staffUser}
          lang={lang}
          onSelectResident={handleSelectResidentRole}
          onOpenStaffAuth={handleOpenStaffAuth}
          onClose={() => setIsRoleModalOpen(false)}
        />
      )}
    </div>
  );
};

export default App;
