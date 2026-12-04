import {
  PossibleCondition,
  PossibleHealthPattern,
  HealthInsight,
  SymptomPatternData,
  TimelineItem,
  ConfidenceInfo,
  SafetyCheck,
  NextStepNavigator,
  FollowUpQuestion,
} from '../src/types';
export interface MLPredictionResult {
  isModelAvailable: boolean;
  modelLabel: string;
  healthInsight: HealthInsight;
  symptomPattern: SymptomPatternData;
  timeline: TimelineItem[];
  possiblePatterns: PossibleHealthPattern[];
  confidence: ConfidenceInfo;
  safetyCheck: SafetyCheck;
  nextSteps: NextStepNavigator;
  followUpQuestions: FollowUpQuestion[];
  possible_conditions: PossibleCondition[];
  calculated_severity: 'Low' | 'Moderate' | 'High' | 'Emergency';
  red_flags: string[];
}

/**
 * Emergency warning groups.
 *
 * The keywords are matched against every reported symptom - including
 * symptoms the user created manually in the search box - and against the free
 * text description. This keeps the emergency check active for custom symptom
 * names such as "Chest pain" or "Difficulty breathing".
 */
const EMERGENCY_WARNING_GROUPS: Array<{ keywords: string[]; message: string }> = [
  {
    keywords: [
      'chest discomfort',
      'chest pain',
      'severe chest',
      'difficulty breathing',
      'shortness of breath',
      'breathlessness',
      'cannot breathe',
      'blue lips',
    ],
    message:
      'Chest discomfort or difficulty breathing reported — requires urgent emergency medical evaluation.',
  },
  {
    keywords: [
      'stiff neck',
      'confusion',
      'loss of consciousness',
      'unconscious',
      'seizure',
      'slurred speech',
    ],
    message:
      'Neurological red flag symptoms detected (severe stiffness/altered awareness).',
  },
  {
    keywords: ['severe bleeding', 'uncontrolled bleeding', 'heavy bleeding'],
    message:
      'Severe bleeding reported — requires urgent emergency medical evaluation.',
  },
];

export class PredictionService {
  /**
   * Safe symptom feature heuristic engine.
   * Generates Explainable AI Health Insights, pattern mappings, timelines,
   * follow-up prompts, and safety checks.
   * It never produces machine learning scores: the trained disease prediction
   * model is executed separately by the ML model service.
   */

  static predict(
    symptoms: string[],
    age?: number,
    gender?: string,
    duration = '2 days',
    description?: string,
    followUpAnswers?: Record<string, string>
  ): MLPredictionResult {
    console.log('[Analysis] Prediction service started');
    const lowerSymptoms = symptoms.map(s => s.toLowerCase());
    const desc = (description || '').toLowerCase();

    const redFlags: string[] = [];

    // Check emergency red flags across every reported symptom (including user
    // created custom symptoms) and the free text description.
    const emergencySearchText = [...lowerSymptoms, desc].join(' | ');
    for (const group of EMERGENCY_WARNING_GROUPS) {
      const matched = group.keywords.some(keyword =>
        emergencySearchText.includes(keyword)
      );
      if (matched && !redFlags.includes(group.message)) {
        redFlags.push(group.message);
      }
    }

    let calculated_severity: 'Low' | 'Moderate' | 'High' | 'Emergency' = 'Low';
    if (redFlags.length > 0) {
      calculated_severity = 'Emergency';
    } else if (
      (lowerSymptoms.includes('fever') && (lowerSymptoms.includes('headache') || lowerSymptoms.includes('body pain'))) ||
      lowerSymptoms.includes('fatigue')
    ) {
      calculated_severity = 'Moderate';
    } else if (
      lowerSymptoms.includes('dizziness') ||
      lowerSymptoms.includes('wheezing') ||
      lowerSymptoms.includes('vomiting')
    ) {
      calculated_severity = 'Moderate';
    } else if (lowerSymptoms.length >= 4) {
      calculated_severity = 'High';
    }

    // Determine primary health pattern
    let primaryPatternTitle = 'General Health Pattern';
    let insightTitle = 'Mild non-specific symptom pattern detected';
    let patternMatchLevel: 'High' | 'Moderate' | 'Low' = 'Moderate';

    const isFluLike =
      lowerSymptoms.includes('fever') &&
      (lowerSymptoms.includes('headache') || lowerSymptoms.includes('body pain') || lowerSymptoms.includes('fatigue'));

    const isRespiratory =
      lowerSymptoms.includes('cough') || lowerSymptoms.includes('sore throat') || lowerSymptoms.includes('congestion');

    const isGastro =
      lowerSymptoms.includes('stomach pain') ||
      lowerSymptoms.includes('nausea') ||
      lowerSymptoms.includes('vomiting') ||
      lowerSymptoms.includes('diarrhea');

    if (redFlags.length > 0) {
      primaryPatternTitle = 'Cardiopulmonary / Acute Concern Pattern';
      insightTitle = 'Urgent symptom pattern requiring immediate evaluation';
      patternMatchLevel = 'High';
    } else if (isFluLike && isRespiratory) {
      primaryPatternTitle = 'Viral Upper Respiratory / Influenza-like Pattern';
      insightTitle = 'Flu-like symptom pattern detected';
      patternMatchLevel = 'High';
    } else if (isFluLike) {
      primaryPatternTitle = 'Systemic Viral / Flu-like Illness Pattern';
      insightTitle = 'Flu-like symptom pattern detected';
      patternMatchLevel = 'High';
    } else if (isRespiratory) {
      primaryPatternTitle = 'Upper Airway / Respiratory Pattern';
      insightTitle = 'Upper respiratory symptom pattern detected';
      patternMatchLevel = 'Moderate';
    } else if (isGastro) {
      primaryPatternTitle = 'Gastrointestinal Pattern';
      insightTitle = 'Gastrointestinal symptom pattern detected';
      patternMatchLevel = 'Moderate';
    } else if (lowerSymptoms.includes('headache')) {
      primaryPatternTitle = 'Tension / Cephalgia Pattern';
      insightTitle = 'Headache-associated symptom pattern detected';
      patternMatchLevel = 'Moderate';
    }

    // Build Health Insight
    const healthInsight: HealthInsight = {
      title: insightTitle,
      patternMatchLevel,
      primaryPattern: primaryPatternTitle,
      summary: `Your reported symptoms (${symptoms.join(', ') || 'described manifestations'}) over ${duration} show strong feature correlation with a ${primaryPatternTitle.toLowerCase()}. This is an educational information-based assessment to support informed discussions with your healthcare provider.`,
      disclaimerText:
        'Your reported symptoms overlap with several possible health conditions. This assessment is informational and cannot determine a definitive diagnosis.',
    };

    // Build Possible Health Patterns
    const possiblePatterns: PossibleHealthPattern[] = [];

    if (isFluLike || lowerSymptoms.includes('fever')) {
      possiblePatterns.push({
        name: 'Influenza-like illness / Acute Viral Infection',
        matchLevel: 'HIGH MATCH',
        matchPercentage: 82,
        supportingSymptoms: symptoms.filter(s =>
          ['fever', 'headache', 'body pain', 'fatigue', 'chills'].includes(s.toLowerCase())
        ),
        whyIdentified: 'The reported symptoms overlap with a commonly recognized flu-like symptom pattern.',
        uncertaintyNote:
          'Multiple viral pathogens (including Influenza, Rhinovirus, Adenovirus, or COVID-19) present with identical systemic manifestations.',
        explanationDetails: {
          symptomsConsidered: symptoms,
          durationConsidered: duration || '2 days',
          importantFeatures:
            'Acute onset of elevated temperature paired with generalized muscle aches (myalgia), head pressure, and marked physical fatigue.',
          missingFeatures:
            'Specific diagnostic laboratory panels (e.g. viral antigen swab, complete blood count) and physical clinical auscultation.',
          overlapReason:
            'Systemic cytokine release during early viral immune responses causes fever, headache, and body aches regardless of the exact virus.',
          whyNotDiagnosis:
            'A medical diagnosis requires a clinical physical exam, vital signs measurement, and lab confirmation when indicated.',
        },
      });
    }

    if (isRespiratory || lowerSymptoms.includes('cough') || lowerSymptoms.includes('sore throat')) {
      possiblePatterns.push({
        name: 'Acute Upper Respiratory Tract Irritation',
        matchLevel: isRespiratory && isFluLike ? 'HIGH MATCH' : 'MODERATE MATCH',
        matchPercentage: 74,
        supportingSymptoms: symptoms.filter(s =>
          ['cough', 'sore throat', 'congestion', 'fever', 'fatigue'].includes(s.toLowerCase())
        ),
        whyIdentified: 'Respiratory airway symptoms indicate mucosal immune response in the upper airways.',
        uncertaintyNote:
          'Differentiating between viral pharyngitis, allergic reaction, or bacterial infection requires professional visual throat inspection.',
        explanationDetails: {
          symptomsConsidered: symptoms,
          durationConsidered: duration || '2 days',
          importantFeatures: 'Cough or throat discomfort accompanied by systemic fatigue.',
          missingFeatures: 'Throat swab / culture, lung auscultation, sinus palpation.',
          overlapReason: 'Environmental irritants and common upper respiratory viruses share airway symptoms.',
          whyNotDiagnosis: 'Requires direct inspection of the pharynx and lung sounds by a qualified clinician.',
        },
      });
    }

    if (lowerSymptoms.includes('headache') || lowerSymptoms.includes('fatigue')) {
      possiblePatterns.push({
        name: 'Tension / Physiological Fatigue Pattern',
        matchLevel: isFluLike ? 'MODERATE MATCH' : 'HIGH MATCH',
        matchPercentage: isFluLike ? 48 : 70,
        supportingSymptoms: symptoms.filter(s =>
          ['headache', 'fatigue', 'tiredness', 'body pain'].includes(s.toLowerCase())
        ),
        whyIdentified:
          'Headache combined with tiredness is frequently secondary to viral immune stress, dehydration, or physical fatigue.',
        uncertaintyNote:
          'Secondary symptoms commonly arise concurrently with metabolic, sleep, or infection-related stressors.',
        explanationDetails: {
          symptomsConsidered: symptoms,
          durationConsidered: duration || '2 days',
          importantFeatures: 'Diffuse head pressure and decreased physical stamina.',
          missingFeatures: 'Neurological examination, hydration status assessment, blood pressure check.',
          overlapReason: 'Headaches and fatigue are non-specific responses to numerous physiological states.',
          whyNotDiagnosis: 'Cannot distinguish primary tension headache from systemic febrile prodrome without exam.',
        },
      });
    }

    // Default fallback pattern if list is empty
    if (possiblePatterns.length === 0) {
      possiblePatterns.push({
        name: 'General Health & Well-being Pattern',
        matchLevel: 'MODERATE MATCH',
        matchPercentage: 55,
        supportingSymptoms: symptoms,
        whyIdentified: 'Reported symptoms present non-specific health indicators.',
        uncertaintyNote: 'Broad clinical presentations require personalized medical evaluation.',
        explanationDetails: {
          symptomsConsidered: symptoms,
          durationConsidered: duration || '2 days',
          importantFeatures: 'Mild non-localized discomfort.',
          missingFeatures: 'Physical examination and objective biomarkers.',
          overlapReason: 'Mild symptoms can accompany varied benign or transient conditions.',
          whyNotDiagnosis: 'Definitive diagnoses require comprehensive medical assessment.',
        },
      });
    }

    // Build Symptom Pattern Visualization (Graph / Nodes / Connections)
    const patternNodeId = 'node_pattern';
    const nodes = [
      {
        id: patternNodeId,
        label: primaryPatternTitle,
        type: 'pattern' as const,
        severity: calculated_severity,
      },
      ...symptoms.map((s, idx) => ({
        id: `sym_${idx}`,
        label: s,
        type: 'symptom' as const,
        severity: ['fever', 'chest discomfort'].includes(s.toLowerCase()) ? 'High' : 'Moderate',
      })),
    ];

    const connections = symptoms.map((s, idx) => ({
      from: `sym_${idx}`,
      to: patternNodeId,
      label: ['fever', 'body pain'].includes(s.toLowerCase()) ? 'Strong Support' : 'Supporting Factor',
      strength: ['fever', 'body pain', 'headache'].includes(s.toLowerCase()) ? 85 : 65,
    }));

    // Build Timeline based on duration
    const timeline: TimelineItem[] = [];
    const durLower = (duration || '').toLowerCase();

    if (durLower.includes('2') || durLower.includes('two') || durLower.includes('few')) {
      timeline.push({
        timeframe: 'Day 1',
        symptoms: symptoms.slice(0, 2).length > 0 ? symptoms.slice(0, 2) : ['Initial Symptoms'],
        notes: 'Initial onset of systemic discomfort, subtle fever, and mild headache.',
        phase: 'Onset Phase',
      });
      timeline.push({
        timeframe: 'Day 2',
        symptoms: symptoms.slice(2).length > 0 ? symptoms.slice(2) : ['Body aches', 'Fatigue'],
        notes: 'Progression to generalized body aches, muscle stiffness, and tiredness.',
        phase: 'Active Immune Phase',
      });
      timeline.push({
        timeframe: 'Today',
        symptoms: symptoms,
        notes: 'Persistent symptoms requiring rest, hydration, and temperature monitoring.',
        phase: 'Current Assessment',
      });
    } else {
      timeline.push({
        timeframe: 'Onset',
        symptoms: symptoms.slice(0, Math.ceil(symptoms.length / 2)),
        notes: 'First appearance of reported discomfort.',
        phase: 'Initial Phase',
      });
      timeline.push({
        timeframe: 'Recent Progression',
        symptoms: symptoms.slice(Math.ceil(symptoms.length / 2)),
        notes: 'Development of additional sensations and fatigue.',
        phase: 'Progression Phase',
      });
      timeline.push({
        timeframe: 'Today',
        symptoms: symptoms,
        notes: 'Active presentation analyzed by HealAI Pro.',
        phase: 'Current Status',
      });
    }

    // Build Confidence & Uncertainty
    const confidence: ConfidenceInfo = {
      level: symptoms.length >= 3 ? 'Moderate' : 'Low',
      score: symptoms.length >= 4 ? 78 : 65,
      explanation:
        'AI confidence is based on the quantity, specificity, and coherence of user-reported symptoms compared to clinical pattern databases.',
      disclaimer:
        'AI confidence reflects how well the available user-provided information supports the generated pattern. It is not a measure of medical certainty.',
    };

    // Safety Check
    const safetyCheck: SafetyCheck = {
      hasEmergencySigns: redFlags.length > 0,
      statusMessage:
        redFlags.length > 0
          ? '⚠️ Seek immediate professional/emergency medical attention.'
          : '✓ No emergency warning signs were identified from the information provided.',
      flaggedItems: redFlags,
      guidance:
        redFlags.length > 0
          ? 'Please consult urgent emergency services immediately or visit the nearest emergency department.'
          : 'Continue monitoring your condition. If new or severe symptoms develop, seek medical evaluation promptly.',
    };

    // Next-Step Navigator (Now, Next, Urgent)
    const nextSteps: NextStepNavigator = {
      now: [
        'Record your body temperature twice daily (morning and evening).',
        'Prioritize bed rest and maintain hydration with water, herbal broths, or oral rehydration solutions.',
        'Document symptom progression and notice if headaches or aches worsen with movement.',
      ],
      next: [
        'Schedule a general physician consultation if fever exceeds 102°F (38.9°C) or lasts more than 72 hours.',
        'Consult a healthcare professional if you experience difficulty swallowing, ear pain, or persistent coughing.',
        'Seek clinical guidance before taking any new over-the-counter medications if you have underlying conditions.',
      ],
      urgent: [
        'Sudden severe shortness of breath or persistent chest pressure.',
        'Stiff neck accompanied by sensitivity to bright light and sudden severe headache.',
        'Confusion, disorientation, extreme dizziness, or inability to stay awake.',
      ],
    };

    // Dynamic Follow-up Questions ("Improve Your Health Insight")
    const followUpQuestions: FollowUpQuestion[] = [
      {
        id: 'q_severity',
        question: 'How severe are your symptoms right now?',
        options: ['Mild (can perform daily tasks)', 'Moderate (need extra rest)', 'Severe (bedridden, unable to work)'],
      },
      {
        id: 'q_trend',
        question: 'Have your symptoms become better, worse, or stayed the same over the last 24 hours?',
        options: ['Gradually improving', 'Stayed about the same', 'Steadily worsening', 'Fluctuating throughout the day'],
      },
      {
        id: 'q_respiratory',
        question: 'Have you developed any additional symptoms like cough, sore throat, or chills?',
        options: ['No additional symptoms', 'Mild throat tickle or dry cough', 'Frequent productive cough', 'Noticeable chills and shivering'],
      },
      {
        id: 'q_fever_peak',
        question: 'Have you measured your body temperature with a thermometer?',
        options: ['Below 100.4°F (Normal/Low)', '100.4°F - 102°F (Moderate Fever)', 'Above 102°F (High Fever)', 'Have not measured'],
      },
    ];

    // Legacy Possible Conditions format for full backward compatibility
    const possible_conditions: PossibleCondition[] = possiblePatterns.map(p => ({
      name: p.name,
      probability: p.matchPercentage,
      matching_symptoms: p.supportingSymptoms,
      reason: p.whyIdentified,
    }));

    return {
      isModelAvailable: false,
      modelLabel: 'Educational AI Health Insight',
      healthInsight,
      symptomPattern: {
        nodes,
        connections,
        patternTitle: primaryPatternTitle,
      },
      timeline,
      possiblePatterns,
      confidence,
      safetyCheck,
      nextSteps,
      followUpQuestions,
      possible_conditions,
      calculated_severity,
      red_flags: redFlags,
    };
  }
}
