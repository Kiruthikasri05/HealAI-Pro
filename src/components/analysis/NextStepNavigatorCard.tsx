import React from 'react';
import { Compass, CheckCircle2, Clock, ShieldAlert, ArrowRight } from 'lucide-react';
import { NextStepNavigator } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { getPatientFriendlyNextSteps } from '../../utils/patientLanguage';

interface NextStepNavigatorCardProps {
  nextSteps?: NextStepNavigator;
}

export const NextStepNavigatorCard: React.FC<NextStepNavigatorCardProps> = ({ nextSteps }) => {
  const { t, language } = useLanguage();
  const friendly = getPatientFriendlyNextSteps(nextSteps, language);

  const tiers = [
    {
      badge: t('nowAction'),
      badgeStyle: 'bg-blue-600 text-white',
      title: friendly.now.title,
      borderStyle: 'border-blue-200/80 bg-blue-50/40',
      icon: CheckCircle2,
      iconColor: 'text-blue-600',
      summary: friendly.now.summary,
      actionGuidance: t('restHydrateMonitor'),
    },
    {
      badge: t('nextAction'),
      badgeStyle: 'bg-amber-600 text-white',
      title: friendly.next.title,
      borderStyle: 'border-amber-200/80 bg-amber-50/40',
      icon: Clock,
      iconColor: 'text-amber-600',
      summary: friendly.next.summary,
      actionGuidance: t('consultHealthcareProfessional'),
    },
    {
      badge: t('urgentAction'),
      badgeStyle: 'bg-red-600 text-white animate-pulse',
      title: friendly.urgent.title,
      borderStyle: 'border-red-200/80 bg-red-50/40',
      icon: ShieldAlert,
      iconColor: 'text-red-600',
      summary: friendly.urgent.summary,
      actionGuidance: t('immediateEmergencyCare'),
    },
  ];

  return (
    <div className="w-full bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-xs flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              {t('nextStepNavigator')}
            </h3>
            <p className="text-[11px] text-slate-500 hidden sm:block">
              {t('nextStepSubtitle')}
            </p>
          </div>
        </div>
        <span className="text-[10px] font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full shrink-0">
          {t('actionSteps')}
        </span>
      </div>

      {/* 3 Flexible Equal-Width Tiers */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 my-1">
        {tiers.map((tier, idx) => {
          const Icon = tier.icon;
          return (
            <div
              key={idx}
              className={`p-4 sm:p-5 rounded-xl border ${tier.borderStyle} flex flex-col justify-between min-h-[160px] transition-all`}
            >
              <div>
                {/* Badge & Icon Header */}
                <div className="flex items-center justify-between mb-2.5">
                  <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-md ${tier.badgeStyle}`}>
                    {tier.badge}
                  </span>
                  <Icon className={`w-4 h-4 ${tier.iconColor}`} />
                </div>

                {/* Section Heading */}
                <h4 className="text-xs font-extrabold text-slate-900 mb-1.5 leading-snug">
                  {tier.title}
                </h4>

                {/* Short Concise Description */}
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  "{tier.summary}"
                </p>
              </div>

              {/* Action Guidance footer note */}
              <div className="mt-3 pt-2.5 border-t border-slate-200/50 flex items-center gap-1.5 text-[10px] font-bold text-slate-700">
                <ArrowRight className="w-3 h-3 shrink-0 text-slate-400" />
                <span className="truncate">{tier.actionGuidance}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact safety footer note */}
      <div className="shrink-0 p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-500 text-center">
        {t('informationalGuidanceOnly')}
      </div>
    </div>
  );
};
