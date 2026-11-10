import React from 'react';
import { Language } from '../../types';
import { Home, PlusCircle, Search, Bell, Shield } from 'lucide-react';

interface BottomNavProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  lang: Language;
  currentRole: 'resident' | 'staff';
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onTabChange,
  lang,
  currentRole
}) => {
  const isResident = currentRole === 'resident';

  const residentNavItems = [
    { id: 'home', labelMr: 'मुख्य पृष्ठ', labelHi: 'मुख्य पृष्ठ', labelEn: 'Home', icon: Home },
    { id: 'new', labelMr: 'तक्रार नोंदवा', labelHi: 'शिकायत दर्ज', labelEn: 'Report', icon: PlusCircle, isPrimary: true },
    { id: 'track', labelMr: 'तक्रार स्थिती', labelHi: 'स्थिति', labelEn: 'Track', icon: Search },
    { id: 'announcements', labelMr: 'सूचना व संपर्क', labelHi: 'सूचना व संपर्क', labelEn: 'Notice/Help', icon: Bell }
  ];

  const staffNavItems = [
    { id: 'staff_dashboard', labelMr: 'डॅशबोर्ड', labelHi: 'डैशबोर्ड', labelEn: 'Dashboard', icon: Home },
    { id: 'staff_announcements', labelMr: 'सूचना व्यवस्थापन', labelHi: 'सूचना प्रबंधन', labelEn: 'Notices', icon: Bell },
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
                className="flex flex-col items-center -mt-5 focus:outline-none group"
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
              className={`flex-1 flex flex-col items-center py-1 px-1 rounded-xl transition-colors ${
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
