import React, { useState } from 'react';
import { HelpCircle, Sparkles, Check, Loader2, ArrowRight } from 'lucide-react';
import { FollowUpQuestion } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { simplifyQuestionText, simplifyMedicalText } from '../../utils/patientLanguage';

interface FollowUpQuestionsCardProps {
  questions: FollowUpQuestion[];
  existingAnswers?: Record<string, string>;
  onSubmitAnswers: (answers: Record<string, string>) => Promise<void>;
  isUpdating: boolean;
  insightUpdated?: boolean;
}

export const FollowUpQuestionsCard: React.FC<FollowUpQuestionsCardProps> = ({
  questions,
  existingAnswers = {},
  onSubmitAnswers,
  isUpdating,
  insightUpdated,
}) => {
  const { t, language } = useLanguage();
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>(existingAnswers);

  const handleSelect = (questionText: string, option: string) => {
    setSelectedAnswers(prev => ({
      ...prev,
      [questionText]: option,
    }));
  };

  const hasAnsweredAny = Object.keys(selectedAnswers).length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAnsweredAny) return;
    await onSubmitAnswers(selectedAnswers);
  };

  return (
    <div className="w-full bg-white rounded-2xl p-6 sm:p-7 border border-slate-200 shadow-xs flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <HelpCircle className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              {t('improveYourInsight')}
            </h3>
            <p className="text-[11px] text-slate-500">
              {t('improveSubtitle')}
            </p>
          </div>
        </div>
        {insightUpdated && (
          <span className="text-[10px] font-bold px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full flex items-center gap-1 shrink-0">
            <Check className="w-3 h-3" />
            <span>{t('refinedWithAnswers')}</span>
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* 2 Columns on Desktop, 1 Column on Mobile */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {questions.map((q, idx) => {
            const displayQuestion = simplifyQuestionText(q.question, language);
            return (
              <div
                key={q.id || idx}
                className="p-4 rounded-xl bg-slate-50/60 border border-slate-200 flex flex-col justify-between"
              >
                <p className="text-xs font-bold text-slate-800 mb-3 leading-snug">
                  {idx + 1}. {displayQuestion}
                </p>

                {/* Compact answer buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, optIdx) => {
                    const cleanOpt = simplifyMedicalText(opt, language);
                    const isSelected = selectedAnswers[q.question] === opt || selectedAnswers[displayQuestion] === opt;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => handleSelect(displayQuestion, cleanOpt)}
                        className={`p-2.5 rounded-lg text-xs font-medium text-left transition-all border flex items-center justify-between cursor-pointer ${
                          isSelected
                            ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100/80 hover:border-slate-300'
                        }`}
                      >
                        <span className="truncate">{cleanOpt}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-white shrink-0 ml-1.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Action button row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <p className="text-[11px] text-slate-500 italic">
            {Object.keys(selectedAnswers).length} / {questions.length} {language === 'ta' ? 'கேள்விகளுக்கு பதிலளிக்கப்பட்டது' : 'questions answered'}
          </p>
          <button
            type="submit"
            disabled={!hasAnsweredAny || isUpdating}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-200 flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            {isUpdating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t('updatingInsight')}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{t('submitAnswers')}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
