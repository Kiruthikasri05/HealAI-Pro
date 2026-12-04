import React from 'react';
import { X, Sparkles, AlertCircle, ShieldAlert, CheckCircle2, HelpCircle, FileText } from 'lucide-react';
import { PossibleHealthPattern } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import {
  simplifyMedicalText,
  simplifyPatternTitle,
  simplifySymptomName,
} from '../../utils/patientLanguage';

interface ExplainResultModalProps {
  pattern: PossibleHealthPattern | null;
  onClose: () => void;
}

export const ExplainResultModal: React.FC<ExplainResultModalProps> = ({
  pattern,
  onClose,
}) => {
  const { t, language } = useLanguage();
  if (!pattern) return null;

  const details = pattern.explanationDetails;
  const patternName = simplifyPatternTitle(pattern.name, language);
  const symptoms = details.symptomsConsidered.map(s => simplifySymptomName(s, language));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/30 border border-blue-400/40 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight">
                {t('whyDidAiShowThis').toUpperCase()} — {patternName}
              </h3>
              <p className="text-[11px] text-slate-400">
                {t('simpleExplanation')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs">
          {/* 1. Symptoms & Duration Considered */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-2 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
              <span>1. {t('symptomsYouEntered')} & {t('duration')}</span>
            </h4>
            <div className="space-y-1.5 text-slate-700">
              <p>
                <strong className="text-slate-900">{t('symptomsYouEntered')}</strong>{' '}
                {symptoms.join(', ')}
              </p>
              <p>
                <strong className="text-slate-900">{t('durationNoted')}</strong>{' '}
                {details.durationConsidered}
              </p>
            </div>
          </div>

          {/* 2. Important Supporting Features */}
          <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200/80">
            <h4 className="font-bold text-blue-900 uppercase tracking-wider text-[11px] mb-1.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              <span>2. {t('whatAiNoticed')}</span>
            </h4>
            <p className="text-slate-700 leading-relaxed font-normal">
              {simplifyMedicalText(
                details.importantFeatures ||
                  'Several of your symptoms are commonly seen together in this health pattern.',
                language
              )}
            </p>
          </div>

          {/* 3. Features Missing or Unknown */}
          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/80">
            <h4 className="font-bold text-amber-900 uppercase tracking-wider text-[11px] mb-1.5 flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
              <span>3. {t('whatAiCannotKnow')}</span>
            </h4>
            <p className="text-slate-700 leading-relaxed font-normal">
              {simplifyMedicalText(
                details.missingFeatures ||
                  'Symptoms alone cannot confirm the exact cause. A healthcare professional may need more information, physical examination, or tests.',
                language
              )}
            </p>
          </div>

          {/* 4. Why Multiple Conditions May Overlap */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-1.5 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-indigo-600" />
              <span>{t('whyDifferentIllnessesShare')}</span>
            </h4>
            <p className="text-slate-700 leading-relaxed font-normal">
              {simplifyMedicalText(
                details.overlapReason ||
                  'Common illnesses like colds, viral infections, or flu trigger similar body responses, causing overlapping symptoms like fever, tiredness, and aches.',
                language
              )}
            </p>
          </div>

          {/* 5. Why the Result is NOT a Diagnosis */}
          <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200">
            <h4 className="font-bold text-rose-900 uppercase tracking-wider text-[11px] mb-1.5 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
              <span>{t('whyNotMedicalDiagnosis')}</span>
            </h4>
            <p className="text-rose-800 leading-relaxed font-normal">
              {simplifyMedicalText(
                details.whyNotDiagnosis ||
                  'This is an AI-generated health assessment for information only. Only a qualified healthcare provider can give a medical diagnosis.',
                language
              )}
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 italic">
            {t('educationalDecisionSupport')}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {t('close')}
          </button>
        </div>
      </div>
    </div>
  );
};
