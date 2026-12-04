import React, { useMemo, useState } from 'react';
import {
  Search,
  Check,
  Plus,
  Stethoscope,
  Sparkles,
  AlertCircle,
  Activity,
} from 'lucide-react';
import { VoiceInputButton } from '../components/VoiceInputButton';
import { apiAnalyzeSymptoms } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { simplifySymptomName } from '../utils/patientLanguage';
import {
  symptomAlreadyExists,
  validateSymptomName,
} from '../utils/symptomValidation';

interface SymptomAnalysisPageProps {
  onAnalysisComplete: (analysisRecord: any) => void;
}

const COMMON_SYMPTOMS = [
  'Fever',
  'Cough',
  'Headache',
  'Fatigue',
  'Sore throat',
  'Nausea',
  'Vomiting',
  'Stomach pain',
  'Chest discomfort',
  'Shortness of breath',
  'Dizziness',
  'Body pain',
  'Joint pain',
  'Skin rash',
  'Abdominal pain',
  'Diarrhea',
  'Loss of taste or smell',
  'Wheezing',
  'Excessive thirst',
  'Blurry vision',
  // Common Cold
  'Sneezing',
  'Runny nose',
  'Nasal congestion',
  // Migraine
  'Visual disturbances',
  // Gastroenteritis
  'Abdominal cramps',
  'Dehydration',
  // Pneumonia
  'Chest pain',
  'Difficulty breathing',
  'Chills',
  // Diabetes
  'Frequent urination',
  'Increased hunger',
];

export const SymptomAnalysisPage: React.FC<SymptomAnalysisPageProps> = ({ onAnalysisComplete }) => {
  const { t, language } = useLanguage();

  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [customSymptoms, setCustomSymptoms] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [customSymptomError, setCustomSymptomError] = useState('');
  const [description, setDescription] = useState('');
  const [age, setAge] = useState<number | ''>(32);
  const [gender, setGender] = useState('Female');
  const [duration, setDuration] = useState('2 days');
  const [severityInput, setSeverityInput] = useState('Moderate');
  const [existingConditions, setExistingConditions] = useState('');
  const [allergies, setAllergies] = useState('');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState(0);
  const [error, setError] = useState('');

  const toggleSymptom = (sym: string) => {
    setSelectedSymptoms(prev =>
      prev.includes(sym) ? prev.filter(s => s !== sym) : [...prev, sym]
    );
  };

  /**
   * Every symptom button that is currently available: the predefined library
   * plus the symptoms the user created during this session.
   */
  const availableSymptoms = useMemo(
    () => [...COMMON_SYMPTOMS, ...customSymptoms],
    [customSymptoms]
  );

  const trimmedSearch = searchTerm.trim();
  const searchMatchesExistingSymptom = symptomAlreadyExists(
    trimmedSearch,
    availableSymptoms
  );
  const searchValidation = trimmedSearch
    ? validateSymptomName(trimmedSearch)
    : null;
  /**
   * A symptom name that is not part of the library yet. It is only offered as
   * a new button when the entered text is valid and does not already exist.
   */
  const customSymptomCandidate =
    trimmedSearch &&
    !searchMatchesExistingSymptom &&
    searchValidation?.valid
      ? searchValidation.value
      : null;

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);

    const trimmed = value.trim();
    if (!trimmed) {
      setCustomSymptomError('');
      return;
    }

    const validation = validateSymptomName(trimmed);
    if (!validation.valid) {
      setCustomSymptomError(t(validation.errorKey || 'customSymptomErrorEmpty'));
      return;
    }

    setCustomSymptomError('');
  };

  const addCustomSymptom = (name: string) => {
    const validation = validateSymptomName(name);
    if (!validation.valid) {
      setCustomSymptomError(t(validation.errorKey || 'customSymptomErrorEmpty'));
      return;
    }

    if (symptomAlreadyExists(validation.value, availableSymptoms)) {
      setCustomSymptomError(t('customSymptomErrorDuplicate'));
      return;
    }

    setCustomSymptoms(prev => [...prev, validation.value]);
    setSelectedSymptoms(prev =>
      symptomAlreadyExists(validation.value, prev) ? prev : [...prev, validation.value]
    );
    setSearchTerm('');
    setCustomSymptomError('');
  };

  const handleVoiceTranscript = (text: string) => {
    setDescription(prev => (prev ? `${prev} ${text}` : text));
  };

  const [showAllSymptoms, setShowAllSymptoms] = useState(false);

  const PRIMARY_SYMPTOMS = [
    'Fever',
    'Cough',
    'Headache',
    'Fatigue',
    'Sore throat',
    'Nausea',
    'Vomiting',
    'Stomach pain',
    'Chest discomfort',
    'Shortness of breath',
    'Dizziness',
    'Body pain',
    'Abdominal pain',
    'Diarrhea',
    'Loss of taste or smell',
  ];

  const baseFilteredSymptoms = availableSymptoms.filter(s => {
    const localized = simplifySymptomName(s, language).toLowerCase();
    const query = searchTerm.trim().toLowerCase();
    return s.toLowerCase().includes(query) || localized.includes(query);
  });

  const filteredSymptoms = showAllSymptoms
    ? baseFilteredSymptoms
    : baseFilteredSymptoms.filter(s => PRIMARY_SYMPTOMS.includes(s) || customSymptoms.includes(s) || selectedSymptoms.includes(s));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (selectedSymptoms.length === 0 && !description.trim()) {
      setError(t('emptyInputError') || t('selectSymptomPrompt'));
      return;
    }

    setIsAnalyzing(true);
    setAnalysisStep(1);

    // Step animation loop
    const stepTimer = setInterval(() => {
      setAnalysisStep(prev => (prev < 4 ? prev + 1 : prev));
    }, 800);

    try {
      const res = await apiAnalyzeSymptoms({
        symptoms: selectedSymptoms,
        customSymptoms: customSymptoms.filter(symptom =>
          selectedSymptoms.includes(symptom)
        ),
        description,
        age: age ? Number(age) : undefined,
        gender,
        duration,
        severityInput,
        existingConditions,
        allergies,
        language,
      });

      clearInterval(stepTimer);
      setIsAnalyzing(false);
      onAnalysisComplete(res.analysis);
    } catch (err: any) {
      clearInterval(stepTimer);
      setIsAnalyzing(false);
      setError(err.message || 'Unable to analyze symptoms. Please try again.');
    }
  };

  if (isAnalyzing) {
    return (
      <div className="flex-1 p-8 flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white mb-6 animate-bounce shadow-lg shadow-blue-200">
          <Activity className="w-8 h-8" />
        </div>

        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          {t('analyzingSymptoms')}
        </h2>

        <div className="mt-8 w-full max-w-sm bg-slate-100 h-2 rounded-full overflow-hidden">
          <div
            className="bg-blue-600 h-full transition-all duration-500"
            style={{ width: `${(analysisStep / 4) * 100}%` }}
          ></div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 sm:p-8 overflow-y-auto max-w-5xl mx-auto w-full">
      <div className="mb-6">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center">
            <Stethoscope className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{t('symptomAnalysisEngine')}</h1>
        </div>
        <p className="text-slate-500 text-xs mt-1">
          {t('symptomAnalysisSubtitle')}
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-red-700 text-xs">
          <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Search & Select Symptoms */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              {t('selectSymptomsTitle')}
            </h3>
            <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
              {selectedSymptoms.length} {t('selectedBadge')}
            </span>
          </div>

          <div className="relative mb-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => handleSearchChange(e.target.value)}
              placeholder={t('searchSymptomsPlaceholder')}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <p className="text-[11px] text-slate-400 mb-3">{t('customSymptomHint')}</p>

          {/* Dynamic custom symptom button (appears for symptoms that are not in the library) */}
          {trimmedSearch && !searchMatchesExistingSymptom && (
            <div className="mb-3">
              {customSymptomCandidate ? (
                <button
                  type="button"
                  onClick={() => addCustomSymptom(customSymptomCandidate)}
                  title={t('addCustomSymptom')}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer bg-blue-50 text-blue-700 border border-dashed border-blue-300 hover:bg-blue-100"
                >
                  <Plus className="w-3.5 h-3.5 text-blue-500" />
                  <span>{customSymptomCandidate}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-blue-500">
                    {t('addCustomSymptom')}
                  </span>
                </button>
              ) : (
                <p className="text-[11px] text-red-600 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {customSymptomError || t('customSymptomErrorEmpty')}
                  </span>
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-1">
            {filteredSymptoms.map(sym => {
              const isSelected = selectedSymptoms.includes(sym);
              return (
                <button
                  key={sym}
                  type="button"
                  onClick={() => toggleSymptom(sym)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {isSelected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5 text-slate-400" />}
                  <span>{simplifySymptomName(sym, language)}</span>
                </button>
              );
            })}
          </div>
          {!searchTerm.trim() && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAllSymptoms(prev => !prev)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:border-blue-300 hover:text-blue-600 bg-white transition-all"
              >
                {showAllSymptoms ? t('showLessSymptoms') : t('showMoreSymptoms')}
              </button>
            </div>
          )}
        </div>

        {/* Section 2: Natural Language Description + Voice Dictation */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              {t('describeSymptomsTitle')}
            </h3>
            <VoiceInputButton onTranscript={handleVoiceTranscript} />
          </div>

          <textarea
            rows={3}
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder={t('describeSymptomsPlaceholder')}
            className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          ></textarea>
        </div>

        {/* Section 3: Patient Information & Duration */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4">
            {t('patientClinicalContext')}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('age')}</label>
              <input
                type="number"
                value={age}
                onChange={e => setAge(e.target.value ? Number(e.target.value) : '')}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('gender')}</label>
              <select
                value={gender}
                onChange={e => setGender(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="Female">{t('female')}</option>
                <option value="Male">{t('male')}</option>
                <option value="Other">{t('other')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('duration')}</label>
              <input
                type="text"
                value={duration}
                onChange={e => setDuration(e.target.value)}
                placeholder={t('durationPlaceholder')}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('subjectiveSeverity')}</label>
              <select
                value={severityInput}
                onChange={e => setSeverityInput(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="Low">{t('severityLow')}</option>
                <option value="Moderate">{t('severityModerate')}</option>
                <option value="High">{t('severityHigh')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('existingConditionsLabel')}</label>
              <input
                type="text"
                value={existingConditions}
                onChange={e => setExistingConditions(e.target.value)}
                placeholder={t('existingConditionsPlaceholder')}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('allergiesLabel')}</label>
              <input
                type="text"
                value={allergies}
                onChange={e => setAllergies(e.target.value)}
                placeholder={t('allergiesPlaceholder')}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="px-8 py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-lg shadow-blue-200 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{t('analyzeSymptoms')}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
