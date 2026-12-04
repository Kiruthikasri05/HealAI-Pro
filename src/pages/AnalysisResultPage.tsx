  import React, { useState, useEffect } from 'react';
import {
  Download,
  BookmarkPlus,
  Volume2,
  ArrowLeft,
  Share2,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  FileText,
  Activity,
  CheckCircle2,
  Clock,
  BedDouble,
  Droplets,
  Coffee,
  Wind,
  Leaf,
  Stethoscope,
  Info,
  HeartPulse,
  ShieldPlus,
} from 'lucide-react';
import { AnalysisRecord, HealthTrendComparison, PossibleHealthPattern, SupportedLanguage } from '../types';
import { downloadHealthReportPDF } from '../utils/pdfGenerator';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiFollowUpAnalysis, apiGetAnalysisComparison } from '../services/api';
import { buildResultPageSpokenText } from '../utils/patientLanguage';

import { PersonalizedInsightCard } from '../components/analysis/PersonalizedInsightCard';
import { FiveDiseaseComparisonCard } from '../components/analysis/FiveDiseaseComparisonCard';
import { NextStepNavigatorCard } from '../components/analysis/NextStepNavigatorCard';
import { SafetyCheckCard } from '../components/analysis/SafetyCheckCard';
import { PossiblePatternsList } from '../components/analysis/PossiblePatternsList';
import { ExplainResultModal } from '../components/analysis/ExplainResultModal';
import { FollowUpQuestionsCard } from '../components/analysis/FollowUpQuestionsCard';
import { ConfidenceModal } from '../components/analysis/ConfidenceModal';

function getClosestVoice(
  voices: SpeechSynthesisVoice[],
  language: SupportedLanguage,
  targetLangCode: string
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  const prefix = targetLangCode.split('-')[0].toLowerCase();
  const langNameMap: Record<SupportedLanguage, string[]> = {
    en: ['indian', 'india', 'english'],
    hi: ['hindi', 'हिन्दी', 'devanagari'],
    ta: ['tamil', 'தமிழ்'],
    te: ['telugu', 'తెలుగు'],
    ml: ['malayalam', 'മലയാളം'],
    kn: ['kannada', 'ಕನ್ನಡ'],
  };

  // 1. Exact match on targetLangCode (e.g. 'ta-IN')
  const exact = voices.find(
    v => v.lang.toLowerCase().replace('_', '-') === targetLangCode.toLowerCase()
  );
  if (exact) return exact;

  // 2. Starts with target language prefix (e.g. 'ta')
  const prefixMatch = voices.find(v => v.lang.toLowerCase().startsWith(prefix));
  if (prefixMatch) return prefixMatch;

  // 3. Name contains language native or English name
  const searchTerms = langNameMap[language] || [];
  const nameMatch = voices.find(v =>
    searchTerms.some(term => v.name.toLowerCase().includes(term.toLowerCase()))
  );
  if (nameMatch) return nameMatch;

  // Gracefully return null rather than switching to English voice
  return null;
}

interface AnalysisResultPageProps {
  analysis: AnalysisRecord;
  onBack: () => void;
}

export const AnalysisResultPage: React.FC<AnalysisResultPageProps> = ({
  analysis: initialAnalysis,
  onBack,
}) => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [analysis, setAnalysis] = useState<AnalysisRecord>(initialAnalysis);
  const [selectedPatternForExplain, setSelectedPatternForExplain] =
    useState<PossibleHealthPattern | null>(null);
  const [showConfidenceModal, setShowConfidenceModal] = useState(false);
  const [isUpdatingFollowUp, setIsUpdatingFollowUp] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showAiModelDetails, setShowAiModelDetails] = useState(false);
  const [selfCareChecklist, setSelfCareChecklist] = useState<Record<string, boolean>>({});
  const [comparison, setComparison] = useState<HealthTrendComparison | undefined>();
  const [isComparisonLoading, setIsComparisonLoading] = useState(true);
  const [expandedRemedy, setExpandedRemedy] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setIsComparisonLoading(true);

    apiGetAnalysisComparison(analysis.id)
      .then(res => {
        if (!cancelled) {
          setComparison(res.comparison);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setComparison(undefined);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsComparisonLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [analysis.id]);

  // Stop any playing speech on language change or unmount
  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [language]);

  const handleSpeak = () => {
    if (!('speechSynthesis' in window)) {
      alert(t('ttsNotSupported') || 'Text-to-speech is not supported in this browser.');
      return;
    }

    // Clicking Voice Read again should stop the current speech if it is already playing
    if (isSpeaking || window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    // Stop any previous speech before starting
    window.speechSynthesis.cancel();

    // Spoken content matches current language and contains full result page content
    const spokenText = buildResultPageSpokenText(analysis, language, t);
    const utterance = new SpeechSynthesisUtterance(spokenText);

    const langCodeMap: Record<SupportedLanguage, string> = {
      en: 'en-IN',
      hi: 'hi-IN',
      ta: 'ta-IN',
      te: 'te-IN',
      ml: 'ml-IN',
      kn: 'kn-IN',
    };

    const targetLangCode = langCodeMap[language] || 'en-IN';
    utterance.lang = targetLangCode;
    utterance.rate = 0.92;

    const voices = window.speechSynthesis.getVoices();
    const regionalVoice = getClosestVoice(voices, language, targetLangCode);
    if (regionalVoice) {
      utterance.voice = regionalVoice;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleFollowUpSubmit = async (answers: Record<string, string>) => {
    setIsUpdatingFollowUp(true);
    try {
      const res = await apiFollowUpAnalysis({
        analysisId: analysis.id,
        answers,
        symptoms: analysis.symptoms,
      });

      if (res.analysis) {
        setAnalysis(res.analysis);
      } else if (res.refinedData) {
        setAnalysis(prev => ({
          ...prev,
          ...res.refinedData,
          followUpAnswers: answers,
          insightUpdated: true,
          updateReason: res.updateReason,
        }));
      }
    } catch (err: any) {
      console.error('Failed to submit follow-up answers:', err);
    } finally {
      setIsUpdatingFollowUp(false);
    }
  };

  // Normalized patterns list
  const patterns: PossibleHealthPattern[] =
    analysis.possiblePatterns && analysis.possiblePatterns.length > 0
      ? analysis.possiblePatterns
      : (analysis.possible_conditions || []).map(c => ({
          name: c.name,
          matchLevel: c.probability >= 70 ? 'HIGH MATCH' : 'MODERATE MATCH',
          matchPercentage: c.probability,
          // Condition specific supporting symptoms measured on the training
          // data, so one condition does not show the symptoms of another.
          supportingSymptoms: c.matching_symptoms || [],
          whyIdentified: c.reason,
          uncertaintyNote:
            'Differentiation among acute systemic conditions requires formal clinical examination.',
          explanationDetails: {
            symptomsConsidered: analysis.symptoms,
            durationConsidered: analysis.patientDetails?.duration || '2 days',
            importantFeatures: 'Overlap with recognized clinical presentation markers.',
            missingFeatures: 'Objective laboratory diagnostics and physical exam findings.',
            overlapReason: 'Shared inflammatory cytokine pathways.',
            whyNotDiagnosis: 'AI pattern matching provides decision support, not a clinical diagnosis.',
          },
        }));

  const predictedConditionName =
    analysis.mlPredictionSystem?.predictedCondition ||
    analysis.possible_conditions?.[0]?.name ||
    'General Health Pattern';
  const isModelConnected =
    analysis.mlPredictionSystem?.status === 'connected' &&
    (analysis.mlPredictionSystem?.fiveDiseaseScores?.length ?? 0) > 0;

  const getSimpleExplanation = (condition: string) => {
    const lower = condition.toLowerCase();
    if (lower.includes('common cold')) {
      return 'You may be experiencing symptoms that are often seen with a common cold. It is usually mild and tends to improve with rest and fluids.';
    } else if (lower.includes('migraine')) {
      return 'You may be experiencing symptoms that are often seen with a migraine. Resting in a quiet, dark space and staying hydrated can often help.';
    } else if (lower.includes('gastroenteritis')) {
      return 'You may be experiencing symptoms that are often seen with stomach inflammation. Keeping hydrated is especially important while recovering.';
    } else if (lower.includes('pneumonia')) {
      return 'Your symptoms may be related to a lung infection. This needs proper medical assessment, as home care alone is not enough.';
    } else if (lower.includes('diabetes')) {
      return 'Some of your symptoms can be related to blood sugar changes, but only proper medical testing can confirm this.';
    } else {
      return 'Based on your reported symptoms, we are sharing general guidance. If symptoms persist or worsen, it is best to speak with a healthcare provider.';
    }
  };

  const getHomeCareGuidance = (condition: string) => {
    const lowerCondition = condition.toLowerCase();
    if (lowerCondition.includes('common cold')) {
      return {
        guidance: [
          'Rest as much as possible to help your body recover.',
          'Drink enough fluids like water, herbal tea, or warm drinks.',
          'Use a saline nasal spray to relieve nasal congestion.',
          'Warm drinks like ginger tea or lemon water can be soothing.',
          'Age-appropriate honey may help soothe a cough for children over 1 year old.',
        ],
        whenToSeekHelp: [
          'whenToSeekColdFever',
          'whenToSeekColdBreathing',
          'whenToSeekColdWorsening',
          'whenToSeekColdThroat',
        ],
      };
    } else if (lowerCondition.includes('migraine')) {
      return {
        guidance: [
          'Rest in a quiet, dark room away from bright lights and loud noises.',
          'Drink plenty of fluids to stay hydrated.',
          'Apply a cold or warm compress to your head or neck.',
          'Track possible headache triggers like certain foods, stress, or sleep patterns.',
          'Try to relax and avoid overexertion during an attack.',
        ],
        whenToSeekHelp: [
          'whenToSeekMigraineSudden',
          'whenToSeekMigraineFever',
          'whenToSeekMigraineInjury',
          'whenToSeekMigraineWorsening',
        ],
      };
    } else if (lowerCondition.includes('gastroenteritis')) {
      return {
        guidance: [
          'Take small, frequent sips of fluids to prevent dehydration.',
          'Oral rehydration solution (ORS) may be useful if you have vomiting or diarrhea - it helps replace lost salts and fluids.',
          'Start with bland, easy-to-digest foods once vomiting subsides.',
          'Avoid dairy, caffeine, alcohol, and fatty or spicy foods.',
          'Rest and avoid strenuous activity while recovering.',
        ],
        whenToSeekHelp: [
          'whenToSeekGastroDehydration',
          'whenToSeekGastroBlood',
          'whenToSeekGastroVomiting',
          'whenToSeekGastroPersistent',
        ],
      };
    } else if (lowerCondition.includes('pneumonia')) {
      return {
        guidance: [
          'Suspected pneumonia requires medical assessment - home remedies are not a substitute for treatment.',
          'Get plenty of rest and stay hydrated.',
          'Follow your healthcare provider\'s instructions if prescribed medication.',
          'Monitor your symptoms closely and avoid delaying medical care.',
          'Keep track of your temperature and breathing.',
        ],
        whenToSeekHelp: [
          'whenToSeekPneumoniaBreathing',
          'whenToSeekPneumoniaChest',
          'whenToSeekPneumoniaFever',
          'whenToSeekPneumoniaConfusion',
        ],
      };
    } else if (lowerCondition.includes('diabetes')) {
      return {
        guidance: [
          'Symptoms alone cannot confirm diabetes - appropriate medical testing is needed.',
          'Stay hydrated and maintain a balanced diet as advised by your doctor.',
          'Monitor your symptoms and keep track of changes to discuss with a healthcare provider.',
          'Maintain regular physical activity as recommended by your doctor.',
          'Follow up with a qualified healthcare provider for proper testing and evaluation.',
        ],
        whenToSeekHelp: [
          'whenToSeekDiabetesThirst',
          'whenToSeekDiabetesVision',
          'whenToSeekDiabetesNausea',
          'whenToSeekDiabetesSugar',
        ],
      };
    } else {
      return {
        guidance: [
          'Rest and stay well hydrated.',
          'Monitor your symptoms and how they change over time.',
          'Follow general good hygiene practices.',
          'Consult a qualified healthcare provider if symptoms persist or worsen.',
          'Keep track of any new or concerning symptoms.',
        ],
        whenToSeekHelp: [
          'whenToSeekGeneralWorsening',
          'whenToSeekGeneralFever',
          'whenToSeekGeneralPain',
          'whenToSeekGeneralEmergency',
        ],
      };
    }
  };

  const homeCareData = getHomeCareGuidance(predictedConditionName);
  const reportedSymptomsList = analysis.symptoms || [];
  const symptomDuration = analysis.patientDetails?.duration || 'Not specified';

  interface DailyCareCard {
    title: string;
    description: string;
  }

  const getDailyCareGuide = (condition: string): DailyCareCard[] => {
    const lowerCondition = condition.toLowerCase();

    const restTitle = t('dailyCareCardRestTitle');
    const hydrationTitle = t('dailyCareCardHydrationTitle');
    const warmTitle = t('dailyCareCardWarmTitle');
    const avoidTitle = t('dailyCareCardAvoidTitle');

    let suffix = 'General';
    if (lowerCondition.includes('common cold')) suffix = 'Cold';
    else if (lowerCondition.includes('migraine')) suffix = 'Migraine';
    else if (lowerCondition.includes('gastroenteritis')) suffix = 'Gastro';
    else if (lowerCondition.includes('pneumonia')) suffix = 'Pneumonia';
    else if (lowerCondition.includes('diabetes')) suffix = 'Diabetes';

    return [
      { title: restTitle, description: t(`dailyCareDescRest${suffix}`) },
      { title: hydrationTitle, description: t(`dailyCareDescHydration${suffix}`) },
      { title: warmTitle, description: t(`dailyCareDescWarm${suffix}`) },
      { title: avoidTitle, description: t(`dailyCareDescAvoid${suffix}`) },
    ];
  };

  interface SymptomRemedy {
    symptom: string;
    label: string;
    comfort: string;
    safeUse: string;
    seekHelp: string;
  }

  const getSymptomRemedies = (symptoms: string[]): SymptomRemedy[] => {
    const remedies: SymptomRemedy[] = [];
    const seen = new Set<string>();

    const buildEntry = (category: string) => ({
      label: t(`remedyLabel${category}`),
      comfort: t(`remedyComfort${category}`),
      safeUse: t(`remedySafeUse${category}`),
      seekHelp: t(`remedySeekHelp${category}`),
    });

    symptoms.forEach(symptom => {
      const lower = symptom.toLowerCase();
      let entry: Omit<SymptomRemedy, 'symptom'> | null = null;

      if (lower.includes('cough') || lower.includes('throat')) {
        entry = buildEntry('CoughThroat');
      } else if (lower.includes('runny nose') || lower.includes('congestion') || lower.includes('stuffy')) {
        entry = buildEntry('NoseCongestion');
      } else if (lower.includes('sneez')) {
        entry = buildEntry('Sneezing');
      } else if (lower.includes('fever')) {
        entry = buildEntry('Fever');
      } else if (lower.includes('headache') || lower.includes('migraine')) {
        entry = buildEntry('Headache');
      } else if (lower.includes('nausea') || lower.includes('vomit')) {
        entry = buildEntry('NauseaVomit');
      } else if (lower.includes('stomach') || lower.includes('abdominal') || lower.includes('diarrhea')) {
        entry = buildEntry('StomachDiarrhea');
      } else if (lower.includes('fatigue') || lower.includes('tired')) {
        entry = buildEntry('Fatigue');
      } else if (lower.includes('body pain') || lower.includes('joint pain') || lower.includes('muscle')) {
        entry = buildEntry('BodyPain');
      } else if (lower.includes('shortness of breath') || lower.includes('breathing') || lower.includes('wheez')) {
        entry = buildEntry('Breathing');
      } else if (lower.includes('dizziness')) {
        entry = buildEntry('Dizziness');
      } else if (lower.includes('rash') || lower.includes('skin')) {
        entry = buildEntry('RashSkin');
      } else if (lower.includes('thirst')) {
        entry = buildEntry('Thirst');
      } else if (lower.includes('vision') || lower.includes('blurry')) {
        entry = buildEntry('Vision');
      } else if (lower.includes('taste') || lower.includes('smell')) {
        entry = buildEntry('TasteSmell');
      }

      const key = symptom.trim().toLowerCase();
      if (entry && !seen.has(key)) {
        seen.add(key);
        remedies.push({ symptom: symptom.trim(), ...entry });
      }
    });

    return remedies;
  };

  const dailyCareGuide = getDailyCareGuide(predictedConditionName);
  const symptomRemedies = getSymptomRemedies(reportedSymptomsList);

  const dailyCareIcons = [BedDouble, Droplets, Coffee, Wind];

  const getSymptomIcon = (symptom: string) => {
    const lower = symptom.toLowerCase();
    if (lower.includes('cough') || lower.includes('throat') || lower.includes('breathing') || lower.includes('wheez')) return Stethoscope;
    if (lower.includes('fever') || lower.includes('tired') || lower.includes('fatigue') || lower.includes('body pain') || lower.includes('joint pain') || lower.includes('muscle')) return HeartPulse;
    return ShieldPlus;
  };

  const previousSymptoms = comparison?.previousSymptoms || [];
  const currentSymptoms = analysis.symptoms || [];
  const previousRecordTime = comparison?.previousDate
    ? new Date(comparison.previousDate).getTime()
    : NaN;
  const currentRecordTime = new Date(analysis.created_at).getTime();
  const hasPreviousRecord =
    Boolean(comparison?.hasPrevious) &&
    previousSymptoms.length > 0 &&
    Number.isFinite(previousRecordTime) &&
    Number.isFinite(currentRecordTime) &&
    previousRecordTime < currentRecordTime;

  const normalizeSymptoms = (symptoms: string[]) =>
    [...new Set(symptoms.map(symptom => symptom.trim().toLowerCase()).filter(Boolean))].sort();

  const previousSymptomKeys = normalizeSymptoms(previousSymptoms);
  const currentSymptomKeys = normalizeSymptoms(currentSymptoms);
  const noSymptomChanges =
    hasPreviousRecord &&
    previousSymptomKeys.length === currentSymptomKeys.length &&
    previousSymptomKeys.every((symptom, idx) => symptom === currentSymptomKeys[idx]);

  const getSelfCareChecklist = (condition: string) => {
    const lowerCondition = condition.toLowerCase();
    if (lowerCondition.includes('common cold')) {
      return [
        { id: 'fluids', text: 'Drink enough fluids throughout the day' },
        { id: 'rest', text: 'Get adequate rest' },
        { id: 'monitor', text: 'Monitor symptoms and note any changes' },
      ];
    } else if (lowerCondition.includes('migraine')) {
      return [
        { id: 'quiet', text: 'Rest in a quiet, dark environment' },
        { id: 'fluids', text: 'Drink fluids to stay hydrated' },
        { id: 'triggers', text: 'Record possible headache triggers (foods, stress, sleep)' },
      ];
    } else if (lowerCondition.includes('gastroenteritis')) {
      return [
        { id: 'sips', text: 'Take small, frequent sips of fluids' },
        { id: 'dehydration', text: 'Monitor for signs of dehydration (dizziness, dry mouth)' },
      ];
    } else if (lowerCondition.includes('pneumonia')) {
      return [
        { id: 'advice', text: "Follow the healthcare professional's advice" },
        { id: 'monitor', text: 'Monitor symptoms closely and note changes' },
      ];
    } else if (lowerCondition.includes('diabetes')) {
      return [
        { id: 'advice', text: "Follow the healthcare professional's advice" },
        { id: 'testing', text: 'Arrange appropriate blood glucose testing when recommended' },
      ];
    } else {
      return [
        { id: 'rest', text: 'Rest and stay hydrated' },
        { id: 'monitor', text: 'Monitor symptoms and changes' },
      ];
    }
  };

  const checklistItems = getSelfCareChecklist(predictedConditionName);
  const checklistKey = `selfcare-checklist-${analysis.id || predictedConditionName}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(checklistKey);
      if (saved) {
        setSelfCareChecklist(JSON.parse(saved));
      }
    } catch (e) {
      // ignore
    }
  }, [checklistKey]);

  const toggleChecklistItem = (id: string) => {
    setSelfCareChecklist(prev => {
      const updated = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(checklistKey, JSON.stringify(updated));
      } catch (e) {
        // ignore
      }
      return updated;
    });
  };

  const completedCount = checklistItems.filter(item => selfCareChecklist[item.id]).length;
  const totalCount = checklistItems.length;
  const tasksCompletedText = t('tasksCompleted')
    .replace('{completed}', String(completedCount))
    .replace('{total}', String(totalCount));

  return (
    <div className="w-full flex-1 overflow-y-auto">
      {/* Centered Content Container with max-width: 1280px */}
      <div className="w-full max-w-[1280px] mx-auto px-6 sm:px-8 py-6 flex flex-col gap-6">
        {/* ================================================== */}
        {/* PAGE HEADER */}
        {/* ================================================== */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          {/* Left: Navigation & Titles */}
          <div>
            <button
              type="button"
              onClick={onBack}
              className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t('backToDashboard')}</span>
            </button>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {t('explainableAiHealthInsight')}
            </h1>
          </div>

          {/* Right: Action Buttons Row */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleSpeak}
              className={`px-3.5 py-2 bg-white border rounded-xl text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer ${
                isSpeaking
                  ? 'border-blue-400 text-blue-700 bg-blue-50/50'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
              }`}
              title={isSpeaking ? (t('voiceReadPlaying') || 'Stop Voice Read') : t('voiceRead')}
            >
              <Volume2 className={`w-4 h-4 shrink-0 ${isSpeaking ? 'text-blue-700 animate-pulse' : 'text-blue-600'}`} />
              <span>{isSpeaking ? (t('voiceReadPlaying') || 'Stop Voice Read') : t('voiceRead')}</span>
            </button>

            <button
              type="button"
              onClick={() => downloadHealthReportPDF(analysis, user)}
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 hover:border-slate-300 transition-colors flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-slate-600 shrink-0" />
              <span>{t('downloadPdf')}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 hover:border-slate-300 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-slate-600 shrink-0" />
              <span>{copiedLink ? t('linkCopied') : t('share')}</span>
            </button>

            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2 bg-blue-600 rounded-xl text-xs font-semibold text-white shadow-sm shadow-blue-200 flex items-center gap-2 hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <BookmarkPlus className="w-4 h-4 shrink-0" />
              <span>{t('savedToHistory')}</span>
            </button>
          </div>
        </div>

        {/* ================================================== */}
        {/* YOUR HEALTH SUMMARY */}
        {/* ================================================== */}
        <div className="w-full bg-white rounded-2xl p-6 sm:px-7 sm:py-6 border border-slate-200 shadow-xs flex flex-col gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-600" />
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-blue-700">
                {t('yourHealthSummary')}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight mb-2">
              {isModelConnected ? predictedConditionName : (analysis.mlPredictionSystem?.statusLabel || 'Health Pattern')}
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {isModelConnected ? getSimpleExplanation(predictedConditionName) : (analysis.mlPredictionSystem?.statusDetail || 'Your symptoms have been reviewed. Please see the guidance below for more information.')}
            </p>
          </div>
        </div>

        {/* ================================================== */}
        {/* SECTION 1: DAILY CARE GUIDE */}
        {/* ================================================== */}
        <div className="w-full bg-white rounded-2xl p-6 sm:px-7 sm:py-6 border border-slate-200 shadow-xs flex flex-col gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-700">
                {t('dailyCareEyebrow')}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {t('dailyCareTitle')}
            </h2>
            {isModelConnected && (
              <p className="text-xs text-slate-500 mt-1">
                {t('dailyCareBasedOnResults')} <span className="font-semibold text-slate-700">{predictedConditionName}</span>
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {dailyCareGuide.map((item, idx) => {
              const Icon = dailyCareIcons[idx] || BedDouble;
              return (
                <div
                  key={item.title}
                  className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-100 flex items-start gap-3"
                >
                  <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed mt-1">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-100 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-600 leading-relaxed">
              {t('dailyCareNotice')}
            </p>
          </div>
        </div>

        {/* ================================================== */}
        {/* SECTION 2: TRADITIONAL HOME REMEDIES BY SYMPTOM */}
        {/* ================================================== */}
        <div className="w-full bg-amber-50/50 rounded-2xl p-6 sm:px-7 sm:py-6 border border-amber-200/70 shadow-xs flex flex-col gap-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Leaf className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-amber-700">
                {t('remediesEyebrow')}
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
                {t('remediesTitle')}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {t('remediesSubtitle')}
              </p>
            </div>
          </div>

          {symptomRemedies.length > 0 ? (
            <div className="flex flex-col gap-3">
              {symptomRemedies.map(item => {
                const isOpen = expandedRemedy === item.symptom;
                const SymptomIcon = getSymptomIcon(item.symptom);
                return (
                  <div
                    key={item.symptom}
                    className={`rounded-xl overflow-hidden border transition-colors ${
                      isOpen
                        ? 'bg-blue-50/60 border-blue-200'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedRemedy(isOpen ? null : item.symptom)}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                      aria-expanded={isOpen}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isOpen
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <SymptomIcon className="w-4 h-4" />
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          {item.label}
                        </span>
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="border-t border-blue-200/70 grid grid-cols-1 md:grid-cols-3">
                        <div className="px-4 py-4 md:border-r border-blue-200/70">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                              <Leaf className="w-3.5 h-3.5" />
                            </span>
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                              {t('remedySuggested')}
                            </p>
                          </div>
                          <ul className="space-y-1.5">
                            <li className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                              <span className="w-1 h-1 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                              <span>{item.comfort}</span>
                            </li>
                          </ul>
                        </div>

                        <div className="px-4 py-4 border-t md:border-t-0 md:border-r border-blue-200/70">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="w-6 h-6 rounded-md bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                              <Info className="w-3.5 h-3.5" />
                            </span>
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700">
                              {t('remedyHowToUse')}
                            </p>
                          </div>
                          <ul className="space-y-1.5">
                            <li className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                              <span className="w-1 h-1 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                              <span>{item.safeUse}</span>
                            </li>
                          </ul>
                        </div>

                        <div className="px-4 py-4 border-t md:border-t-0 border-blue-200/70">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="w-6 h-6 rounded-md bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                              <AlertTriangle className="w-3.5 h-3.5" />
                            </span>
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                              {t('remedyWhenToSeek')}
                            </p>
                          </div>
                          <ul className="space-y-1.5">
                            <li className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                              <span className="w-1 h-1 rounded-full bg-amber-600 mt-1.5 shrink-0" />
                              <span>{item.seekHelp}</span>
                            </li>
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-white border border-slate-200">
              <p className="text-sm text-slate-500 leading-relaxed">
                {t('remediesEmpty')}
              </p>
            </div>
          )}

          <p className="text-[11px] text-slate-500 italic leading-relaxed">
            {t('remediesDisclaimer')}
          </p>
        </div>

        {/* ================================================== */}
        {/* WHEN TO SEEK MEDICAL HELP */}
        {/* ================================================== */}
        <div className="w-full bg-white rounded-2xl p-6 sm:px-7 sm:py-6 border border-slate-200 shadow-xs flex flex-col gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-amber-700">
                {t('medicalHelpEyebrow')}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {t('medicalHelpTitle')}
            </h2>
          </div>
          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200">
            <ul className="space-y-2 text-sm text-slate-800">
              {homeCareData.whenToSeekHelp.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-600 mt-2 shrink-0" />
                  <span className="leading-relaxed font-medium">{t(item)}</span>
                </li>
              ))}
            </ul>
          </div>
          <SafetyCheckCard safetyCheck={analysis.safetyCheck} />
        </div>

        {/* ================================================== */}
        {/* MY DAILY SELF-CARE CHECKLIST */}
        {/* ================================================== */}
        <div className="w-full bg-white rounded-2xl p-6 sm:px-7 sm:py-6 border border-slate-200 shadow-xs flex flex-col gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-700">
                {t('selfCareEyebrow')}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {t('dailySelfCareChecklist')}
            </h2>
            {isModelConnected && (
              <p className="text-xs text-slate-500 mt-1">
                For: <span className="font-semibold text-slate-700">{predictedConditionName}</span>
              </p>
            )}
          </div>
          <div className="p-4 rounded-xl bg-emerald-50/40 border border-emerald-100/90">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold text-slate-800">
                {tasksCompletedText}
              </span>
              <div className="w-24 bg-slate-200 rounded-full h-2">
                <div
                  className="bg-emerald-600 h-2 rounded-full transition-all"
                  style={{ width: totalCount > 0 ? `${(completedCount / totalCount) * 100}%` : '0%' }}
                />
              </div>
            </div>
            <div className="space-y-2">
              {checklistItems.map(item => (
                <label key={item.id} className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!selfCareChecklist[item.id]}
                    onChange={() => toggleChecklistItem(item.id)}
                    className="mt-1 w-4 h-4 text-emerald-600 border-slate-300 rounded focus:ring-emerald-500"
                  />
                  <span className={`text-sm leading-relaxed ${selfCareChecklist[item.id] ? 'text-slate-500 line-through' : 'text-slate-700'}`}>
                    {item.text}
                  </span>
                </label>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-emerald-100/80 italic">
              Checklist completion tracks activities only and does not measure medical recovery.
            </p>
          </div>
        </div>

        {/* ================================================== */}
        {/* YOUR REPORTED SYMPTOMS */}
        {/* ================================================== */}
        <div className="w-full bg-white rounded-2xl p-6 sm:px-7 sm:py-6 border border-slate-200 shadow-xs flex flex-col gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <FileText className="w-4 h-4 text-slate-600" />
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-700">
                {t('yourInformation')}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {t('yourReportedSymptoms')}
            </h2>
          </div>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs font-semibold text-slate-700 mb-2">Symptoms</p>
              {reportedSymptomsList.length > 0 ? (
                <ul className="space-y-1">
                  {reportedSymptomsList.map((sym, idx) => (
                    <li key={idx} className="flex items-center gap-2 text-sm text-slate-800">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                      <span>{sym}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">No symptoms listed.</p>
              )}
            </div>
            <div className="sm:w-48 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs font-semibold text-slate-700 mb-2">Duration</p>
              <p className="text-sm text-slate-800 font-medium">{symptomDuration}</p>
            </div>
          </div>
        </div>

        {/* ================================================== */}
        {/* WHY THIS RESULT APPEARED */}
        {/* ================================================== */}
        {isModelConnected ? (
          <div className="w-full bg-white rounded-2xl p-6 sm:px-7 sm:py-6 border border-slate-200 shadow-xs flex flex-col gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <Activity className="w-4 h-4 text-blue-600" />
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-blue-700">
                  Explanation
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Why This Result Appeared
              </h2>
            </div>
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-blue-50/40 border border-blue-100">
                <p className="text-sm font-semibold text-slate-900 mb-2">Predicted pattern: {predictedConditionName}</p>
                <p className="text-sm text-slate-700 leading-relaxed mb-3">
                  {getSimpleExplanation(predictedConditionName)}
                </p>
                {reportedSymptomsList.length > 0 && (
                  <div className="mb-3">
                    <p className="text-xs font-semibold text-slate-800 mb-1.5">Your symptoms that were considered:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {reportedSymptomsList.map((sym, idx) => (
                        <span key={idx} className="px-2 py-0.5 bg-white border border-slate-200 text-slate-700 rounded-md text-xs">
                          {sym}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <p className="text-sm text-slate-700 leading-relaxed">
                  The symptoms you selected were reviewed together to see which pattern they most commonly align with. This is based on general symptom patterns, not a direct one-to-one cause.
                </p>
                {analysis.mlPredictionSystem?.featureAttributions && analysis.mlPredictionSystem.featureAttributions.length > 0 && analysis.mlPredictionSystem.status === 'connected' && (
                  <div className="mt-3 pt-3 border-t border-blue-100">
                    <p className="text-xs font-semibold text-slate-800 mb-1.5">Relevant symptom considerations (from available data):</p>
                    <ul className="space-y-1">
                      {analysis.mlPredictionSystem.featureAttributions.slice(0, 3).map((attr, idx) => (
                        <li key={idx} className="text-xs text-slate-700">
                          <span className="font-medium">{attr.symptom}</span>
                          {attr.explanation && <span className="text-slate-600"> - {attr.explanation}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
            <p className="text-xs text-slate-500 italic">
              This is an AI-generated estimate, not a confirmed diagnosis. Other conditions may cause similar symptoms.
            </p>
            {analysis.mlPredictionSystem?.status === 'connected' && (
              <p className="text-xs text-slate-500 italic">{t('modelNotCalibratedNotice')}</p>
            )}
          </div>
        ) : (
          <div className="w-full bg-white rounded-2xl p-6 sm:px-7 sm:py-6 border border-slate-200 shadow-xs flex flex-col gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <Activity className="w-4 h-4 text-blue-600" />
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-blue-700">
                  Explanation
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Why This Result Appeared
              </h2>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">
              {analysis.mlPredictionSystem?.statusDetail || 'A prediction is not available for these symptoms right now. We cannot provide a specific explanation without a valid prediction.'}
            </p>
            {analysis.mlPredictionSystem?.status === 'offline_rule_fallback' && (
              <div className="mt-2 space-y-2">
                {analysis.mlPredictionSystem?.statusLabel === 'No Recognized Model Features' && (
                  <p className="text-xs text-slate-700">{t('noModelFeaturesBody')}</p>
                )}
                {analysis.mlPredictionSystem?.statusLabel === 'Model Output Not Usable For This Input' && (
                  <p className="text-xs text-slate-700">{t('insufficientInfoBody')}</p>
                )}
                {(analysis.mlPredictionSystem?.statusLabel === 'Trained Model Not Applied') && (
                  <p className="text-xs text-slate-700">{t('predictionFailedBody')}</p>
                )}
                {analysis.mlPredictionSystem?.unmappedSymptoms && analysis.mlPredictionSystem.unmappedSymptoms.length > 0 && (
                  <p className="text-xs text-slate-600">
                    {t('unsupportedSymptomsExplained')} {analysis.mlPredictionSystem.unmappedSymptoms.join(', ')}
                  </p>
                )}
              </div>
            )}
            <p className="text-xs text-slate-500 italic">
              This is an AI-generated estimate, not a confirmed diagnosis. Other conditions may cause similar symptoms.
            </p>
            <p className="text-xs text-amber-700/90">{t('urgentSymptomsCaution')}</p>
          </div>
        )}

        {/* ================================================== */}
        {/* DAILY HEALTH PROGRESS */}
        {/* ================================================== */}
        <div className="w-full bg-white rounded-2xl p-6 sm:px-7 sm:py-6 border border-slate-200 shadow-xs flex flex-col gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <Activity className="w-4 h-4 text-indigo-600" />
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-indigo-700">
                {t('progressEyebrow')}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {t('dailyHealthProgress')}
            </h2>
          </div>
          {isComparisonLoading ? (
            <p className="text-sm text-slate-500">Checking saved records...</p>
          ) : hasPreviousRecord ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Previous record
                    </span>
                    {comparison?.previousDate && (
                      <span className="text-[10px] text-slate-400 font-medium">
                        {new Date(comparison.previousDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {previousSymptoms.map((sym, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold"
                      >
                        {sym}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                      Current record
                    </span>
                    <span className="text-[10px] text-indigo-600 font-medium">
                      {new Date(analysis.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {currentSymptoms.map((sym, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-900 text-xs font-semibold"
                      >
                        {sym}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              {noSymptomChanges ? (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600">
                  No symptom changes were recorded between these assessments.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200/60">
                    <span className="font-bold text-amber-900">Newly reported: </span>
                    <span className="text-amber-800">
                      {(comparison?.newSymptoms || []).length > 0
                        ? comparison?.newSymptoms.join(', ')
                        : 'None'}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-700">No longer reported: </span>
                    <span className="text-slate-600">
                      {(comparison?.resolvedSymptoms || []).length > 0
                        ? comparison?.resolvedSymptoms.join(', ')
                        : 'None'}
                    </span>
                  </div>
                </div>
              )}
              {comparison?.note && (
                <p className="text-[11px] text-slate-500 leading-relaxed italic">
                  {comparison.note}
                </p>
              )}
            </>
          ) : (
            <div className="p-5 bg-slate-50 rounded-xl border border-slate-200/80 text-center flex flex-col items-center justify-center py-7">
              <Clock className="w-6 h-6 text-slate-400 mb-2" />
              <p className="text-sm text-slate-700 leading-relaxed">
                No previous record available. Complete another assessment on a later day to compare your symptoms.
              </p>
            </div>
          )}
        </div>

        {/* ================================================== */}
        {/* VIEW AI MODEL DETAILS (COLLAPSIBLE) */}
        {/* ================================================== */}
        <div className="w-full bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setShowAiModelDetails(!showAiModelDetails)}
            className="w-full px-6 sm:px-7 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-800">View AI Model Details</span>
              <span className="text-[10px] text-slate-500">(For supervisors and demonstrations)</span>
            </div>
            {showAiModelDetails ? (
              <ChevronUp className="w-5 h-5 text-slate-600" />
            ) : (
              <ChevronDown className="w-5 h-5 text-slate-600" />
            )}
          </button>
          {showAiModelDetails && (
            <div className="px-6 sm:px-7 pb-6 flex flex-col gap-4 border-t border-slate-100">
              <div className="pt-4">
                <PersonalizedInsightCard
                  insight={analysis.healthInsight}
                  confidence={analysis.confidence}
                  onOpenConfidenceInfo={() => setShowConfidenceModal(true)}
                  insightUpdated={analysis.insightUpdated}
                  updateReason={analysis.updateReason}
                  reportedSymptoms={analysis.symptoms}
                  duration={analysis.patientDetails?.duration}
                  mlPredictionSystem={analysis.mlPredictionSystem}
                />
              </div>
              <FiveDiseaseComparisonCard
                diseaseScores={analysis.mlPredictionSystem?.fiveDiseaseScores || []}
                modelName={analysis.mlPredictionSystem?.modelName || t('fiveDiseaseModelName')}
                status={analysis.mlPredictionSystem?.status || (analysis.mlPredictionSystem?.fiveDiseaseScores?.length ? 'connected' : 'offline_rule_fallback')}
                statusLabel={analysis.mlPredictionSystem?.statusLabel}
                statusDetail={analysis.mlPredictionSystem?.statusDetail}
                unmappedSymptoms={analysis.mlPredictionSystem?.unmappedSymptoms || []}
              />
            </div>
          )}
        </div>

        {/* ================================================== */}
        {/* 5. NEXT-STEP NAVIGATOR (FULL WIDTH) */}
        {/* ================================================== */}
        <NextStepNavigatorCard nextSteps={analysis.nextSteps} />

        {/* ================================================== */}
        {/* 5. POSSIBLE HEALTH PATTERNS (FULL WIDTH, 2 COLS) */}
        {/* ================================================== */}
        <PossiblePatternsList
          patterns={patterns}
          onExplainPattern={pattern => setSelectedPatternForExplain(pattern)}
        />

        {/* ================================================== */}
        {/* 6. IMPROVE YOUR HEALTH INSIGHT (FULL WIDTH, 2 COLS) */}
        {/* ================================================== */}
        {analysis.followUpQuestions && analysis.followUpQuestions.length > 0 && (
          <FollowUpQuestionsCard
            questions={analysis.followUpQuestions}
            existingAnswers={analysis.followUpAnswers}
            onSubmitAnswers={handleFollowUpSubmit}
            isUpdating={isUpdatingFollowUp}
            insightUpdated={analysis.insightUpdated}
          />
        )}
      </div>

      {/* Interactive Explanation Modal */}
      <ExplainResultModal
        pattern={selectedPatternForExplain}
        onClose={() => setSelectedPatternForExplain(null)}
      />

      {/* Confidence & Uncertainty Modal */}
      {showConfidenceModal && (
        <ConfidenceModal
          confidence={analysis.confidence}
          onClose={() => setShowConfidenceModal(false)}
        />
      )}
    </div>
  );
};
