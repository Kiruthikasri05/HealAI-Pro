import React, { useState } from 'react';
import { Layers, Plus, Minus, HelpCircle, ExternalLink } from 'lucide-react';
import { PossibleHealthPattern } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import {
  simplifyMedicalText,
  simplifyPatternTitle,
  simplifySymptomName,
} from '../../utils/patientLanguage';

interface PossiblePatternsListProps {
  patterns: PossibleHealthPattern[];
  onExplainPattern: (pattern: PossibleHealthPattern) => void;
}

export const PossiblePatternsList: React.FC<PossiblePatternsListProps> = ({
  patterns,
  onExplainPattern,
}) => {
  const { t, language } = useLanguage();
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const toggleExpand = (idx: number) => {
    setExpandedIndex(prev => (prev === idx ? null : idx));
  };

  const getBadgeStyle = (level: string) => {
    const l = level.toUpperCase();
    if (l.includes('HIGH')) {
      return 'bg-blue-50 text-blue-700 border-blue-200';
    }
    if (l.includes('MODERATE')) {
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const formatMatchLevel = (level?: string) => {
    if (!level) return t('moderateMatch');
    const l = level.toUpperCase();
    if (l.includes('HIGH')) return t('highMatch');
    if (l.includes('MODERATE')) return t('moderateMatch');
    return t('lowerMatch');
  };

  return (
    <div className="w-full bg-white rounded-2xl p-6 sm:p-7 border border-slate-200 shadow-xs flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              {t('possibleHealthPatterns')}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t('patternsSubtitle')}
            </p>
          </div>
        </div>
        <span className="self-start sm:self-auto text-[10px] font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full shrink-0">
          {t('nonDiagnosticSupport')}
        </span>
      </div>

      {/* 2-Column Responsive Grid on Desktop/Tablet, 1-Column on Mobile */}
      <div
        className={`grid gap-5 lg:gap-6 w-full ${
          patterns.length === 1 ? 'grid-cols-1 max-w-2xl' : 'grid-cols-1 md:grid-cols-2'
        }`}
      >
        {patterns.map((pattern, idx) => {
          const isExpanded = expandedIndex === idx;
          const matchBadgeText = formatMatchLevel(pattern.matchLevel);
          const patternDisplayName = simplifyPatternTitle(pattern.name, language);
          const symptomsList = (pattern.supportingSymptoms && pattern.supportingSymptoms.length > 0
            ? pattern.supportingSymptoms
            : ['Fever', 'Headache', 'Tiredness']
          ).map(s => simplifySymptomName(s, language));

          const friendlyWhy = simplifyMedicalText(
            pattern.whyIdentified ||
              `Your ${symptomsList.slice(0, 3).join(', ')} can occur with this type of illness.`,
            language
          );

          return (
            <div
              key={idx}
              className="w-full bg-slate-50/60 hover:bg-slate-50/90 transition-all rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col justify-between shadow-2xs"
            >
              {/* Main Content Area */}
              <div className="w-full flex flex-col">
                {/* 1. Pattern Title / Main Insight */}
                <h4 className="w-full max-w-none text-base sm:text-lg font-bold text-slate-900 leading-snug break-normal">
                  {patternDisplayName}
                </h4>

                {/* 2. Match Badge */}
                <div className="mt-2.5 mb-4 flex items-center">
                  <span
                    className={`inline-flex items-center text-[10px] font-extrabold px-2.5 py-1 rounded-md border tracking-wider uppercase ${getBadgeStyle(
                      pattern.matchLevel || ''
                    )}`}
                  >
                    {matchBadgeText}
                  </span>
                </div>

                {/* 3 & 4. Supporting Symptoms */}
                <div className="mb-4">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    {t('supportingSymptoms')}:
                  </span>
                  <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed break-normal">
                    {symptomsList.join(' • ')}
                  </p>
                </div>

                {/* 5 & 6. WHY Section */}
                <div className="w-full p-4 bg-white rounded-xl border border-slate-200/90 shadow-2xs mb-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                    {t('why')}
                  </span>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed break-normal w-full max-w-none">
                    "{friendlyWhy}"
                  </p>
                </div>
              </div>

              {/* Action Area: Accordion + Modal Trigger */}
              <div className="mt-auto pt-3.5 w-full">
                <button
                  type="button"
                  onClick={() => toggleExpand(idx)}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-white hover:bg-slate-100/80 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors flex items-center justify-between cursor-pointer shadow-2xs"
                >
                  <span className="flex items-center gap-2">
                    <HelpCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>{t('whyDidAiShowThis').toUpperCase()}</span>
                  </span>
                  {isExpanded ? (
                    <Minus className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  ) : (
                    <Plus className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  )}
                </button>

                {/* Smooth Expandable Content */}
                {isExpanded && (
                  <div className="mt-3 p-4 bg-white rounded-xl border border-blue-100 text-xs space-y-2.5 text-slate-700 animate-fadeIn shadow-2xs">
                    <div className="pb-2 border-b border-slate-100 text-xs font-semibold text-slate-500">
                      "{t('simpleExplanation')}"
                    </div>

                    <div>
                      <span className="font-bold text-slate-900 block text-xs">
                        {t('symptomsYouEntered')}
                      </span>
                      <p className="text-xs text-slate-700 font-medium mt-0.5 break-normal">
                        {symptomsList.join(', ')}
                      </p>
                    </div>

                    <div>
                      <span className="font-bold text-slate-900 block text-xs">
                        {t('whatAiNoticed')}
                      </span>
                      <p className="text-xs text-slate-600 leading-relaxed mt-0.5 break-normal">
                        "{t('whatAiNoticedText')}"
                      </p>
                    </div>

                    <div>
                      <span className="font-bold text-slate-900 block text-xs">
                        {t('whatAiCannotKnow')}
                      </span>
                      <p className="text-xs text-slate-600 leading-relaxed mt-0.5 break-normal">
                        "{t('whatAiCannotKnowText')}"
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex justify-end">
                      <button
                        type="button"
                        onClick={() => onExplainPattern(pattern)}
                        className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1.5 cursor-pointer py-1"
                      >
                        <span>{t('openSimpleBreakdown')}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
