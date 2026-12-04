import React, { useState, useEffect, useMemo } from 'react';
import {
  Stethoscope,
  FileText,
  MessageSquare,
  History,
  Activity,
  ArrowRight,
  Plus,
  Download,
  Sparkles,
  ChevronRight,
  BarChart3
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiGetAnalysisHistory, apiGetMedicalReports, apiGetChatHistory, fetchHealthStatus } from '../services/api';
import { AnalysisRecord } from '../types';
import { downloadHealthReportPDF } from '../utils/pdfGenerator';
import { simplifyPatternTitle, simplifySymptomName } from '../utils/patientLanguage';

const MODELED_DISEASES = ['Common Cold', 'Migraine', 'Gastroenteritis', 'Pneumonia', 'Diabetes'];

interface DashboardPageProps {
  onNavigate: (page: string, data?: any) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { t, language } = useLanguage();

  const getPatientDisplayName = () => {
    const raw = user?.full_name?.trim();
    if (!raw || raw.toLowerCase() === 'dr. sarah connor' || raw.toLowerCase() === 'sarah connor' || raw.toLowerCase() === 'guest user') {
      return t('patient');
    }
    if (!user?.role?.includes('admin') && /^dr\.?\s+/i.test(raw)) {
      const stripped = raw.replace(/^dr\.?\s+/i, '').trim();
      return stripped || t('patient');
    }
    return raw;
  };

  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [reportsCount, setReportsCount] = useState(0);
  const [chatsCount, setChatsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [healthStatus, setHealthStatus] = useState<any>(null);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [historyRes, reportsRes, chatsRes, statusRes] = await Promise.all([
        apiGetAnalysisHistory().catch(() => ({ history: [] })),
        apiGetMedicalReports().catch(() => ({ reports: [] })),
        apiGetChatHistory().catch(() => ({ history: [] })),
        fetchHealthStatus(),
      ]);

      setAnalyses(historyRes.history || []);
      setReportsCount((reportsRes.reports || []).length);
      setChatsCount((chatsRes.history || []).length);
      setHealthStatus(statusRes);
    } catch (e) {
      console.warn('Dashboard load error:', e);
    } finally {
      setLoading(false);
    }
  };

  const recentAnalysis = analyses[0];

  const getPredictedConditionName = (item: AnalysisRecord) => {
    const ml = item.mlPredictionSystem;
    if (ml?.status === 'connected' && (ml?.fiveDiseaseScores?.length ?? 0) > 0) {
      return ml.predictedCondition || '';
    }
    return '';
  };

  const distributionData = useMemo(() => {
    const counts: Record<string, number> = {};
    MODELED_DISEASES.forEach(d => {
      counts[d] = 0;
    });
    analyses.forEach(item => {
      const name = getPredictedConditionName(item);
      const match = MODELED_DISEASES.find(
        d => d.toLowerCase() === (name || '').toLowerCase()
      );
      if (match) counts[match] += 1;
    });
    return MODELED_DISEASES.map(d => ({ disease: d, count: counts[d] }));
  }, [analyses]);

  const hasDistributionData = distributionData.some(d => d.count > 0);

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
    <div className="flex-1 p-6 sm:p-8 overflow-y-auto flex flex-col gap-6">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {t('welcomeBack')}, {getPatientDisplayName()}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('analysis')}
          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-200 flex items-center justify-center gap-2 transition-all shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t('startNewAnalysis')}</span>
        </button>
      </div>

      {/* Demo Mode Indicator */}
      {healthStatus?.demoMode && (
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between text-xs text-blue-900">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              <strong>{t('demoModeActive')}:</strong> {t('demoModeDescription')}
            </span>
          </div>
        </div>
      )}

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Analyses */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('totalAnalyses')}</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{analyses.length}</p>
            <p className="text-[10px] text-slate-500 mt-0.5">{t('recordedAssessments')}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Stethoscope className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: Recent Severity */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('latestSeverity')}</p>
            <p className={`text-lg font-extrabold mt-1 ${
              recentAnalysis?.severity === 'Emergency' ? 'text-red-600' :
              recentAnalysis?.severity === 'High' ? 'text-orange-600' :
              recentAnalysis?.severity === 'Moderate' ? 'text-amber-600' : 'text-emerald-600'
            }`}>
              {recentAnalysis ? getSeverityLabel(recentAnalysis.severity) : t('noData')}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">{t('primaryClinicalScore')}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Activity className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3: Reports Uploaded */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('healthReports')}</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{reportsCount}</p>
            <p className="text-[10px] text-slate-500 mt-0.5">{t('pdfsAndImageLabs')}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        {/* Card 4: Chat Sessions */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('chatSessions')}</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{chatsCount}</p>
            <p className="text-[10px] text-slate-500 mt-0.5">{t('aiAssistantQueries')}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <MessageSquare className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Prediction Distribution */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              {t('predictionDistribution')}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{t('predictionDistributionSubtitle')}</p>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">{t('loadingAnalysisActivity')}</div>
        ) : !hasDistributionData ? (
          <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-100">
            <BarChart3 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700">{t('noPredictionData')}</p>
            <p className="text-[11px] text-slate-500 mt-1">{t('noPredictionDataHint')}</p>
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distributionData} margin={{ top: 8, right: 16, left: -16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="disease"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={{ stroke: '#e2e8f0' }}
                  interval={0}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
                <Bar dataKey="count" name={t('savedAnalyses')} fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Quick Action Navigation Grid */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4">{t('quickActions')}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('analysis')}
            className="p-4 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/40 text-left transition-all group flex flex-col justify-between h-28 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Stethoscope className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-blue-600 flex items-center justify-between">
                <span>{t('analyzeSymptoms')}</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600" />
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">{t('predictPossibleConditions')}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="p-4 rounded-xl border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/40 text-left transition-all group flex flex-col justify-between h-28 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-indigo-600 flex items-center justify-between">
                <span>{t('uploadMedicalReport')}</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600" />
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">{t('ocrLabValuesExplanation')}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('chatbot')}
            className="p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 text-left transition-all group flex flex-col justify-between h-28 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-600 flex items-center justify-between">
                <span>{t('askAiAssistant')}</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600" />
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">{t('roundTheClockCareChat')}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="p-4 rounded-xl border border-slate-200 hover:border-purple-500 hover:bg-purple-50/40 text-left transition-all group flex flex-col justify-between h-28 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <History className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-purple-600 flex items-center justify-between">
                <span>{t('viewAnalysisHistory')}</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-purple-600" />
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">{t('filterPastRecords')}</p>
            </div>
          </button>
        </div>
      </div>

      {/* Recent Analysis Section */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex-1">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            {t('recentAnalysisActivity')}
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>{t('viewAll')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">{t('loadingAnalysisActivity')}</div>
        ) : analyses.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-100">
            <Stethoscope className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700">{t('noPreviousAnalyses')}</p>
            <p className="text-[11px] text-slate-500 mt-1">{t('startFirstAssessment')}</p>
            <button
              type="button"
              onClick={() => onNavigate('analysis')}
              className="mt-4 px-4 py-2 bg-blue-600 text-white font-bold rounded-xl text-xs shadow-xs cursor-pointer hover:bg-blue-700 transition-colors"
            >
              {t('startAnalysis')}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {analyses.slice(0, 5).map(item => (
              <div
                key={item.id}
                className="p-4 rounded-xl border border-slate-200 hover:border-blue-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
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
                    onClick={() => onNavigate('result', { analysis: item })}
                    className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-semibold rounded-lg shadow-2xs cursor-pointer"
                  >
                    {t('viewResult')}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadHealthReportPDF(item, user)}
                    className="p-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg cursor-pointer"
                    title={t('downloadPdf')}
                  >
                    <Download className="w-4 h-4" />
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
