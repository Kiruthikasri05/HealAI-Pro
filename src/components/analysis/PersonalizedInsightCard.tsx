import React from 'react';
import { Sparkles, Info, CheckCircle, AlertCircle, Cpu, ShieldAlert } from 'lucide-react';
import { HealthInsight, ConfidenceInfo, MLPredictionSystem } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { TRANSLATIONS } from '../../utils/translations';
import { formatHealthInsightSections, simplifyPatternTitle, simplifyMedicalText } from '../../utils/patientLanguage';

interface PersonalizedInsightCardProps {
  insight?: HealthInsight;
  confidence?: ConfidenceInfo;
  onOpenConfidenceInfo: () => void;
  insightUpdated?: boolean;
  updateReason?: string;
  reportedSymptoms?: string[];
  duration?: string;
  mlPredictionSystem?: MLPredictionSystem;
}

export const PersonalizedInsightCard: React.FC<PersonalizedInsightCardProps> = ({
  insight,
  confidence,
  onOpenConfidenceInfo,
  insightUpdated,
  updateReason,
  reportedSymptoms = ['Fever', 'Cough', 'Headache', 'Tiredness', 'Body pain'],
  duration = '2 days',
  mlPredictionSystem,
}) => {
  const { t, language } = useLanguage();
  const matchLevel = insight?.patternMatchLevel || 'High';
  const confidenceLevel = confidence?.level || 'Moderate';
  const confidenceScore = confidence?.score || 75;

  // The trained model only provides a condition when its output is usable for
  // this input. Only then is the model condition used as the headline and as
  // the basis of the "what this may mean" explanation, so the health insight
  // cannot describe a different condition than the machine learning block.
  const modelCondition =
    mlPredictionSystem?.status === 'connected' &&
    mlPredictionSystem?.predictedCondition &&
    (mlPredictionSystem?.fiveDiseaseScores?.length ?? 0) > 0
      ? mlPredictionSystem.predictedCondition
      : undefined;

  const sections = formatHealthInsightSections(
    reportedSymptoms,
    insight?.title,
    duration,
    insight?.summary,
    language,
    modelCondition
  );

  const getMatchBadgeStyle = (level: string) => {
    switch (level.toLowerCase()) {
      case 'high':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'moderate':
        return 'bg-indigo-100 text-indigo-800 border-indigo-200';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  const getMatchLevelTranslated = (level: string) => {
    switch (level.toLowerCase()) {
      case 'high':
        return t('highMatch');
      case 'moderate':
        return t('moderateMatch');
      default:
        return t('lowerMatch');
    }
  };

  const predictedConditionName = simplifyPatternTitle(
    mlPredictionSystem?.predictedCondition || sections.mainMessage,
    language
  );

  const modelScore = mlPredictionSystem?.modelScore ?? confidenceScore;
  const technicalModelName = mlPredictionSystem?.modelName;
  const modelName =
    technicalModelName && technicalModelName !== TRANSLATIONS.en.fiveDiseaseModelName
      ? technicalModelName
      : t('fiveDiseaseModelName');
  const mlExplanation = simplifyMedicalText(
    mlPredictionSystem?.shortExplanation ||
    'The Random Forest ensemble model compared the reported symptoms with the 5 core disease classes it was trained on and produced a model score for each.',
    language
  );

  const isModelConnected =
    mlPredictionSystem?.status === 'connected' &&
    (mlPredictionSystem?.fiveDiseaseScores?.length ?? 0) > 0;

  // When the trained model could not be applied to the reported input, the
  // server states the real reason. It is used instead of the generic
  // "not connected" wording so the report does not blame a missing
  // integration for an input the model cannot use.
  const modelStatusLabel = mlPredictionSystem?.statusLabel;
  const modelStatusDetail = mlPredictionSystem?.statusDetail;

  return (
    <div className="w-full bg-white rounded-2xl p-6 sm:px-7 sm:py-6 border border-blue-100/80 shadow-xs relative overflow-hidden flex flex-col gap-5">
      {/* Subtle decorative aura */}
      <div className="absolute top-0 right-0 w-80 h-full bg-linear-to-l from-blue-50/50 via-indigo-50/20 to-transparent pointer-events-none" />

      {/* Top Header & Badges Row */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-blue-700">
              {t('yourHealthInsight')}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
            {sections.mainMessage}
          </h2>
        </div>

        {/* Badges */}
        <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-2 shrink-0">
          <div
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${getMatchBadgeStyle(
              matchLevel
            )} flex items-center gap-2 whitespace-nowrap shadow-2xs`}
            title="Pattern match indicates symptom overlap with this health pattern."
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>{t('aiPatternMatch')}: {getMatchLevelTranslated(matchLevel)}</span>
          </div>

          <button
            type="button"
            onClick={onOpenConfidenceInfo}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 transition-colors flex items-center gap-2 whitespace-nowrap shadow-2xs cursor-pointer"
            title="Click to learn what this confidence score means"
          >
            <span>{t('assessmentConfidence')}: {confidenceScore}%</span>
            <Info className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* PROMINENT SECTION: MACHINE LEARNING PREDICTION (REQ 1 & 4) */}
      {/* ========================================================= */}
      <div className="relative z-10 p-5 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm border border-slate-800">
        <div className="space-y-1.5 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Cpu className="w-4 h-4 text-blue-400" />
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-400">
              {t('machineLearningPrediction') || 'Machine Learning Prediction'}
            </span>
            <span
              className="px-2 py-0.5 rounded-md text-[9px] font-bold bg-blue-500/20 text-blue-300 border border-blue-400/30"
              title={technicalModelName || modelName}
            >
              {modelName}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[9px] font-bold border ${
                isModelConnected
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                  : 'bg-amber-500/20 text-amber-300 border-amber-400/30'
              }`}
            >
              {isModelConnected
                ? (t('modelActive') || 'Model Active')
                : (modelStatusLabel || t('modelNotConnected') || 'Machine Learning Model Not Connected')}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-xs text-slate-400 font-medium">
              {t('predictedCondition') || 'Predicted Condition'}:
            </span>
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
              {isModelConnected
                ? predictedConditionName
                : (modelStatusLabel || t('modelNotConnected') || 'Machine Learning Model Not Connected')}
            </h3>
          </div>

          <p className="text-[11px] text-slate-300 leading-relaxed max-w-2xl font-normal">
            {isModelConnected
              ? mlExplanation
              : (modelStatusDetail ||
                t('modelNotConnectedDesc') ||
                'The trained five-disease Random Forest machine learning model integration is required to compute empirical prediction probabilities. No simulated scores are displayed.')}
          </p>

          <div className="flex items-center gap-1.5 text-amber-300 text-[10px] font-medium pt-1">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>{t('notConfirmedDiagnosisNotice') || 'Clear note: This is not a confirmed medical diagnosis.'}</span>
          </div>
        </div>

        <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center border-t sm:border-t-0 sm:border-l border-slate-800 pt-3 sm:pt-0 sm:pl-5 shrink-0 gap-1 min-w-[130px]">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
            {t('actualModelScore') || 'Model Score'}
          </span>
          {isModelConnected ? (
            <span className="text-2xl sm:text-3xl font-extrabold text-blue-400 font-mono">
              {modelScore}%
            </span>
          ) : (
            <span className="text-xs font-bold text-amber-300 bg-amber-500/20 px-2.5 py-1 rounded-md border border-amber-400/30">
              {t('unavailable') || 'Unavailable'}
            </span>
          )}
          <span className="text-[9px] text-slate-400 text-right">
            {isModelConnected
              ? (t('fiveDiseaseSystemActive') || '5-Disease Ensemble Inference')
              : (modelStatusLabel || t('integrationRequired') || 'Integration Required')}
          </span>
        </div>
      </div>

      {/* AI Pattern Match simple explanation strip */}
      <div className="relative z-10 p-2.5 rounded-xl bg-blue-50/60 border border-blue-100 text-xs text-blue-900 flex items-start gap-2">
        <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="font-bold">{t('aboutPatternMatch')}:</strong> {getMatchLevelTranslated(matchLevel)} {t('patternMatchExplanation')}
        </p>
      </div>

      {/* Main 3 User-Friendly Content Blocks */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {/* WHAT YOU REPORTED */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 block mb-2">
              {t('whatYouReported')}
            </span>
            <p className="text-slate-600 mb-2 font-medium">{t('youReported')}</p>
            <ul className="space-y-1 text-slate-800 font-semibold">
              {sections.reportedSymptoms.map((sym, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                  <span>{sym}</span>
                </li>
              ))}
            </ul>
          </div>
          {duration && (
            <p className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-200/80">
              {t('durationNoted')} <strong className="text-slate-700">{duration}</strong>
            </p>
          )}
        </div>

        {/* WHAT THIS MAY MEAN */}
        <div className="p-4 rounded-xl bg-blue-50/40 border border-blue-100/90 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-900 block mb-2">
              {t('whatThisMayMean')}
            </span>
            <p className="text-slate-700 leading-relaxed font-normal">
              {sections.whatThisMayMean}
            </p>
          </div>
          <div className="mt-3 pt-2 border-t border-blue-100 flex items-center gap-1.5 text-blue-800 font-semibold text-[11px]">
            <CheckCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>{t('aiComparedSymptoms')}</span>
          </div>
        </div>
      </div>

      {/* IMPORTANT NOTICE & REFINEMENT BANNER */}
      <div className="relative z-10 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-amber-900 bg-amber-50/80 px-3.5 py-2 rounded-xl border border-amber-200 flex-1">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <p className="text-[11px] font-medium leading-tight">
            <strong className="font-bold">{t('importantNotice')}:</strong> {sections.importantNotice}
          </p>
        </div>

        {insightUpdated && (
          <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold shrink-0 text-[11px]">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>{t('refinedWithAnswers')}</span>
          </div>
        )}
      </div>
    </div>
  );
};
