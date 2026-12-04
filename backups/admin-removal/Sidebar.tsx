import React from 'react';
import {
  LayoutDashboard,
  Stethoscope,
  History,
  MessageSquare,
  FileText,
  User,
  ShieldAlert
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

interface SidebarProps {
  currentPage: string;
  onNavigate: (page: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentPage, onNavigate }) => {
  const { t } = useLanguage();
  const { isAdmin } = useAuth();

  const menuItems = [
    { id: 'dashboard', label: t('dashboard'), icon: LayoutDashboard },
    { id: 'analysis', label: t('newAnalysis'), icon: Stethoscope },
    { id: 'history', label: t('patientHistory'), icon: History },
    { id: 'chatbot', label: t('aiChatbot'), icon: MessageSquare },
    { id: 'reports', label: t('uploadReport'), icon: FileText },
    { id: 'profile', label: t('profile'), icon: User },
  ];

  if (isAdmin) {
    menuItems.push({ id: 'admin', label: t('adminPanel'), icon: ShieldAlert });
  }

  return (
    <aside className="w-[280px] bg-white border-r border-slate-200 p-6 flex flex-col gap-1 shrink-0 hidden md:flex">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 px-3">
        {t('mainMenu')}
      </p>

      {menuItems.map(item => {
        const Icon = item.icon;
        const isActive = currentPage === item.id;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
              isActive
                ? 'bg-blue-50 text-blue-700 font-semibold shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </aside>
  );
};
