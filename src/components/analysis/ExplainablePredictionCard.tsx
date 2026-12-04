import React from 'react';
import { HelpCircle, TrendingUp, TrendingDown, Minus, Info, Sparkles, AlertCircle } from 'lucide-react';
import { FeatureAttributionItem } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { simplifySymptomName, simplifyPatternTitle, simplifyMedicalText } from '../../utils/patientLanguage';

interface ExplainablePredictionCardProps {
  predictedCondition: string;
  modelScore: number;
  reportedSymptoms: string[];
  featureAttributions: FeatureAttributionItem[];
  hasAttributionMethod: boolean;
  evidenceNote?: string;
  /** False when the trained model could not produce a prediction for this input. */
  modelApplied?: boolean;
  /** Reason why the trained model could not be applied. */
  statusDetail?: string;
}

export const ExplainablePredictionCard: React.FC<ExplainablePredictionCardProps> = ({
  predictedCondition,
  modelScore,
  reportedSymptoms = [],
  featureAttributions = [],
  hasAttributionMethod,
  evidenceNote,
  modelApplied = true,
  statusDetail,
}) => {
  const { t, language } = useLanguage();

  const localizedCondition = simplifyPatternTitle(predictedCondition, language);

  return (
    <div className="w-full bg-white rounded-2xl p-6 sm:p-7 border border-slate-200 shadow-xs flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <HelpCircle className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              {modelApplied
                ? (t('whyDidModelPredict') || 'Why Did the Model Make This Prediction?')
                : (t('modelOutputNotUsable') || 'The model output is not usable for this input')}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {modelApplied
                ? (t('explainableAttributionSubtitle') || 'Symptom contribution weights and feature attribution for the top predicted disease')
                : (statusDetail ||
                  (t('noModelPredictionShown') ||
                    'No machine learning prediction or probability is shown for this report.'))}
            </p>
          </div>
        </div>

        {modelApplied && (
          <span className="self-start sm:self-auto px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-full text-[10px] font-bold">
            {t('featureAttributionMethod') || 'Normalized Symptom Attribution'}
          </span>
        )}
      </div>

      {modelApplied ? (
        <>
          {/* Primary Target Reference */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
                {t('analyzedCondition') || 'Analyzed Target Condition'}
              </span>
              <p className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">
                {localizedCondition}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-500">{t('totalConfidenceScore') || 'Model Score'}:</span>
              <span className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg font-mono font-bold text-indigo-700 text-xs shadow-2xs">
                {modelScore}%
              </span>
            </div>
          </div>
        </>
      ) : (
        /* The trained model produced no prediction for this input, so no
           attribution is shown instead of an invented one. */
        <div className="p-5 bg-amber-50 border border-amber-200 rounded-xl">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-xs mb-2">
            <AlertCircle className="w-4 h-4 text-amber-600" />
            <span>{t('symptomsReported') || 'Reported Symptoms'}</span>
          </div>
          <div className="flex flex-wrap gap-2 mb-3">
            {reportedSymptoms.map((sym, idx) => (
              <span
                key={idx}
                className="px-2.5 py-1 bg-white border border-amber-200 rounded-lg text-xs font-medium text-slate-700 shadow-2xs"
              >
                {simplifySymptomName(sym, language)}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-amber-900 italic">
            {t('noModelPredictionShown') ||
              'No machine learning prediction or probability is shown for this report.'}
          </p>
        </div>
      )}

      {/* Evidence note: what the model score is actually based on */}
      {modelApplied && evidenceNote && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-[11px] text-amber-900 leading-relaxed font-medium">
            {evidenceNote}
          </p>
        </div>
      )}

      {/* If feature attribution is not implemented or unavailable */}
      {modelApplied && (
        !hasAttributionMethod || featureAttributions.length === 0 ? (
        <div className="p-5 bg-slate-50 rounded-xl border border-slate-200">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-xs mb-2">
            <Info className="w-4 h-4 text-blue-600" />
            <span>{t('symptomsReported') || 'Reported Symptoms'}</span>
          </div>
          <div className="flex flex-wrap gap-2 mb-3">
            {reportedSymptoms.map((sym, idx) => (
              <span
                key={idx}
                className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 shadow-2xs"
              >
                {simplifySymptomName(sym, language)}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 italic">
            {t('detailedAttributionUnavailable') || 'Detailed feature attribution is not available for this symptom set.'}
          </p>
        </div>
      ) : (
        /* Symptom-Contribution Feature Attribution Breakdown */
        <div className="space-y-3">
          <p className="text-[11px] text-slate-600 font-medium leading-relaxed">
            {t('symptomInfluenceIntro') || 'Each reported symptom contributed a calculated weight toward the machine learning model’s classification decision:'}
          </p>

          <div className="grid grid-cols-1 gap-3">
            {featureAttributions.map((item, idx) => {
              const localizedSymptom = simplifySymptomName(item.symptom, language);
              const localizedExplanation = simplifyMedicalText(item.explanation, language);
              const isNotMeasurable =
                item.impact === 'not_measurable' || item.measurable === false;
              const isPositive = item.contributionWeight > 0;
              const isNegative = item.contributionWeight < 0;
              const prevalencePercent =
                typeof item.trainingPrevalence === 'number'
                  ? Math.round(item.trainingPrevalence * 1000) / 10
                  : null;

              return (
                <div
                  key={idx}
                  className="p-3.5 bg-slate-50/70 hover:bg-slate-50 transition-colors rounded-xl border border-slate-200 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isNotMeasurable ? 'bg-slate-300' : 'bg-blue-600'
                        }`}
                      />
                      <h4 className="text-xs font-bold text-slate-900">
                        {localizedSymptom}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isNotMeasurable ? (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-dashed border-slate-300"
                          title={t('notMeasurableHint') || 'The model output does not change when this symptom is removed, so no influence can be measured.'}
                        >
                          <Minus className="w-3 h-3 text-slate-400" />
                          <span>{t('notMeasurable') || 'Not measurable'}</span>
                        </span>
                      ) : isPositive ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                          <TrendingUp className="w-3 h-3 text-emerald-600" />
                          <span>+{item.contributionWeight}%</span>
                        </span>
                      ) : isNegative ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-rose-100 text-rose-800">
                          <TrendingDown className="w-3 h-3 text-rose-600" />
                          <span>{item.contributionWeight}%</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                          <Minus className="w-3 h-3 text-slate-400" />
                          <span>{t('neutralInfluence') || 'Neutral (0%)'}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-600 leading-relaxed font-normal">
                    {localizedExplanation}
                  </p>

                  {prevalencePercent !== null && (
                    <p className="text-[10px] text-slate-500 font-medium">
                      {t('trainingPrevalence') || 'Prevalence in the training data of the modeled conditions'}: {prevalencePercent}%
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        )
      )}

      {/* Explanatory Footer */}
      {modelApplied && (
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>{t('explainabilityDisclaimer') || 'Feature attribution reflects mathematical influence on model output, not clinical causation.'}</span>
          </span>
        </div>
      )}
    </div>
  );
};
