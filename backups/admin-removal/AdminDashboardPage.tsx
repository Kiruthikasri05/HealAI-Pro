import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Users,
  Activity,
  FileText,
  AlertTriangle,
  TrendingUp,
  BarChart2,
  PieChart as PieChartIcon
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid
} from 'recharts';
import { apiGetAdminDashboard } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

export const AdminDashboardPage: React.FC = () => {
  const { t } = useLanguage();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    setLoading(true);
    try {
      const data = await apiGetAdminDashboard();
      setStats(data.stats);
    } catch (e) {
      console.warn('Admin stats error:', e);
    } finally {
      setLoading(false);
    }
  };

  const severityColors: Record<string, string> = {
    Low: '#10B981', // Emerald
    Moderate: '#F59E0B', // Amber
    High: '#F97316', // Orange
    Emergency: '#EF4444', // Red
  };

  const severityChartData = stats?.severity_breakdown
    ? Object.keys(stats.severity_breakdown).map(key => ({
        name: key,
        count: stats.severity_breakdown[key],
      }))
    : [];

  const topSymptomsData = stats?.top_symptoms || [];

  return (
    <div className="flex-1 p-6 sm:p-8 overflow-y-auto max-w-7xl mx-auto w-full flex flex-col gap-6">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-purple-100 text-purple-700 rounded-lg flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Healthcare System Analytics (Admin)</h1>
            <p className="text-[11px] text-slate-500">
              Anonymized population health metrics, symptom trends, and risk distribution
            </p>
          </div>
        </div>

        <span className="px-3 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded-full text-xs font-bold">
          De-Identified Data
        </span>
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs text-slate-400">Loading system metrics...</div>
      ) : (
        <>
          {/* Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Registered Users</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats?.total_users || 0}</p>
                <p className="text-[10px] text-slate-500 mt-0.5">Active patient accounts</p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <Users className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('totalAnalyses')}</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats?.total_analyses || 0}</p>
                <p className="text-[10px] text-slate-500 mt-0.5">{t('recordedAssessments')}</p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                <Activity className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('healthReports')}</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats?.total_reports || 0}</p>
                <p className="text-[10px] text-slate-500 mt-0.5">{t('pdfsAndImageLabs')}</p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <FileText className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Emergency Flags</p>
                <p className="text-2xl font-extrabold text-red-600 mt-1">
                  {stats?.severity_breakdown?.Emergency || 0}
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5">Urgent triage triggers</p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Recharts Analytics Section */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Top Reported Symptoms Bar Chart (7 cols) */}
            <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <BarChart2 className="w-4 h-4 text-blue-600" />
                  Top Reported Symptoms
                </h3>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topSymptomsData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="symptom" tick={{ fontSize: 10, fill: '#64748B' }} interval={0} angle={-15} textAnchor="end" />
                    <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                    <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
                    <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Severity Distribution Pie Chart (5 cols) */}
            <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <PieChartIcon className="w-4 h-4 text-purple-600" />
                  Severity Distribution
                </h3>
              </div>

              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={severityChartData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={70}
                      innerRadius={35}
                      paddingAngle={3}
                    >
                      {severityChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={severityColors[entry.name] || '#94A3B8'} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-semibold pt-2 border-t border-slate-100">
                {severityChartData.map((entry, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: severityColors[entry.name] || '#94A3B8' }}
                    ></div>
                    <span className="text-slate-700">{entry.name}: {entry.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Anonymized Activity Table */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4">
              Anonymized Activity Log
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 px-3">Assessment ID</th>
                    <th className="py-2.5 px-3">Symptoms Reported</th>
                    <th className="py-2.5 px-3">Top Condition Match</th>
                    <th className="py-2.5 px-3">Severity</th>
                    <th className="py-2.5 px-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {(stats?.recent_activities || []).map((item: any) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-500">#{item.id}</td>
                      <td className="py-3 px-3 text-slate-700 max-w-xs truncate">{item.symptoms}</td>
                      <td className="py-3 px-3 font-semibold text-slate-900">{item.condition}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.severity === 'Emergency' ? 'bg-red-100 text-red-700' :
                          item.severity === 'High' ? 'bg-orange-100 text-orange-700' :
                          item.severity === 'Moderate' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                        }`}>
                          {item.severity}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-400 text-[11px]">{item.timestamp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
