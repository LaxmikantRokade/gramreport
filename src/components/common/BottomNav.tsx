import React from 'react';
import { Language, StaffUser } from '../../types';
import { Home, PlusCircle, Search, Bell, Shield, Droplets, User, Users, MapPin } from 'lucide-react';

interface BottomNavProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  lang: Language;
  currentRole: 'resident' | 'staff';
  staffUser: StaffUser | null;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onTabChange,
  lang,
  currentRole,
  staffUser
}) => {
  const isResident = currentRole === 'resident';

  const residentNavItems = [
    { id: 'home', labelMr: 'मुख्य पृष्ठ', labelHi: 'मुख्य पृष्ठ', labelEn: 'Home', icon: Home },
    { id: 'village_updates', labelMr: 'घडामोडी', labelHi: 'अपडेट्स', labelEn: 'Updates', icon: Bell },
    { id: 'new', labelMr: 'तक्रार नोंदवा', labelHi: 'शिकायत दर्ज', labelEn: 'Report', icon: PlusCircle, isPrimary: true },
    { id: 'track', labelMr: 'तक्रार स्थिती', labelHi: 'स्थिति', labelEn: 'Track', icon: Search },
    { id: 'profile', labelMr: 'माझे खाते', labelHi: 'प्रोफाइल', labelEn: 'Account', icon: User }
  ];

  const isWaterManager = staffUser?.role === 'water_manager';
  const isAdmin = staffUser?.role === 'panchayat_admin';

  const staffNavItems = isWaterManager ? [
    { id: 'water_dashboard', labelMr: 'पाणी व्यवस्थापन', labelHi: 'जल प्रबंधन', labelEn: 'Water Desk', icon: Droplets },
    { id: 'village_updates', labelMr: 'गावातील अपडेट', labelHi: 'गाँव अपडेट', labelEn: 'Updates', icon: Bell },
    { id: 'resident_preview', labelMr: 'नागरिक दृश्य', labelHi: 'नागरिक दृश्य', labelEn: 'Citizen View', icon: Shield }
  ] : isAdmin ? [
    { id: 'staff_dashboard', labelMr: 'तक्रारी', labelHi: 'शिकायतें', labelEn: 'Complaints', icon: Home },
    { id: 'admin_staff', labelMr: 'कर्मचारी', labelHi: 'कर्मचारी', labelEn: 'Staff', icon: Users },
    { id: 'admin_wards', labelMr: 'प्रभाग', labelHi: 'वार्ड', labelEn: 'Wards', icon: MapPin },
    { id: 'water_dashboard', labelMr: 'पाणीपुरवठा', labelHi: 'जलापूर्ति', labelEn: 'Water', icon: Droplets },
    { id: 'resident_preview', labelMr: 'नागरिक दृश्य', labelHi: 'नागरिक', labelEn: 'Citizen', icon: Shield }
  ] : [
    { id: 'staff_dashboard', labelMr: 'तक्रारी डॅशबोर्ड', labelHi: 'डैशबोर्ड', labelEn: 'Complaints', icon: Home },
    { id: 'water_dashboard', labelMr: 'पाणीपुरवठा', labelHi: 'जलापूर्ति', labelEn: 'Water Desk', icon: Droplets },
    { id: 'village_updates', labelMr: 'घडामोडी', labelHi: 'अपडेट्स', labelEn: 'Updates', icon: Bell },
    { id: 'resident_preview', labelMr: 'नागरिक दृश्य', labelHi: 'नागरिक दृश्य', labelEn: 'Citizen View', icon: Shield }
  ];

  const items = isResident ? residentNavItems : staffNavItems;

  const getLabel = (item: typeof residentNavItems[0]) => {
    if (lang === 'mr') return item.labelMr;
    if (lang === 'hi') return item.labelHi;
    return item.labelEn;
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#FFFFFF] border-t border-[#E3DFC9] shadow-lg max-w-md mx-auto sm:max-w-xl md:max-w-2xl lg:max-w-4xl pb-safe">
      <div className="flex items-center justify-around px-2 py-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          const isPrimary = (item as any).isPrimary;

          if (isPrimary) {
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className="flex flex-col items-center -mt-5 focus:outline-none group cursor-pointer"
              >
                <div className="w-13 h-13 rounded-full bg-[#0F3822] text-amber-300 flex items-center justify-center shadow-lg border-4 border-[#F8F6F0] group-hover:bg-[#165634] group-active:scale-95 transition-all">
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <span className="text-[11px] font-bold text-[#0F3822] mt-0.5">
                  {getLabel(item)}
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`flex-1 flex flex-col items-center py-1 px-1 rounded-xl transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#0F3822] font-bold'
                  : 'text-[#64748B] hover:text-[#0F3822]'
              }`}
            >
              <div className={`p-1 rounded-lg ${isActive ? 'bg-[#E8F5E9] text-[#1E834B]' : ''}`}>
                <Icon className="w-5 h-5" />
              </div>
              <span className={`text-[11px] mt-0.5 leading-tight ${isActive ? 'font-bold text-[#0F3822]' : 'font-medium'}`}>
                {getLabel(item)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
