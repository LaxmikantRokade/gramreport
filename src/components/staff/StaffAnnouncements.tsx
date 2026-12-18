import React, { useState } from 'react';
import { Announcement, EmergencyContact, StaffUser, Language, Village } from '../../types';
import { translations } from '../../i18n/translations';
import { storage, IMAGES } from '../../services/storage';
import { Plus, Bell, Phone, Trash2, Edit, Check, ShieldCheck, ArrowLeft } from 'lucide-react';

interface StaffAnnouncementsProps {
  staffUser: StaffUser;
  village: Village;
  lang: Language;
  announcements: Announcement[];
  emergencyContacts: EmergencyContact[];
  onRefresh: () => void;
  onBack: () => void;
}

export const StaffAnnouncements: React.FC<StaffAnnouncementsProps> = ({
  staffUser,
  village,
  lang,
  announcements,
  emergencyContacts,
  onRefresh,
  onBack
}) => {
  const t = translations[lang];

  // Tab
  const [activeTab, setActiveTab] = useState<'announcements' | 'emergency'>('announcements');

  // New Announcement Modal
  const [showNewAnnModal, setShowNewAnnModal] = useState(false);
  const [newTitleMr, setNewTitleMr] = useState('');
  const [newTitleEn, setNewTitleEn] = useState('');
  const [newContentMr, setNewContentMr] = useState('');
  const [newContentEn, setNewContentEn] = useState('');
  const [newImage, setNewImage] = useState(IMAGES.villageLandscape);

  // New Contact Modal
  const [showNewContactModal, setShowNewContactModal] = useState(false);
  const [contactNameMr, setContactNameMr] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactHours, setContactHours] = useState('२४ तास (24x7)');
  const [formError, setFormError] = useState<string | null>(null);

  const handleCreateAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!newTitleMr || !newContentMr) {
      setFormError('कृपया शीर्षक आणि मजकूर भरा.');
      return;
    }

    const ann: Announcement = {
      id: `ann-${Date.now()}`,
      villageId: village.id,
      titleMr: newTitleMr.trim(),
      titleHi: newTitleMr.trim(),
      titleEn: newTitleEn.trim() || newTitleMr.trim(),
      contentMr: newContentMr.trim(),
      contentHi: newContentMr.trim(),
      contentEn: newContentEn.trim() || newContentMr.trim(),
      imageUrl: newImage,
      date: new Date().toLocaleDateString('mr-IN', { day: '2-digit', month: 'long', year: 'numeric' }),
      authorName: staffUser.name,
      isArchived: false
    };

    storage.saveAnnouncement(ann, staffUser);
    setShowNewAnnModal(false);
    setNewTitleMr('');
    setNewTitleEn('');
    setNewContentMr('');
    setNewContentEn('');
    onRefresh();
  };

  const handleCreateEmergencyContact = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!contactNameMr || !contactPhone) {
      setFormError('कृपया नाव आणि फोन नंबर प्रविष्ट करा.');
      return;
    }

    const contact: EmergencyContact = {
      id: `emg-${Date.now()}`,
      villageId: village.id,
      category: 'panchayat',
      nameMr: contactNameMr.trim(),
      nameHi: contactNameMr.trim(),
      nameEn: contactNameMr.trim(),
      phone: contactPhone.trim(),
      availableHours: contactHours,
      isDemoSample: true
    };

    storage.saveEmergencyContact(contact);
    setShowNewContactModal(false);
    setContactNameMr('');
    setContactPhone('');
    onRefresh();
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
          <span>डॅशबोर्ड</span>
        </button>
        <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full">
          {staffUser.name.split(' ')[0]} (अधिकृत)
        </span>
      </div>

      {formError && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold flex items-center justify-between gap-2">
          <span>{formError}</span>
          <button type="button" onClick={() => setFormError(null)} className="text-red-600 cursor-pointer">✕</button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-200/60 text-xs font-bold">
        <button
          onClick={() => setActiveTab('announcements')}
          className={`flex-1 py-2 rounded-lg transition-all ${
            activeTab === 'announcements'
              ? 'bg-white text-[#0F3822] shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {t.manageAnnouncementsTitle}
        </button>
        <button
          onClick={() => setActiveTab('emergency')}
          className={`flex-1 py-2 rounded-lg transition-all ${
            activeTab === 'emergency'
              ? 'bg-white text-[#0F3822] shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {t.emergencyContactsTitle}
        </button>
      </div>

      {/* Announcements Tab */}
      {activeTab === 'announcements' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0F3822] uppercase tracking-wider">
              प्रकाशित सूचना ({announcements.length})
            </h2>
            <button
              onClick={() => setShowNewAnnModal(true)}
              className="px-3 py-1.5 rounded-xl bg-[#0F3822] text-white text-xs font-bold hover:bg-[#165634] active:scale-95 transition-all flex items-center gap-1 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{t.newAnnouncementBtn}</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {announcements.map((ann) => (
              <div key={ann.id} className="card-tactile p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-800">
                      {ann.titleMr}
                    </h3>
                    <span className="text-[10px] text-slate-500">
                      तारीख: {ann.date} • लेखक: {ann.authorName}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                    सक्रिय (Active)
                  </span>
                </div>
                <p className="text-xs text-slate-600 line-clamp-2">
                  {ann.contentMr}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Emergency Contacts Tab */}
      {activeTab === 'emergency' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0F3822] uppercase tracking-wider">
              आपत्कालीन निर्देशिका ({emergencyContacts.length})
            </h2>
            <button
              onClick={() => setShowNewContactModal(true)}
              className="px-3 py-1.5 rounded-xl bg-[#0F3822] text-white text-xs font-bold hover:bg-[#165634] active:scale-95 transition-all flex items-center gap-1 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addContactBtn}</span>
            </button>
          </div>

          <div className="space-y-2">
            {emergencyContacts.map((contact) => (
              <div key={contact.id} className="card-tactile p-3 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">
                    {contact.nameMr}
                  </h4>
                  <span className="text-[11px] font-mono font-bold text-[#1E834B]">
                    {contact.phone}
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    वेळ: {contact.availableHours}
                  </span>
                </div>
                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                  डेमो
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* New Announcement Modal */}
      {showNewAnnModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={handleCreateAnnouncement} className="bg-white rounded-2xl max-w-sm sm:max-w-md w-full p-5 space-y-3 shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#0F3822]">
                {t.newAnnouncementBtn}
              </h3>
              <button
                type="button"
                onClick={() => setShowNewAnnModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                शीर्षक (मराठी) *
              </label>
              <input
                type="text"
                value={newTitleMr}
                onChange={(e) => setNewTitleMr(e.target.value)}
                placeholder="उदा. ग्रामसभा नोटीस किंवा लसीकरण मोहीम"
                className="w-full p-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                तपशील (मराठी) *
              </label>
              <textarea
                rows={3}
                value={newContentMr}
                onChange={(e) => setNewContentMr(e.target.value)}
                placeholder="ग्रामस्थांसाठी सविस्तर माहिती..."
                className="w-full p-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowNewAnnModal(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="btn-primary py-1.5 px-4 text-xs font-bold"
              >
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Emergency Contact Modal */}
      {showNewContactModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={handleCreateEmergencyContact} className="bg-white rounded-2xl max-w-sm sm:max-w-md w-full p-5 space-y-3 shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#0F3822]">
                {t.addContactBtn}
              </h3>
              <button
                type="button"
                onClick={() => setShowNewContactModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                कार्यालय किंवा सेवेचे नाव (मराठी) *
              </label>
              <input
                type="text"
                value={contactNameMr}
                onChange={(e) => setContactNameMr(e.target.value)}
                placeholder="उदा. रुग्णवाहिका किंवा पाणी ऑपरेटर"
                className="w-full p-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                फोन नंबर *
              </label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="उदा. 02138-XXXXXX किंवा +91 98XXX"
                className="w-full p-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowNewContactModal(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="btn-primary py-1.5 px-4 text-xs font-bold"
              >
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
