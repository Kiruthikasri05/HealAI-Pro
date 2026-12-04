import React from 'react';
import { Clock, ArrowRight, Activity, CalendarCheck2 } from 'lucide-react';
import { TimelineItem } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { simplifyMedicalText, simplifySymptomName } from '../../utils/patientLanguage';

interface SymptomTimelineProps {
  timeline?: TimelineItem[];
  duration?: string;
  symptoms?: string[];
}

export const SymptomTimeline: React.FC<SymptomTimelineProps> = ({
  timeline,
  duration = '2 days',
  symptoms = ['Fever', 'Cough', 'Headache', 'Tiredness', 'Body pain'],
}) => {
  const { t, language } = useLanguage();
  // Check if the timeline has genuine multi-day user-reported progression
  // (e.g. "2 Days Ago", "Yesterday", "Today") or if it was an invented generic template.
  const hasUserDayProgression =
    timeline &&
    timeline.length > 1 &&
    timeline.some(t => t.timeframe.toLowerCase().includes('ago') || t.timeframe.toLowerCase().includes('yesterday'));

  // If user only provided total duration (e.g. "2 days", "3 days"), show the factual reported timeline
  const simpleReportedItems: TimelineItem[] = [
    {
      timeframe: t('symptomsReported'),
      symptoms: symptoms.map(s => simplifySymptomName(s, language)),
      notes: `${t('symptomPresenceNote')} ${duration}.`,
      phase: t('reportedTimelinePhase'),
    },
    {
      timeframe: t('today'),
      symptoms: symptoms.map(s => simplifySymptomName(s, language)),
      notes: t('activeSymptomsNote'),
      phase: t('currentStatePhase'),
    },
  ];

  const items = hasUserDayProgression
    ? timeline.map(item => ({
        ...item,
        symptoms: item.symptoms.map(s => simplifySymptomName(s, language)),
        notes: simplifyMedicalText(item.notes, language),
      }))
    : simpleReportedItems;

  return (
    <div className="w-full bg-white rounded-2xl p-6 sm:p-7 border border-slate-200 shadow-xs flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              {t('symptomProgressionTimeline')}
            </h3>
            <p className="text-[11px] text-slate-500">
              {t('timelineSubtitle')}
            </p>
          </div>
        </div>
        <span className="text-[10px] font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full shrink-0 flex items-center gap-1.5">
          <CalendarCheck2 className="w-3 h-3 text-blue-600" />
          <span>{t('duration')}: {duration}</span>
        </span>
      </div>

      {/* Timeline Cards */}
      <div className={`grid grid-cols-1 ${items.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'} gap-4 relative`}>
        {items.map((item, idx) => {
          const isCurrent = idx === items.length - 1;
          const hasNext = idx < items.length - 1;

          return (
            <div
              key={idx}
              className={`p-5 rounded-xl border flex flex-col justify-between min-h-[220px] max-h-[280px] relative transition-all ${
                isCurrent
                  ? 'bg-blue-50/50 border-blue-200 ring-1 ring-blue-300/40 shadow-xs'
                  : 'bg-slate-50/60 border-slate-200/80 hover:bg-slate-50'
              }`}
            >
              {/* Card Content */}
              <div>
                {/* Timeframe & Phase */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-md ${
                      isCurrent ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-800'
                    }`}
                  >
                    {item.timeframe}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                    {item.phase}
                  </span>
                </div>

                {/* Symptom chips */}
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {item.symptoms.map((sym, sIdx) => (
                    <span
                      key={sIdx}
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg ${
                        isCurrent
                          ? 'bg-blue-100 text-blue-900 border border-blue-200'
                          : 'bg-white text-slate-700 border border-slate-200 shadow-2xs'
                      }`}
                    >
                      {sym}
                    </span>
                  ))}
                </div>

                {/* Concise plain English note */}
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.notes}
                </p>
              </div>

              {/* Status footer inside card */}
              <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-[10px] text-slate-500">
                {isCurrent ? (
                  <span className="inline-flex items-center gap-1 font-bold text-blue-700">
                    <Activity className="w-3 h-3 animate-pulse" />
                    {t('currentAssessment')}
                  </span>
                ) : (
                  <span className="font-medium text-slate-600">{t('reportedRecord')}</span>
                )}
                <span className="text-slate-400">
                  {language === 'ta' ? `படி ${idx + 1} / ${items.length}` : `Step ${idx + 1} of ${items.length}`}
                </span>
              </div>

              {/* Arrow indicator between cards on desktop */}
              {hasNext && (
                <div className="hidden md:flex absolute -right-3.5 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white border border-slate-200 shadow-xs items-center justify-center text-slate-400">
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
