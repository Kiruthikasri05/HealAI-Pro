import React, { useState, useEffect } from 'react';
import {
  FileText,
  Upload,
  AlertCircle,
  Sparkles,
  Trash2,
  FileCheck,
} from 'lucide-react';
import { apiUploadMedicalReport, apiGetMedicalReports, apiDeleteMedicalReport } from '../services/api';
import { MedicalReportRecord } from '../types';
import { useLanguage } from '../context/LanguageContext';

export const ReportUploadPage: React.FC = () => {
  const { t, language } = useLanguage();
  const [reports, setReports] = useState<MedicalReportRecord[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeReport, setActiveReport] = useState<MedicalReportRecord | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    loadReports();
  }, []);

  const loadReports = async () => {
    try {
      const data = await apiGetMedicalReports();
      setReports(data.reports || []);
      if (data.reports?.length > 0 && !activeReport) {
        setActiveReport(data.reports[0]);
      }
    } catch (e) {
      console.warn('Failed to load reports:', e);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      setError('');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
      setError('');
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError(t('selectReportFilePrompt'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await apiUploadMedicalReport(selectedFile, language);
      setReports(prev => [res.report, ...prev]);
      setActiveReport(res.report);
      setSelectedFile(null);
    } catch (err: any) {
      setError(err.message || t('failedUploadReport'));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(t('deleteRecordConfirm'))) {
      try {
        await apiDeleteMedicalReport(id);
        const updated = reports.filter(r => r.id !== id);
        setReports(updated);
        if (activeReport?.id === id) {
          setActiveReport(updated[0] || null);
        }
      } catch (err) {
        alert(t('failedDeleteReport'));
      }
    }
  };

  return (
    <div className="flex-1 p-6 sm:p-8 overflow-y-auto max-w-6xl mx-auto w-full flex flex-col gap-6">
      {/* Page Title */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{t('medicalReportsManager')}</h1>
            <p className="text-[11px] text-slate-500">{t('medicalReportsSubtitle')}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-red-700 text-xs">
          <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Container Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (5 cols): Upload Box & Uploaded List */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Upload Dropzone Box */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4">
              {t('uploadNewReport')}
            </h3>

            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all ${
                dragOver ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 hover:border-slate-300 bg-slate-50'
              }`}
            >
              <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-700">{t('dragAndDropReport')}</p>
              <p className="text-[10px] text-slate-400 mt-1">{t('supportedFormats')}</p>

              <label className="mt-4 inline-block px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shadow-2xs">
                <span>{t('selectFile')}</span>
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {selectedFile && (
                <div className="mt-4 p-2.5 bg-blue-50 rounded-xl text-xs text-blue-800 font-semibold flex items-center justify-between">
                  <span className="truncate">{selectedFile.name}</span>
                  <span className="text-[10px] text-blue-600">{(selectedFile.size / 1024).toFixed(0)} KB</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleUpload}
              disabled={!selectedFile || loading}
              className="w-full mt-4 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-md shadow-blue-200 transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{loading ? t('extractingValues') : t('analyzeReport')}</span>
            </button>
          </div>

          {/* Uploaded Reports History List */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex-1">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
              {t('uploadedReports')} ({reports.length})
            </h3>

            {reports.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">{t('noReportsFound')}</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {reports.map(r => (
                  <div
                    key={r.id}
                    onClick={() => setActiveReport(r)}
                    className={`p-3 rounded-xl border text-xs cursor-pointer flex items-center justify-between transition-colors ${
                      activeReport?.id === r.id
                        ? 'border-blue-500 bg-blue-50/50 font-bold text-slate-900'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <FileCheck className="w-4 h-4 text-blue-600 shrink-0" />
                      <span className="truncate">{r.file_name}</span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-slate-400">
                        {new Date(r.created_at).toLocaleDateString()}
                      </span>
                      <button
                        type="button"
                        onClick={e => handleDelete(r.id, e)}
                        className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column (7 cols): Extracted Parameters & Explanation */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {activeReport ? (
            <>
              {/* Report Summary Header */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    {t('findingsSummary')}
                  </h3>
                  <span className="text-[10px] font-bold text-slate-400">
                    {t('ref')}: #{activeReport.id}
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {activeReport.analysis_result?.summary || activeReport.extracted_text}
                </p>
              </div>

              {/* Lab Test Values Breakdown Table */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4">
                  {t('ocrLabValuesExplanation')}
                </h3>

                <div className="space-y-3">
                  {(activeReport.analysis_result?.findings || []).map((f: any, idx: number) => (
                    <div key={idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900">{f.parameter}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            f.status === 'High' || f.status === 'Low' || f.status === 'Attention'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}>
                            {f.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {t('referenceRange')}: {f.reference_range} {f.unit}
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-sm font-extrabold text-slate-900">{f.value}</span>
                        <span className="text-xs text-slate-400 ml-1">{f.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Plain-Language Terminology Definitions */}
              {activeReport.analysis_result?.simplified_terms?.length > 0 && (
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
                    {t('simplifiedMedicalTerms')}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeReport.analysis_result.simplified_terms.map((item: any, idx: number) => (
                      <div key={idx} className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl">
                        <p className="font-bold text-xs text-blue-900">{item.term}</p>
                        <p className="text-[11px] text-slate-600 mt-0.5">{item.definition}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-400 text-xs">
              <FileText className="w-12 h-12 text-slate-200 mx-auto mb-3" />
              <p className="font-bold text-slate-600">{t('selectReportToView')}</p>
              <p className="text-[11px] text-slate-400 mt-1">{t('automatedOcrInsightsDesc')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
