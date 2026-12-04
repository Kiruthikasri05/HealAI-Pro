import React, { useMemo } from 'react';
import { BarChart3, CheckCircle2, AlertCircle, Shield, Award } from 'lucide-react';
import { FiveDiseaseComparisonItem } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { TRANSLATIONS } from '../../utils/translations';
import { simplifyPatternTitle, simplifySymptomName } from '../../utils/patientLanguage';

interface FiveDiseaseComparisonCardProps {
  diseaseScores: FiveDiseaseComparisonItem[];
  modelName: string;
  status: 'connected' | 'offline_rule_fallback';
  statusLabel?: string;
  statusDetail?: string;
  /** Reported symptoms the trained model cannot use for its prediction. */
  unmappedSymptoms?: string[];
}

export const FiveDiseaseComparisonCard: React.FC<FiveDiseaseComparisonCardProps> = ({
  diseaseScores = [],
  modelName,
  status,
  statusLabel,
  statusDetail,
  unmappedSymptoms = [],
}) => {
  const { t, language } = useLanguage();
  const displayModelName =
    modelName && modelName !== TRANSLATIONS.en.fiveDiseaseModelName
      ? modelName
      : t('fiveDiseaseModelName');

  const isModelConnected = status === 'connected' && diseaseScores.length > 0;
  const maxScore = Math.max(...diseaseScores.map(d => d.score), 1);

  // The ranking always follows the model score, never the order in which the
  // diseases were received.
  const rankedScores = useMemo(
    () =>
      [...diseaseScores].sort(
        (a, b) => b.score - a.score || a.rank - b.rank
      ),
    [diseaseScores]
  );

  return (
    <div className="w-full bg-white rounded-2xl p-6 sm:p-7 border border-slate-200 shadow-xs flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              {t('fiveDiseaseComparison') || 'Five-Disease Prediction Comparison'}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t('fiveDiseaseSubtitle') || 'Multi-class model score across the 5 core disease classes modeled by the system (not clinical probabilities)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
              isModelConnected
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            <Shield className="w-3 h-3" />
            <span>{isModelConnected ? (statusLabel || t('modelActive') || 'Model Active') : (t('modelNotConnected') || 'Model Offline')}</span>
          </span>
          <span
            className="text-[10px] text-slate-400 font-medium hidden md:inline"
            title={modelName}
          >
            {displayModelName}
          </span>
        </div>
      </div>

      {/* When model predictions are not connected or empty */}
      {!isModelConnected ? (
        <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center">
          <AlertCircle className="w-6 h-6 text-amber-500 mx-auto mb-2" />
          <h4 className="text-xs font-bold text-slate-800">
            {statusDetail
              ? (t('modelOutputNotUsable') ||
                'The model output is not usable for this input.')
              : (t('modelNotConnected') ||
                'Machine learning model predictions are not connected yet.')}
          </h4>
          <p className="text-[11px] text-slate-500 mt-1 max-w-md mx-auto">
            {statusDetail ||
              (t('modelNotConnectedDesc') ||
                'The trained 5-disease Random Forest classification system is required to compute multi-class prediction scores. No fake sample data is displayed.')}
          </p>
        </div>
      ) : (
        /* Five Disease Horizontal Comparison Chart */
        <div className="space-y-4">
          {rankedScores.map((item, index) => {
            const isTopMatch = index === 0 && item.score > 0;
            const barWidth = `${Math.max((item.score / maxScore) * 100, 3)}%`;
            const localizedDiseaseName = simplifyPatternTitle(item.disease, language);

            return (
              <div
                key={item.disease}
                className={`p-4 rounded-xl border transition-all ${
                  isTopMatch
                    ? 'bg-blue-50/50 border-blue-300 ring-1 ring-blue-300/40 shadow-xs'
                    : 'bg-slate-50/60 border-slate-200/90 hover:bg-slate-50'
                }`}
              >
                {/* Title & Score Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-extrabold ${
                        isTopMatch
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      #{index + 1}
                    </span>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <span>{localizedDiseaseName}</span>
                      {isTopMatch && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md">
                          <Award className="w-3 h-3 text-blue-600" />
                          <span>{t('topPredictionBadge') || 'Top ML Match'}</span>
                        </span>
                      )}
                    </h4>
                  </div>

                  {/* Actual Model Output Score */}
                  <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                    <span className="text-[11px] text-slate-400 font-medium">
                      {t('actualModelScore') || 'Model Score'}:
                    </span>
                    <span
                      className={`text-sm sm:text-base font-extrabold font-mono ${
                        isTopMatch ? 'text-blue-700' : 'text-slate-800'
                      }`}
                    >
                      {item.score}%
                    </span>
                  </div>
                </div>

                {/* Horizontal Bar Chart Progress */}
                <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden my-2">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      isTopMatch
                        ? 'bg-blue-600 shadow-sm'
                        : item.score > 20
                        ? 'bg-indigo-400'
                        : 'bg-slate-400'
                    }`}
                    style={{ width: barWidth }}
                  />
                </div>

                {/* Supporting Symptoms & Details */}
                <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-slate-500 font-medium">
                      {t('matchingSymptoms') || 'Matching Symptoms'}:
                    </span>
                    {item.matchingSymptoms.length > 0 ? (
                      item.matchingSymptoms.map((sym, sIdx) => (
                        <span
                          key={sIdx}
                          className="px-2 py-0.5 bg-white border border-slate-200 text-slate-700 rounded-md font-medium text-[10px] shadow-2xs"
                        >
                          {simplifySymptomName(sym, language)}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-400 italic">
                        {t('noMatchingSymptoms') || 'No overlapping symptoms'}
                      </span>
                    )}
                  </div>

                  <span
                    className="text-slate-400 text-[10px]"
                    title={
                      item.characteristicSymptoms && item.characteristicSymptoms.length > 0
                        ? `${t('keyFeaturesTooltip') || 'Key features measured on the training rows of this condition'}: ${item.characteristicSymptoms.join(', ')}`
                        : undefined
                    }
                  >
                    {item.matchingSymptoms.length} / {item.totalKeySymptoms} {t('keyMarkers') || 'key features'}
                  </span>
                </div>

                {item.characteristicSymptoms && item.characteristicSymptoms.length > 0 && (
                  <p className="text-[10px] text-slate-500 font-medium">
                    {t('keyFeaturesInTrainingData') || 'Key features in the training data'}: {item.characteristicSymptoms.length}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Reported symptoms that the trained model cannot use */}
      {isModelConnected && unmappedSymptoms.length > 0 && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-[11px] text-amber-900 leading-relaxed font-medium">
            {t('unsupportedSymptomsNotice') ||
              'Reported symptoms that are not part of the trained symptom set cannot directly affect this prediction:'}{' '}
            <span className="font-bold">{unmappedSymptoms.join(', ')}</span>.
          </p>
        </div>
      )}

      {/* Non-diagnostic notice footer */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1 text-slate-500">
          <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>{t('actualModelScoreNotice') || 'All values reflect actual normalized ensemble classification output without synthetic manipulation.'}</span>
        </span>
      </div>
    </div>
  );
};
