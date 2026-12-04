import React from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const DisclaimerBanner: React.FC = () => {
  const { t } = useLanguage();

  return (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs flex items-center justify-between shadow-xs">
      <div className="flex items-center gap-2 max-w-5xl">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
        <p className="leading-tight">
          <span className="font-bold">{t('medicalDisclaimer')}</span> {t('disclaimerText')}
        </p>
      </div>
      <div className="hidden md:flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 shrink-0">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
        <span>{t('secureDataArchitecture')}</span>
      </div>
    </div>
  );
};
