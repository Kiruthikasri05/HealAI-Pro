import React from 'react';
import { Activity, User as UserIcon, ShieldAlert, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { LANGUAGES } from '../utils/translations';
import { SupportedLanguage } from '../types';

interface HeaderProps {
  onNavigate?: (page: string) => void;
  currentPage?: string;
}

export const Header: React.FC<HeaderProps> = ({ onNavigate, currentPage }) => {
  const { user, logout, isAdmin } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  // Safely resolve the patient's name, removing any legacy "Dr." title or demo fallback
  const getPatientDisplayName = () => {
    const raw = user?.full_name?.trim();
    if (!raw || raw.toLowerCase() === 'dr. sarah connor' || raw.toLowerCase() === 'sarah connor' || raw.toLowerCase() === 'guest user') {
      return t('patient');
    }
    if (!isAdmin && /^dr\.?\s+/i.test(raw)) {
      const stripped = raw.replace(/^dr\.?\s+/i, '').trim();
      return stripped || t('patient');
    }
    return raw;
  };

  const displayName = getPatientDisplayName();
  const roleLabel = isAdmin ? t('healthcareAdmin') : t('patientRole');

  return (
    <nav className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-8 shrink-0 shadow-xs z-20">
      {/* Brand Logo */}
      <div
        className="flex items-center gap-2 cursor-pointer shrink-0"
        onClick={() => onNavigate?.('dashboard')}
      >
        <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white shadow-xs">
          <Activity className="w-5 h-5" />
        </div>
        <span className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap">
          HealAI <span className="text-blue-600">Pro</span>
        </span>
      </div>

      {/* Language Switcher & User Profile */}
      <div className="flex items-center gap-3 sm:gap-6 shrink-0">
        {/* Language Pills (Desktop / Large screen) */}
        <div className="hidden lg:flex bg-slate-100 p-1 rounded-full text-xs font-medium shrink-0">
          {LANGUAGES.map(lang => (
            <button
              key={lang.code}
              type="button"
              onClick={() => setLanguage(lang.code as SupportedLanguage)}
              className={`px-3 py-1 rounded-full transition-all text-xs cursor-pointer ${
                language === lang.code
                  ? 'bg-white shadow-xs text-slate-900 font-semibold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {lang.nativeName}
            </button>
          ))}
        </div>

        {/* Compact Language Selector (Mobile / Tablet) */}
        <div className="lg:hidden">
          <select
            value={language}
            onChange={e => setLanguage(e.target.value as SupportedLanguage)}
            aria-label="Select language"
            className="px-2.5 py-1 bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
          >
            {LANGUAGES.map(lang => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeName}
              </option>
            ))}
          </select>
        </div>

        {/* User Card */}
        <div className="flex items-center gap-3 pl-3 sm:pl-6 border-l border-slate-200">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold text-slate-900 leading-none">
              {displayName}
            </p>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5 font-medium">
              {roleLabel}
            </p>
          </div>

          <div
            onClick={() => onNavigate?.('profile')}
            className="w-9 h-9 rounded-full bg-slate-100 cursor-pointer overflow-hidden flex items-center justify-center border-2 border-white shadow-xs hover:border-blue-300 transition-colors"
          >
            <UserIcon className="w-5 h-5 text-slate-500" />
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate?.('admin')}
              className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                currentPage === 'admin'
                  ? 'bg-purple-100 text-purple-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-purple-600" />
              <span>Admin</span>
            </button>
          )}

          <button
            type="button"
            onClick={logout}
            className="p-2 text-slate-400 hover:text-red-600 hover:bg-slate-100 rounded-lg transition-colors"
            title="Log Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </nav>
  );
};
