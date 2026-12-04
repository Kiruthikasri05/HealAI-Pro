import React from 'react';
import { X, Info, CheckCircle2, AlertCircle, ShieldAlert } from 'lucide-react';
import { ConfidenceInfo } from '../../types';
import { useLanguage } from '../../context/LanguageContext';

interface ConfidenceModalProps {
  confidence?: ConfidenceInfo;
  onClose: () => void;
}

export const ConfidenceModal: React.FC<ConfidenceModalProps> = ({
  confidence,
  onClose,
}) => {
  const { t } = useLanguage();
  const level = confidence?.level || 'Moderate';
  const score = confidence?.score || 75;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="p-5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/30 border border-blue-400/40 flex items-center justify-center">
              <Info className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight">
                {t('assessmentConfidence')}: {level} ({score}%)
              </h3>
              <p className="text-[11px] text-slate-400">
                {t('understandingConfidence')}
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

        {/* Modal Body */}
        <div className="p-6 space-y-4 text-xs">
          {/* Main definition box */}
          <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-blue-950 leading-relaxed font-medium">
            <p>
              {t('confidenceDefinition')}
            </p>
          </div>

          {/* Factors contributing */}
          <div className="space-y-2">
            <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
              {t('whatDeterminesConfidence')}
            </h4>
            <div className="space-y-1.5 text-slate-600">
              <div className="flex items-start gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200/70">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>{t('confidenceInfoProvided')}</strong> {t('confidenceInfoProvidedDesc')}
                </span>
              </div>
              <div className="flex items-start gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200/70">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>{t('confidenceOverlapping')}</strong> {t('confidenceOverlappingDesc')}
                </span>
              </div>
              <div className="flex items-start gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200/70">
                <ShieldAlert className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>{t('confidenceInformational')}</strong> {t('confidenceInformationalDesc')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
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
