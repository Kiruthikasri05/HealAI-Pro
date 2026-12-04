import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LANGUAGES } from '../utils/translations';
import { SupportedLanguage } from '../types';

interface LanguageSelectorProps {
  className?: string;
  variant?: 'pills' | 'select' | 'compact';
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  className = '',
  variant = 'select',
}) => {
  const { language, setLanguage } = useLanguage();

  if (variant === 'pills') {
    return (
      <div className={`flex items-center gap-1 bg-slate-100 p-1 rounded-full text-xs font-medium ${className}`}>
        {LANGUAGES.map(lang => (
          <button
            key={lang.code}
            type="button"
            onClick={() => setLanguage(lang.code as SupportedLanguage)}
            className={`px-2.5 py-1 rounded-full transition-all text-xs cursor-pointer ${
              language === lang.code
                ? 'bg-white shadow-xs text-slate-900 font-semibold'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {lang.nativeName}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
      <select
        value={language}
        onChange={e => setLanguage(e.target.value as SupportedLanguage)}
        aria-label="Select language"
        className="pl-7 pr-7 py-1.5 bg-slate-100 hover:bg-slate-200/80 border border-slate-200/80 rounded-full text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer appearance-none transition-colors"
      >
        {LANGUAGES.map(lang => (
          <option key={lang.code} value={lang.code} className="text-slate-800">
            {lang.nativeName}
          </option>
        ))}
      </select>
      <div className="absolute right-2.5 pointer-events-none text-slate-400 text-[10px]">
        ▼
      </div>
    </div>
  );
};
