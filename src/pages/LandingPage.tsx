import React from 'react';
import {
  Activity,
  ArrowRight,
  FileSearch,
  CheckCircle2,
  Sparkles,
  Stethoscope,
  Zap,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSelector } from '../components/LanguageSelector';
import { LANGUAGES } from '../utils/translations';

interface LandingPageProps {
  onGetStarted: () => void;
  onLogin: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onGetStarted, onLogin }) => {
  const { t, language } = useLanguage();

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 flex flex-col font-sans">
      {/* Top Navbar */}
      <nav className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 sm:px-12 shrink-0 shadow-xs">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white shadow-xs">
            <Activity className="w-5 h-5" />
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-900">
            HealAI <span className="text-blue-600">Pro</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <LanguageSelector variant="select" />
          <button
            type="button"
            onClick={onLogin}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {t('login')}
          </button>
          <button
            type="button"
            onClick={onGetStarted}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-200 transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <span>{t('getStarted')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-16 sm:py-24 px-6 sm:px-12 max-w-6xl mx-auto text-center flex flex-col items-center">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold mb-6">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span>Generative AI + Random Forest ML Clinical Support Engine</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight max-w-4xl">
          {t('tagline')}
        </h1>

        <p className="mt-4 text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
          {t('analyzingSubtitle')}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onGetStarted}
            className="px-6 py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm shadow-lg shadow-blue-200 transition-all flex items-center gap-2 cursor-pointer"
          >
            <span>{t('analyzeSymptoms')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onLogin}
            className="px-6 py-3.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-xl text-sm shadow-xs transition-all cursor-pointer"
          >
            <span>{t('login')}</span>
          </button>
        </div>

        {/* Feature Badges */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-xs font-semibold text-slate-500">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>{t('analyzeSymptoms')}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>{t('uploadReport')}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>{t('secureDataArchitecture')}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>{LANGUAGES.find(l => l.code === language)?.nativeName || 'English'}</span>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-12 bg-white border-y border-slate-200 px-6 sm:px-12">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-bold text-blue-600 uppercase tracking-widest">Workflow</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">How HealAI Pro Works</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col items-start">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm mb-4">
                01
              </div>
              <h3 className="font-bold text-slate-900 mb-2">Input Symptoms</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Select symptoms from a searchable checklist, type in plain English, or use voice dictation.
              </p>
            </div>

            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col items-start">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm mb-4">
                02
              </div>
              <h3 className="font-bold text-slate-900 mb-2">AI + ML Analysis</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Random Forest ML model predicts probabilities while Gemini GenAI formulates clinical explanations.
              </p>
            </div>

            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col items-start">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm mb-4">
                03
              </div>
              <h3 className="font-bold text-slate-900 mb-2">Severity & Guidance</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                View severity level (Low, Moderate, High, Emergency) with actionable lifestyle advice and red flags.
              </p>
            </div>

            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col items-start">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm mb-4">
                04
              </div>
              <h3 className="font-bold text-slate-900 mb-2">Download Report</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Export a clean clinical summary PDF report to share directly with your healthcare provider.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Core Features */}
      <section className="py-16 px-6 sm:px-12 max-w-6xl mx-auto w-full">
        <div className="text-center mb-12">
          <p className="text-xs font-bold text-blue-600 uppercase tracking-widest">Capabilities</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">Built for Smart Clinical Decision Support</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow">
            <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mb-4">
              <Stethoscope className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 mb-2">Symptom Checker</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Multi-symptom probability matching backed by educational medical datasets and structured reasoning.
            </p>
          </div>

          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow">
            <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center mb-4">
              <FileSearch className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 mb-2">Medical Report OCR</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Upload blood tests and lab PDFs to extract abnormal parameters and translate medical terminology.
            </p>
          </div>

          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow">
            <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center mb-4">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 mb-2">24/7 AI Healthcare Assistant</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Ask questions about wellness, medication precautions, and lifestyle guidelines anytime.
            </p>
          </div>
        </div>
      </section>

      {/* Disclaimer Notice */}
      <section className="py-8 bg-amber-50 border-t border-amber-200 px-6 sm:px-12 text-center">
        <div className="max-w-4xl mx-auto">
          <h3 className="text-sm font-bold text-amber-900 uppercase tracking-widest mb-2">Important Medical Disclaimer</h3>
          <p className="text-xs text-amber-800 leading-relaxed">
            This system provides AI-generated health information and decision support for academic and educational purposes. It DOES NOT provide a definitive medical diagnosis and does not replace a qualified healthcare professional. Always consult a licensed doctor for medical evaluation.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto py-6 bg-slate-900 text-slate-400 text-xs text-center border-t border-slate-800">
        <p>© 2026 HealAI Pro — Academic AI & Data Science Project</p>
      </footer>
    </div>
  );
};
