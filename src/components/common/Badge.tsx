import React from 'react';
import { ComplaintStatus, PriorityLevel, Language } from '../../types';
import { translations } from '../../i18n/translations';

interface BadgeProps {
  type: 'status' | 'priority' | 'category';
  value: string;
  lang: Language;
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({ type, value, lang, size = 'sm' }) => {
  const t = translations[lang];

  if (type === 'status') {
    const status = value as ComplaintStatus;
    const config = {
      submitted: {
        bg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        dot: 'bg-emerald-500',
        label: t.timelineSteps.submitted
      },
      under_review: {
        bg: 'bg-amber-50 text-amber-800 border-amber-200',
        dot: 'bg-amber-500',
        label: t.timelineSteps.reviewed
      },
      in_progress: {
        bg: 'bg-blue-50 text-blue-800 border-blue-200',
        dot: 'bg-blue-500 animate-pulse',
        label: t.timelineSteps.in_progress
      },
      resolved: {
        bg: 'bg-green-100 text-green-900 border-green-300',
        dot: 'bg-green-600',
        label: t.timelineSteps.resolved
      }
    }[status] || {
      bg: 'bg-gray-100 text-gray-800 border-gray-200',
      dot: 'bg-gray-400',
      label: status
    };

    return (
      <span className={`inline-flex items-center gap-1.5 font-medium rounded-full border ${config.bg} ${
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm'
      }`}>
        <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
        {config.label}
      </span>
    );
  }

  if (type === 'priority') {
    const priority = value as PriorityLevel;
    const config = {
      normal: {
        bg: 'bg-slate-100 text-slate-700 border-slate-200',
        dot: 'bg-emerald-500',
        label: t.priorities.normal
      },
      high: {
        bg: 'bg-amber-100 text-amber-900 border-amber-300 font-semibold',
        dot: 'bg-amber-500',
        label: t.priorities.high
      },
      urgent: {
        bg: 'bg-red-100 text-red-900 border-red-300 font-bold',
        dot: 'bg-red-500 animate-ping',
        label: t.priorities.urgent
      }
    }[priority] || {
      bg: 'bg-gray-100 text-gray-700 border-gray-200',
      dot: 'bg-gray-400',
      label: priority
    };

    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full border ${config.bg} ${
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'
      }`}>
        <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
        {config.label}
      </span>
    );
  }

  // Category
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-[#F1EFEA] text-[#0F3822] border border-[#E3DFC9]">
      {t.categories[value as keyof typeof t.categories] || value}
    </span>
  );
};
