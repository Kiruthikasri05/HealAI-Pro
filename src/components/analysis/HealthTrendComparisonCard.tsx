import React from 'react';
import { TrendingUp, Clock, Plus, Minus, Info } from 'lucide-react';
import { HealthTrendComparison } from '../../types';

interface HealthTrendComparisonCardProps {
  comparison?: HealthTrendComparison;
}

export const HealthTrendComparisonCard: React.FC<HealthTrendComparisonCardProps> = ({
  comparison,
}) => {
  if (!comparison || !comparison.hasPrevious) {
    return (
      <div className="w-full bg-white rounded-2xl p-6 sm:p-7 border border-slate-200 shadow-xs flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Health Trend Comparison
            </h3>
            <p className="text-[11px] text-slate-500">
              Longitudinal symptom tracking across clinical sessions
            </p>
          </div>
        </div>

        <div className="p-5 bg-slate-50 rounded-xl border border-slate-200/80 text-center flex flex-col items-center justify-center py-7">
          <Clock className="w-6 h-6 text-slate-400 mb-2" />
          <p className="text-xs font-semibold text-slate-700">
            No previous analysis available for comparison.
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Future symptom analyses will appear here automatically for comparison.
          </p>
        </div>
      </div>
    );
  }

  const getProfileBadge = (profile: string) => {
    switch (profile) {
      case 'More symptoms reported':
        return 'bg-amber-100 text-amber-900 border-amber-200';
      case 'Fewer symptoms reported':
        return 'bg-emerald-100 text-emerald-900 border-emerald-200';
      case 'Changed':
        return 'bg-blue-100 text-blue-900 border-blue-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="w-full bg-white rounded-2xl p-6 sm:p-7 border border-slate-200 shadow-xs flex flex-col gap-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Health Trend Comparison
            </h3>
            <p className="text-[11px] text-slate-500">
              Comparative review against your previous assessment session
            </p>
          </div>
        </div>
        <span
          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${getProfileBadge(
            comparison.profileChange
          )}`}
        >
          Overall: {comparison.profileChange}
        </span>
      </div>

      {/* Side-by-side comparison boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Previous Analysis */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                PREVIOUS ANALYSIS
              </span>
              {comparison.previousDate && (
                <span className="text-[10px] text-slate-400 font-medium">
                  {new Date(comparison.previousDate).toLocaleDateString()}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {comparison.previousSymptoms.map((sym, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold shadow-2xs"
                >
                  {sym}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Current Analysis */}
        <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                CURRENT ANALYSIS
              </span>
              <span className="text-[10px] text-blue-600 font-bold">
                Today
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {comparison.currentSymptoms.map((sym, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-blue-900 text-xs font-semibold shadow-2xs"
                >
                  {sym}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Deltas: Newly reported vs resolved */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200/60 flex items-start gap-2">
          <Plus className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-amber-900">Newly Reported Symptoms: </span>
            <span className="text-amber-800">
              {comparison.newSymptoms.length > 0 ? comparison.newSymptoms.join(', ') : 'None'}
            </span>
          </div>
        </div>

        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-2">
          <Minus className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-slate-700">Symptoms No Longer Reported: </span>
            <span className="text-slate-600">
              {comparison.resolvedSymptoms.length > 0
                ? comparison.resolvedSymptoms.join(', ')
                : 'None'}
            </span>
          </div>
        </div>
      </div>

      {/* Educational Disclaimer */}
      <div className="flex items-start gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500 italic">
        <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5 not-italic" />
        <span>
          {comparison.note ||
            'Informational comparison only. Do not make medical claims based solely on this comparison.'}
        </span>
      </div>
    </div>
  );
};
