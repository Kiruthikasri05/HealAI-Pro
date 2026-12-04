import React from 'react';
import { useLanguage } from '../context/LanguageContext';

export const Footer: React.FC = () => {
  const { t } = useLanguage();

  return (
    <footer className="mt-auto pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 font-medium uppercase tracking-wider px-6 py-4 bg-white shrink-0 gap-2">
      <p>{t('poweredBy')}</p>
      <p className="text-red-600 font-bold">
        {t('nonDiagnosticFooter')}
      </p>
    </footer>
  );
};
