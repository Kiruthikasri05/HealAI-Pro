import React, { useState, useEffect } from 'react';
import {
  History,
  Search,
  Filter,
  Download,
  Eye,
  Trash2,
  Stethoscope,
} from 'lucide-react';
import { apiGetAnalysisHistory, apiDeleteAnalysis } from '../services/api';
import { AnalysisRecord } from '../types';
import { downloadHealthReportPDF } from '../utils/pdfGenerator';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { simplifyPatternTitle, simplifySymptomName } from '../utils/patientLanguage';

interface HistoryPageProps {
  onSelectAnalysis: (analysis: AnalysisRecord) => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ onSelectAnalysis }) => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadHistory();
  }, [severityFilter]);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const data = await apiGetAnalysisHistory({
        severity: severityFilter !== 'all' ? severityFilter : undefined,
      });
      setAnalyses(data.history || []);
    } catch (e) {
      console.warn('Failed to load history:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(t('deleteRecordConfirm'))) {
      try {
        await apiDeleteAnalysis(id);
        setAnalyses(analyses.filter(a => a.id !== id));
      } catch (err) {
        alert('Could not delete record.');
      }
    }
  };

  const getRecordCondition = (item: AnalysisRecord) => {
    const ml = item.mlPredictionSystem;
    if (ml?.status === 'connected' && (ml?.fiveDiseaseScores?.length ?? 0) > 0 && ml.predictedCondition) {
      return ml.predictedCondition;
    }
    return item.possible_conditions?.[0]?.name || '';
  };

  const filteredAnalyses = analyses.filter(item => {
    if (conditionFilter !== 'all') {
      const cond = getRecordCondition(item).toLowerCase();
      if (cond !== conditionFilter.toLowerCase()) return false;
    }
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    const condMatch = item.possible_conditions?.some(c => c.name.toLowerCase().includes(term));
    const symMatch = item.symptoms?.some(s => s.toLowerCase().includes(term));
    return condMatch || symMatch;
  });

  const getSeverityLabel = (severity?: string) => {
    if (!severity) return t('noData');
    switch (severity.toLowerCase()) {
      case 'emergency':
        return t('severityEmergency');
      case 'high':
        return t('severityHigh');
      case 'moderate':
        return t('severityModerate');
      case 'low':
        return t('severityLow');
      default:
        return severity;
    }
  };

  return (
    <div className="flex-1 p-6 sm:p-8 overflow-y-auto max-w-6xl mx-auto w-full flex flex-col gap-6">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-purple-100 text-purple-600 rounded-lg flex items-center justify-center">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{t('patientHistory')}</h1>
            <p className="text-[11px] text-slate-500">{t('filterPastRecords')}</p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder={t('searchHistoryPlaceholder')}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="text-xs font-bold text-slate-700">{t('severityLevel')}:</span>
          <select
            value={severityFilter}
            onChange={e => setSeverityFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="all">{t('allSeverities')}</option>
            <option value="Low">{t('severityLow')}</option>
            <option value="Moderate">{t('severityModerate')}</option>
            <option value="High">{t('severityHigh')}</option>
            <option value="Emergency">{t('severityEmergency')}</option>
          </select>

          <span className="text-xs font-bold text-slate-700">{t('diseaseCategory')}:</span>
          <select
            value={conditionFilter}
            onChange={e => setConditionFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="all">{t('allConditions')}</option>
            <option value="Common Cold">{t('diseaseCommonCold')}</option>
            <option value="Migraine">{t('diseaseMigraine')}</option>
            <option value="Gastroenteritis">{t('diseaseGastroenteritis')}</option>
            <option value="Pneumonia">{t('diseasePneumonia')}</option>
            <option value="Diabetes">{t('diseaseDiabetes')}</option>
          </select>
        </div>
      </div>

      {/* History Grid / List */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex-1">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">{t('loadingAnalysisActivity')}</div>
        ) : filteredAnalyses.length === 0 ? (
          <div className="py-12 text-center">
            <Stethoscope className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700">{t('noMatchingRecords')}</p>
            <p className="text-[11px] text-slate-500 mt-1">{t('startFirstAssessment')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAnalyses.map(item => (
              <div
                key={item.id}
                onClick={() => onSelectAnalysis(item)}
                className="p-4 rounded-xl border border-slate-200 hover:border-blue-300 bg-slate-50/50 hover:bg-white cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all shadow-2xs"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-bold text-xs text-slate-900">
                      {simplifyPatternTitle(item.possible_conditions[0]?.name, language) || t('newAnalysis')}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      item.severity === 'Emergency' ? 'bg-red-100 text-red-700' :
                      item.severity === 'High' ? 'bg-orange-100 text-orange-700' :
                      item.severity === 'Moderate' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                    }`}>
                      {getSeverityLabel(item.severity)}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 line-clamp-1">
                    {t('symptoms')}: {(item.symptoms || []).map(s => simplifySymptomName(s, language)).join(', ')}
                  </p>

                  <p className="text-[10px] text-slate-400 mt-1">
                    {new Date(item.created_at).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectAnalysis(item)}
                    className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{t('viewDetails')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      downloadHealthReportPDF(item, user);
                    }}
                    className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors cursor-pointer"
                    title={t('downloadPdf')}
                  >
                    <Download className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={e => handleDelete(item.id, e)}
                    className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer"
                    title={t('delete')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
