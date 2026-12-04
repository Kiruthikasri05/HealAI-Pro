import React from 'react';
import { ShieldCheck, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { SafetyCheck } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { getPatientFriendlySafetyCheck } from '../../utils/patientLanguage';

interface SafetyCheckCardProps {
  safetyCheck?: SafetyCheck;
}

export const SafetyCheckCard: React.FC<SafetyCheckCardProps> = ({ safetyCheck }) => {
  const { t, language } = useLanguage();
  const isEmergency = safetyCheck?.hasEmergencySigns || false;
  const friendly = getPatientFriendlySafetyCheck(
    isEmergency,
    safetyCheck?.flaggedItems || [],
    safetyCheck?.statusMessage,
    safetyCheck?.guidance,
    language
  );

  return (
    <div
      className={`w-full rounded-2xl p-5 sm:px-6 sm:py-5 border transition-all ${
        friendly.isEmergency
          ? 'bg-red-50 border-2 border-red-300 text-red-950 shadow-sm'
          : 'bg-emerald-50/60 border-emerald-200/80 text-emerald-950 shadow-xs'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Large safety icon */}
        <div
          className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs ${
            friendly.isEmergency ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
          }`}
        >
          {friendly.isEmergency ? <ShieldAlert className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
        </div>

        {/* Center: Message & Supporting explanation */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`text-[10px] font-extrabold uppercase tracking-widest ${
                friendly.isEmergency ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {t('safetyCheck')}
            </span>
          </div>

          {friendly.isEmergency ? (
            <>
              <h3 className="text-lg sm:text-xl font-extrabold text-red-800 mt-1 leading-snug">
                {t('safetyAlert')}
              </h3>
              <p className="text-sm font-semibold text-red-900 mt-1.5 leading-relaxed">
                {friendly.statusMessage}
              </p>
              <p className="text-sm text-red-800 mt-1 leading-relaxed">
                {t('safetyAlertGuidance')}
              </p>
            </>
          ) : (
            <>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 mt-0.5 leading-snug">
                {friendly.statusMessage}
              </h3>
              <p className="text-xs mt-1 leading-relaxed text-slate-600">
                {t('safetyPassGuidance')}
              </p>
            </>
          )}

          {friendly.isEmergency && friendly.flaggedItems && friendly.flaggedItems.length > 0 && (
            <div className="mt-3 p-3.5 bg-white rounded-xl border border-red-300 text-red-900">
              <span className="text-sm font-bold">{t('flaggedWarningSigns')}</span>
              <ul className="list-disc list-inside mt-1.5 space-y-1 text-sm font-medium leading-relaxed">
                {friendly.flaggedItems.map((flag, idx) => (
                  <li key={idx}>{flag}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right: Status badge */}
        <div className="shrink-0 self-start sm:self-center">
          <span
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1.5 whitespace-nowrap shadow-2xs ${
              friendly.isEmergency
                ? 'bg-red-100 text-red-800 border-red-300'
                : 'bg-emerald-100 text-emerald-800 border-emerald-300'
            }`}
          >
            {friendly.isEmergency ? (
              <>
                <ShieldAlert className="w-3.5 h-3.5 text-red-600" />
                <span>{t('urgentAttentionNeeded')}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{t('noEmergencySigns')}</span>
              </>
            )}
          </span>
        </div>
      </div>
    </div>
  );
};
