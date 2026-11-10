import React, { useState, useEffect } from 'react';
import { 
  Language, 
  Village, 
  Complaint, 
  StaffUser, 
  Announcement, 
  EmergencyContact 
} from './types';
import { storage, DEMO_VILLAGES, DEMO_STAFF_ACCOUNTS } from './services/storage';
import { Header } from './components/common/Header';
import { BottomNav } from './components/common/BottomNav';
import { ResidentHome } from './components/resident/ResidentHome';
import { NewComplaintForm } from './components/resident/NewComplaintForm';
import { ComplaintConfirmation } from './components/resident/ComplaintConfirmation';
import { TrackComplaint } from './components/resident/TrackComplaint';
import { AnnouncementsView } from './components/resident/AnnouncementsView';
import { StaffAuth } from './components/staff/StaffAuth';
import { StaffDashboard } from './components/staff/StaffDashboard';
import { StaffComplaintDetail } from './components/staff/StaffComplaintDetail';
import { StaffAnnouncements } from './components/staff/StaffAnnouncements';
import { VillageSelectorModal } from './components/shared/VillageSelectorModal';
import { RoleSwitcherModal } from './components/shared/RoleSwitcherModal';
import { OfflineNoticeBar } from './components/shared/OfflineNoticeBar';

export const App: React.FC = () => {
  // Global App State
  const [lang, setLang] = useState<Language>(() => {
    return (localStorage.getItem('gramreport_language') as Language) || 'mr';
  });
  const [village, setVillage] = useState<Village>(DEMO_VILLAGES[0]);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [currentRole, setCurrentRole] = useState<'resident' | 'staff'>('resident');
  const [staffUser, setStaffUser] = useState<StaffUser | null>(() => storage.getCurrentStaffSession());

  // Navigation State
  // Tabs: 'home' | 'new' | 'track' | 'announcements' | 'confirmation' | 'staff_auth' | 'staff_dashboard' | 'staff_detail' | 'staff_announcements'
  const [currentTab, setCurrentTab] = useState<string>('home');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | undefined>(undefined);
  const [selectedComplaintForDetail, setSelectedComplaintForDetail] = useState<Complaint | null>(null);
  const [lastSubmittedComplaint, setLastSubmittedComplaint] = useState<{ complaint: Complaint; isOffline: boolean } | null>(null);

  // Modals
  const [isVillageModalOpen, setIsVillageModalOpen] = useState(false);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);

  // Data cache
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([]);
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(0);

  // Sync data from storage
  const refreshData = () => {
    if (currentRole === 'staff') {
      setComplaints(storage.getAllComplaints());
    } else {
      setComplaints(storage.getResidentComplaints());
    }
    setAnnouncements(storage.getAnnouncements(village.id));
    setEmergencyContacts(storage.getEmergencyContacts(village.id));
    setOfflineQueueCount(storage.getOfflineQueue().length);
  };

  useEffect(() => {
    refreshData();
  }, [village, currentRole]);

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
      setCurrentTab('staff_dashboard');
    } else {
      setCurrentTab('staff_auth');
    }
  };

  // Staff login success
  const handleStaffLogin = (user: StaffUser) => {
    storage.loginStaff(user);
    setStaffUser(user);
    setCurrentRole('staff');
    setCurrentTab('staff_dashboard');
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
        currentRole={currentRole}
        onToggleRole={handleToggleRoleClick}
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
            onNavigateNew={() => setCurrentTab('new')}
            onNavigateTrack={(id) => {
              setSelectedComplaintId(id);
              setCurrentTab('track');
            }}
            onNavigateAnnouncements={() => setCurrentTab('announcements')}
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

        {/* STAFF SIGN-IN BOUNDARY */}
        {currentTab === 'staff_auth' && (
          <StaffAuth
            lang={lang}
            village={village}
            onLogin={handleStaffLogin}
            onCancel={() => {
              setCurrentRole('resident');
              setCurrentTab('home');
            }}
          />
        )}

        {/* STAFF FLOWS */}
        {currentRole === 'staff' && staffUser && currentTab === 'staff_dashboard' && (
          <StaffDashboard
            staffUser={staffUser}
            village={village}
            complaints={complaints}
            lang={lang}
            onSelectComplaint={handleSelectComplaintForDetail}
            onLogout={handleStaffLogout}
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
      {currentTab !== 'staff_auth' && (
        <BottomNav
          currentTab={currentTab}
          onTabChange={handleBottomNavChange}
          lang={lang}
          currentRole={currentRole}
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
