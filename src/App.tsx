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
import { storage, DEMO_VILLAGES, DEMO_STAFF_ACCOUNTS } from './services/storage';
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
import { StaffAuth } from './components/staff/StaffAuth';
import { StaffDashboard } from './components/staff/StaffDashboard';
import { StaffComplaintDetail } from './components/staff/StaffComplaintDetail';
import { StaffAnnouncements } from './components/staff/StaffAnnouncements';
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
  const [currentRole, setCurrentRole] = useState<'resident' | 'staff'>('resident');
  const [staffUser, setStaffUser] = useState<StaffUser | null>(() => storage.getCurrentStaffSession());
  const [currentResident, setCurrentResident] = useState<ResidentAccount | null>(() => storage.getCurrentResident());

  // Navigation State
  // Tabs: 'home' | 'new' | 'track' | 'announcements' | 'confirmation' | 'login' | 'profile' | 'staff_dashboard' | 'staff_detail' | 'staff_announcements' | 'village_updates' | 'water_dashboard' | 'water_form'
  const [currentTab, setCurrentTab] = useState<string>('home');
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

  // Sync data from storage
  const refreshData = () => {
    if (currentRole === 'staff') {
      setComplaints(storage.getAllComplaints());
    } else {
      setComplaints(storage.getResidentComplaints(currentResident?.authUid));
    }
    setAnnouncements(storage.getAnnouncements(village.id));
    setEmergencyContacts(storage.getEmergencyContacts(village.id));
    setVillageUpdates(storage.getVillageUpdates(village.id));
    setWaterSchedules(storage.getWaterSchedules(village.id));
    setOfflineQueueCount(storage.getOfflineQueue().length);
  };

  useEffect(() => {
    refreshData();
  }, [village, currentRole, currentResident]);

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
  const handleResidentLogout = () => {
    storage.logoutResident();
    setCurrentResident(null);
    setCurrentRole('resident');
    setCurrentTab('home');
    refreshData();
  };

  // Staff login success
  const handleStaffLogin = (user: StaffUser) => {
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
  const handleStaffLogout = () => {
    storage.logoutStaff();
    setStaffUser(null);
    setCurrentRole('resident');
    setCurrentTab('home');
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
      />

      {/* Offline / Sync Notification Bar */}
      <OfflineNoticeBar
        isOnline={isOnline}
        queuedCount={offlineQueueCount}
        onSyncComplete={(count) => {
          alert(`${count} तक्रारी यशस्वीरित्या सिंक झाल्या!`);
          refreshData();
        }}
      />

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

        {/* WATER MANAGER DESK FLOWS */}
        {currentRole === 'staff' && staffUser && currentTab === 'water_dashboard' && (
          <WaterManagerDashboard
            staffUser={staffUser}
            village={village}
            lang={lang}
            waterSchedules={waterSchedules}
            onRefresh={refreshData}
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
              refreshData();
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
