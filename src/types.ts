export interface User {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  date_of_birth?: string;
  gender?: string;
  role?: 'user' | 'admin';
}

export interface PossibleCondition {
  name: string;
  probability: number;
  matching_symptoms?: string[];
  reason: string;
}

export interface Recommendations {
  general_guidance: string[];
  prevention: string[];
  doctor_consultation: string;
}

export interface ExplanationDetails {
  symptomsConsidered: string[];
  durationConsidered: string;
  importantFeatures: string;
  missingFeatures: string;
  overlapReason: string;
  whyNotDiagnosis: string;
}

export interface PossibleHealthPattern {
  name: string;
  matchLevel: 'HIGH MATCH' | 'MODERATE MATCH' | 'LOW MATCH';
  matchPercentage: number;
  supportingSymptoms: string[];
  whyIdentified: string;
  uncertaintyNote: string;
  explanationDetails: ExplanationDetails;
}

export interface HealthInsight {
  title: string;
  patternMatchLevel: 'High' | 'Moderate' | 'Low';
  summary: string;
  primaryPattern: string;
  disclaimerText: string;
}

export interface SymptomPatternNode {
  id: string;
  label: string;
  type: 'symptom' | 'pattern' | 'system';
  severity?: string;
}

export interface SymptomPatternConnection {
  from: string;
  to: string;
  label?: string;
  strength?: number;
}

export interface SymptomPatternData {
  nodes: SymptomPatternNode[];
  connections: SymptomPatternConnection[];
  patternTitle: string;
}

export interface TimelineItem {
  timeframe: string;
  symptoms: string[];
  notes: string;
  phase: string;
}

export interface ConfidenceInfo {
  level: 'High' | 'Moderate' | 'Low';
  score: number;
  explanation: string;
  disclaimer: string;
}

export interface SafetyCheck {
  hasEmergencySigns: boolean;
  statusMessage: string;
  flaggedItems: string[];
  guidance: string;
}

export interface NextStepNavigator {
  now: string[];
  next: string[];
  urgent: string[];
}

export interface FollowUpQuestion {
  id: string;
  question: string;
  options: string[];
}

export interface HealthTrendComparison {
  hasPrevious: boolean;
  previousDate?: string;
  previousSymptoms: string[];
  currentSymptoms: string[];
  newSymptoms: string[];
  resolvedSymptoms: string[];
  profileChange: 'More symptoms reported' | 'Fewer symptoms reported' | 'Similar' | 'Changed';
  note: string;
}

export interface PatientDetails {
  age?: number;
  gender?: string;
  duration?: string;
  description?: string;
  severityInput?: string;
  existingConditions?: string;
  allergies?: string;
}

export interface FiveDiseaseComparisonItem {
  disease: string;
  score: number;
  /** Reported symptoms that the training data associates with this condition. */
  matchingSymptoms: string[];
  /** Number of key features this condition has in the training data. */
  totalKeySymptoms: number;
  /** Key features of this condition measured on the training data. */
  characteristicSymptoms?: string[];
  description: string;
  rank: number;
}

export interface FeatureAttributionItem {
  symptom: string;
  contributionWeight: number;
  impact:
    | 'high_positive'
    | 'moderate_positive'
    | 'neutral'
    | 'negative'
    | 'measurable'
    | 'not_measurable';
  /** False when the model output does not change and no influence can be measured. */
  measurable?: boolean;
  /** Share of the modeled training rows in which the symptom occurs. */
  trainingPrevalence?: number;
  explanation: string;
}

export interface MLPredictionSystem {
  modelName: string;
  modelVersion: string;
  status: 'connected' | 'offline_rule_fallback';
  statusLabel: string;
  predictedCondition: string;
  modelScore: number;
  shortExplanation: string;
  nonDiagnosticNotice: string;
  fiveDiseaseScores: FiveDiseaseComparisonItem[];
  featureAttributions: FeatureAttributionItem[];
  hasAttributionMethod: boolean;
  /** Symptoms that the trained model could map to a real feature column. */
  mappedSymptoms?: string[];
  /** Symptoms kept as user reported information only (no trained feature). */
  unmappedSymptoms?: string[];
  /** False when the reported symptoms do not change the model output at all. */
  reportedSymptomsAffectPrediction?: boolean;
  /** Honest note about what the model score is based on. */
  evidenceNote?: string;
  /** Reason why the model output could not be used for this report. */
  statusDetail?: string;
  /** Human readable reason when the trained model could not be applied. */
  modelNotice?: string;
}

export interface AnalysisRecord {
  id: string;
  user_id: string;
  symptoms: string[];
  /** Symptoms that the user created manually and that are not part of the predefined library. */
  customSymptoms?: string[];
  possible_conditions: PossibleCondition[];
  severity: 'Low' | 'Moderate' | 'High' | 'Emergency';
  recommendations: Recommendations;
  ai_explanation: string;
  red_flags: string[];
  language?: string;
  created_at: string;
  // Enhanced Explainable AI fields
  patientDetails?: PatientDetails;
  healthInsight?: HealthInsight;
  symptomPattern?: SymptomPatternData;
  timeline?: TimelineItem[];
  possiblePatterns?: PossibleHealthPattern[];
  confidence?: ConfidenceInfo;
  safetyCheck?: SafetyCheck;
  nextSteps?: NextStepNavigator;
  followUpQuestions?: FollowUpQuestion[];
  followUpAnswers?: Record<string, string>;
  comparison?: HealthTrendComparison;
  insightUpdated?: boolean;
  updateReason?: string;
  mlPredictionSystem?: MLPredictionSystem;
}

export interface ChatMessage {
  id: string;
  user_id: string;
  message: string;
  response: string;
  created_at: string;
}

export interface LabFinding {
  parameter: string;
  value: string;
  unit: string;
  reference_range: string;
  status: 'Normal' | 'High' | 'Low' | 'Attention';
}

export interface SimplifiedTerm {
  term: string;
  definition: string;
}

export interface ReportAnalysisResult {
  summary: string;
  findings: LabFinding[];
  simplified_terms: SimplifiedTerm[];
  abnormal_values: string[];
  doctor_questions: string[];
  disclaimer: string;
}

export interface MedicalReportRecord {
  id: string;
  user_id: string;
  file_name: string;
  file_type: string;
  extracted_text: string;
  analysis_result: ReportAnalysisResult;
  created_at: string;
}

export type SupportedLanguage = 'en' | 'ta' | 'hi' | 'te' | 'ml' | 'kn';

export interface LanguageOption {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
}
