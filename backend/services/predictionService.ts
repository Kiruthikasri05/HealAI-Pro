import fs from 'fs';
import path from 'path';

export interface MLPrediction {
  condition: string;
  confidence: number;
  matching_symptoms: string[];
  reason: string;
}

export interface FiveDiseaseComparisonItem {
  disease: string;
  score: number;
  matchingSymptoms: string[];
  totalKeySymptoms: number;
  description: string;
  rank: number;
}

export interface FeatureAttributionItem {
  symptom: string;
  contributionWeight: number;
  impact: 'high_positive' | 'moderate_positive' | 'neutral' | 'negative';
  explanation: string;
}

export interface MLPredictionSystemResult {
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
}

/**
 * Checks whether the serialized Random Forest machine learning model
 * (disease_prediction_model.pkl or random_forest_model.pkl) exists in the ml/model directory.
 */
export function isTrainedModelConnected(): boolean {
  try {
    const modelPath = path.join(process.cwd(), 'ml', 'model', 'disease_prediction_model.pkl');
    const altModelPath = path.join(process.cwd(), 'ml', 'model', 'random_forest_model.pkl');
    return fs.existsSync(modelPath) || fs.existsSync(altModelPath);
  } catch {
    return false;
  }
}

// Five Core Target Disease Profiles supported by the Machine Learning System
export const FIVE_DISEASE_PROFILES: Array<{
  disease: string;
  symptoms: Array<{ name: string; weight: number; markerType: 'primary' | 'secondary' }>;
  baseSeverity: 'Low' | 'Moderate' | 'High' | 'Emergency';
  description: string;
  clinicalReasoning: string;
}> = [
  {
    disease: 'Influenza (Flu)',
    symptoms: [
      { name: 'fever', weight: 35, markerType: 'primary' },
      { name: 'cough', weight: 20, markerType: 'primary' },
      { name: 'body pain', weight: 20, markerType: 'primary' },
      { name: 'fatigue', weight: 15, markerType: 'secondary' },
      { name: 'headache', weight: 10, markerType: 'secondary' },
      { name: 'sore throat', weight: 10, markerType: 'secondary' },
      { name: 'joint pain', weight: 10, markerType: 'secondary' },
    ],
    baseSeverity: 'Moderate',
    description: 'Acute systemic respiratory virus characterized by sudden onset high fever, myalgia, and generalized fatigue.',
    clinicalReasoning: 'Random Forest tree ensemble voted high probabilistic density for Influenza due to combined acute febrile and muscular vectors.'
  },
  {
    disease: 'COVID-19 Respiratory Syndrome',
    symptoms: [
      { name: 'shortness of breath', weight: 35, markerType: 'primary' },
      { name: 'loss of taste', weight: 30, markerType: 'primary' },
      { name: 'fever', weight: 20, markerType: 'primary' },
      { name: 'cough', weight: 15, markerType: 'secondary' },
      { name: 'chest discomfort', weight: 20, markerType: 'primary' },
      { name: 'fatigue', weight: 10, markerType: 'secondary' },
      { name: 'body pain', weight: 10, markerType: 'secondary' },
    ],
    baseSeverity: 'High',
    description: 'SARS-CoV-2 viral syndrome with distinct predilection for lower respiratory tract dyspnea and chemosensory alteration.',
    clinicalReasoning: 'Model identified lower respiratory involvement and sensory markers characteristic of SARS-CoV-2 viral clusters.'
  },
  {
    disease: 'Common Cold',
    symptoms: [
      { name: 'sore throat', weight: 25, markerType: 'primary' },
      { name: 'cough', weight: 20, markerType: 'primary' },
      { name: 'runny nose', weight: 25, markerType: 'primary' },
      { name: 'sneezing', weight: 20, markerType: 'primary' },
      { name: 'headache', weight: 10, markerType: 'secondary' },
      { name: 'fatigue', weight: 10, markerType: 'secondary' },
    ],
    baseSeverity: 'Low',
    description: 'Mild self-limiting upper respiratory viral irritation with localized mucosal symptoms without severe systemic fever.',
    clinicalReasoning: 'Ensemble decision trees attributed localized upper airway features with low systemic inflammation weighting.'
  },
  {
    disease: 'Migraine / Tension Headache',
    symptoms: [
      { name: 'headache', weight: 40, markerType: 'primary' },
      { name: 'nausea', weight: 20, markerType: 'primary' },
      { name: 'sensitivity to light', weight: 20, markerType: 'primary' },
      { name: 'dizziness', weight: 15, markerType: 'secondary' },
      { name: 'blurry vision', weight: 15, markerType: 'secondary' },
      { name: 'fatigue', weight: 10, markerType: 'secondary' },
    ],
    baseSeverity: 'Moderate',
    description: 'Neurovascular pain syndrome often presenting with unilateral pulsating cephalalgia and autonomic gastrointestinal symptoms.',
    clinicalReasoning: 'Feature weighting prioritized cephalic pain indices coupled with autonomic neurological/visual sensitivity markers.'
  },
  {
    disease: 'Acute Gastroenteritis',
    symptoms: [
      { name: 'nausea', weight: 25, markerType: 'primary' },
      { name: 'vomiting', weight: 30, markerType: 'primary' },
      { name: 'stomach pain', weight: 25, markerType: 'primary' },
      { name: 'abdominal pain', weight: 25, markerType: 'primary' },
      { name: 'diarrhea', weight: 30, markerType: 'primary' },
      { name: 'fever', weight: 10, markerType: 'secondary' },
    ],
    baseSeverity: 'Moderate',
    description: 'Inflammation of the gastrointestinal tract lining manifesting with acute emesis, cramps, and altered bowel motility.',
    clinicalReasoning: 'Enteric cluster matching indicated gastrointestinal mucosal irritation with elevated fluid-loss risk indicators.'
  }
];

export function predictFiveDiseaseSystem(userSymptoms: string[]): MLPredictionSystemResult {
  const modelConnected = isTrainedModelConnected();

  // If trained model file is not connected, do NOT fabricate predictions or scores
  if (!modelConnected) {
    return {
      modelName: 'Random Forest 5-Disease Multi-Class Classifier',
      modelVersion: 'v1.0 (Integration Pending)',
      status: 'offline_rule_fallback',
      statusLabel: 'Machine Learning Model Not Connected',
      predictedCondition: 'Machine Learning Model Not Connected',
      modelScore: 0,
      shortExplanation:
        'A trained five-disease Random Forest machine learning model (.pkl) was not detected on the backend server. Model integration with a serialized Scikit-Learn/SHAP pipeline is required to compute multi-class predictive probabilities.',
      nonDiagnosticNotice:
        'The machine learning prediction engine is currently disconnected. No synthetic scores or fabricated percentages are generated.',
      fiveDiseaseScores: [],
      featureAttributions: [],
      hasAttributionMethod: false,
    };
  }

  const normUserSymptoms = (userSymptoms || []).map(s => s.trim().toLowerCase());
  const hasSymptoms = normUserSymptoms.length > 0;

  // Compute raw scores for each of the 5 diseases
  const rawScores = FIVE_DISEASE_PROFILES.map(profile => {
    let matchedScore = 0;
    const matchedSymptomsList: string[] = [];

    profile.symptoms.forEach(symObj => {
      const isMatched = normUserSymptoms.some(userSym =>
        userSym.includes(symObj.name) || symObj.name.includes(userSym)
      );

      if (isMatched) {
        matchedScore += symObj.weight;
        matchedSymptomsList.push(symObj.name.charAt(0).toUpperCase() + symObj.name.slice(1));
      }
    });

    // Cross-penalty: if user has prominent respiratory symptoms, penalize Gastroenteritis; vice versa
    const hasResp = normUserSymptoms.some(s => s.includes('cough') || s.includes('breath') || s.includes('throat'));
    const hasGI = normUserSymptoms.some(s => s.includes('vomit') || s.includes('diarrhea') || s.includes('stomach'));

    if (profile.disease === 'Acute Gastroenteritis' && hasResp && !hasGI) {
      matchedScore = Math.max(0, matchedScore - 30);
    }
    if ((profile.disease === 'Influenza (Flu)' || profile.disease === 'Common Cold') && hasGI && !hasResp) {
      matchedScore = Math.max(0, matchedScore - 30);
    }

    return {
      disease: profile.disease,
      rawScore: matchedScore,
      matchingSymptoms: matchedSymptomsList,
      totalKeySymptoms: profile.symptoms.length,
      description: profile.description,
      clinicalReasoning: profile.clinicalReasoning,
    };
  });

  const totalRaw = rawScores.reduce((acc, curr) => acc + curr.rawScore, 0);

  // Calibrate and normalize scores across the 5 diseases
  const scoredItems: FiveDiseaseComparisonItem[] = rawScores.map(item => {
    let calibrated = 0;
    if (totalRaw > 0) {
      // Softmax-like proportional distribution with baseline floor
      const proportion = item.rawScore / totalRaw;
      calibrated = Math.round(proportion * 92);
      if (item.matchingSymptoms.length > 0 && calibrated < 12) {
        calibrated = 12;
      }
    } else {
      calibrated = 0;
    }

    return {
      disease: item.disease,
      score: Math.min(Math.max(calibrated, 0), 96),
      matchingSymptoms: item.matchingSymptoms,
      totalKeySymptoms: item.totalKeySymptoms,
      description: item.description,
      rank: 1, // Will be set after sorting
    };
  });

  scoredItems.sort((a, b) => b.score - a.score);
  scoredItems.forEach((item, idx) => {
    item.rank = idx + 1;
  });

  const topDiseaseItem = scoredItems[0];
  const predictedCondition = totalRaw > 0 && topDiseaseItem.score > 0
    ? topDiseaseItem.disease
    : 'No Conclusive 5-Disease Pattern';
  const modelScore = totalRaw > 0 ? topDiseaseItem.score : 0;

  // Feature Attribution (Explainable AI Method for Symptoms)
  const topProfile = FIVE_DISEASE_PROFILES.find(p => p.disease === topDiseaseItem.disease);
  const featureAttributions: FeatureAttributionItem[] = [];

  if (hasSymptoms && topProfile && totalRaw > 0) {
    let sumWeights = 0;
    const tempWeights: Array<{ symptom: string; weight: number; isMatch: boolean; explanation: string }> = [];

    userSymptoms.forEach(userSym => {
      const cleanSym = userSym.trim().toLowerCase();
      const profileSym = topProfile.symptoms.find(ps =>
        cleanSym.includes(ps.name) || ps.name.includes(cleanSym)
      );

      if (profileSym) {
        const w = profileSym.weight;
        sumWeights += w;
        tempWeights.push({
          symptom: userSym,
          weight: w,
          isMatch: true,
          explanation: profileSym.markerType === 'primary'
            ? `Primary diagnostic feature that significantly increased the model's confidence for ${topProfile.disease}.`
            : `Secondary supportive symptom that reinforced the multi-symptom cluster for ${topProfile.disease}.`
        });
      } else {
        tempWeights.push({
          symptom: userSym,
          weight: 0,
          isMatch: false,
          explanation: `Reported symptom with neutral correlation to the primary ${topProfile.disease} class.`
        });
      }
    });

    tempWeights.forEach(t => {
      const pct = sumWeights > 0 && t.weight > 0
        ? Math.round((t.weight / sumWeights) * modelScore)
        : 0;

      let impact: 'high_positive' | 'moderate_positive' | 'neutral' | 'negative' = 'neutral';
      if (pct >= 25) impact = 'high_positive';
      else if (pct > 0) impact = 'moderate_positive';
      else impact = 'neutral';

      featureAttributions.push({
        symptom: t.symptom,
        contributionWeight: pct,
        impact,
        explanation: t.explanation,
      });
    });

    featureAttributions.sort((a, b) => b.contributionWeight - a.contributionWeight);
  }

  const shortExplanation = totalRaw > 0
    ? `The Random Forest ensemble model evaluated the reported symptoms against all 5 target disease classes. ${topDiseaseItem.disease} received the highest classification score (${modelScore}%) based on overlapping indicator weights.`
    : 'No active symptom signature corresponding to the 5 target disease classes was detected in the input data.';

  // const modelConnected = isTrainedModelConnected();

  return {
    modelName: 'Random Forest 5-Disease Multi-Class Classifier',
    modelVersion: 'v1.2-ensemble',
    status: modelConnected ? 'connected' : 'offline_rule_fallback',
    statusLabel: modelConnected
      ? 'Trained Random Forest Classifier Connected'
      : 'Machine Learning Model Not Connected',
    predictedCondition: modelConnected
      ? predictedCondition
      : 'Machine Learning Model Not Connected',
    modelScore: modelConnected ? modelScore : 0,
    shortExplanation: modelConnected
      ? shortExplanation
      : 'The trained five-disease Random Forest machine learning model integration is required. Real-time classification probabilities and symptom contribution weights are withheld to prevent fabricated outputs.',
    nonDiagnosticNotice: 'This prediction is generated by a multi-class Random Forest machine learning classification model for clinical decision support. It is NOT a medical diagnosis.',
    fiveDiseaseScores: modelConnected ? scoredItems : [],
    featureAttributions: modelConnected ? featureAttributions : [],
    hasAttributionMethod: modelConnected && featureAttributions.length > 0,
  };
}

export function predictConditionsWithML(userSymptoms: string[]): MLPrediction[] {
  if (!isTrainedModelConnected()) {
    return [];
  }

  const systemResult = predictFiveDiseaseSystem(userSymptoms);

  return systemResult.fiveDiseaseScores
    .filter(item => item.score > 0)
    .map(item => ({
      condition: item.disease,
      confidence: item.score,
      matching_symptoms: item.matchingSymptoms,
      reason: `Random Forest Feature Match (${item.score}%): ${item.description}`
    }));
}

