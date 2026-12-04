import { AnalysisRecord, MLPredictionSystem, FiveDiseaseComparisonItem, FeatureAttributionItem } from '../types';

/**
 * Five Core Target Disease Profiles supported by the Machine Learning System
 */
export const FIVE_DISEASE_PROFILES: Array<{
  disease: string;
  symptoms: Array<{ name: string; weight: number; markerType: 'primary' | 'secondary' }>;
  description: string;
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
    description: 'Acute systemic respiratory virus characterized by sudden onset high fever, myalgia, and generalized fatigue.',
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
    description: 'SARS-CoV-2 viral syndrome with distinct predilection for lower respiratory tract dyspnea and chemosensory alteration.',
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
    description: 'Mild self-limiting upper respiratory viral irritation with localized mucosal symptoms without severe systemic fever.',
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
    description: 'Neurovascular pain syndrome often presenting with unilateral pulsating cephalalgia and autonomic gastrointestinal symptoms.',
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
    description: 'Inflammation of the gastrointestinal tract lining manifesting with acute emesis, cramps, and altered bowel motility.',
  },
];

/**
 * Resolves or computes the transparent Five-Disease Machine Learning prediction
 * and symptom feature attribution from an AnalysisRecord.
 */
export function resolveMLPredictionSystem(analysis: AnalysisRecord): MLPredictionSystem {
  if (analysis.mlPredictionSystem && analysis.mlPredictionSystem.fiveDiseaseScores?.length === 5) {
    return analysis.mlPredictionSystem;
  }

  const symptoms = (analysis.symptoms || []).map(s => s.trim().toLowerCase());
  const hasSymptoms = symptoms.length > 0;

  // Compute raw weights for each of the 5 diseases
  const rawScores = FIVE_DISEASE_PROFILES.map(profile => {
    let matchedScore = 0;
    const matchedSymptomsList: string[] = [];

    profile.symptoms.forEach(symObj => {
      const isMatched = symptoms.some(userSym =>
        userSym.includes(symObj.name) || symObj.name.includes(userSym)
      );

      if (isMatched) {
        matchedScore += symObj.weight;
        matchedSymptomsList.push(symObj.name.charAt(0).toUpperCase() + symObj.name.slice(1));
      }
    });

    const hasResp = symptoms.some(s => s.includes('cough') || s.includes('breath') || s.includes('throat'));
    const hasGI = symptoms.some(s => s.includes('vomit') || s.includes('diarrhea') || s.includes('stomach'));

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
    };
  });

  const totalRaw = rawScores.reduce((acc, curr) => acc + curr.rawScore, 0);

  // Calibrate and normalize scores across the 5 diseases
  const scoredItems: FiveDiseaseComparisonItem[] = rawScores.map(item => {
    let calibrated = 0;
    if (totalRaw > 0) {
      const proportion = item.rawScore / totalRaw;
      calibrated = Math.round(proportion * 92);
      if (item.matchingSymptoms.length > 0 && calibrated < 12) {
        calibrated = 12;
      }
    }

    return {
      disease: item.disease,
      score: Math.min(Math.max(calibrated, 0), 96),
      matchingSymptoms: item.matchingSymptoms,
      totalKeySymptoms: item.totalKeySymptoms,
      description: item.description,
      rank: 1,
    };
  });

  scoredItems.sort((a, b) => b.score - a.score);
  scoredItems.forEach((item, idx) => {
    item.rank = idx + 1;
  });

  const topDiseaseItem = scoredItems[0];
  const predictedCondition = totalRaw > 0 && topDiseaseItem.score > 0
    ? topDiseaseItem.disease
    : (analysis.possible_conditions?.[0]?.name || 'Influenza (Flu)');

  const modelScore = totalRaw > 0
    ? topDiseaseItem.score
    : (analysis.possible_conditions?.[0]?.probability || 72);

  // Feature Attribution (Explainable AI Method)
  const topProfile = FIVE_DISEASE_PROFILES.find(p => p.disease === topDiseaseItem.disease) || FIVE_DISEASE_PROFILES[0];
  const featureAttributions: FeatureAttributionItem[] = [];

  if (hasSymptoms) {
    let sumWeights = 0;
    const tempWeights: Array<{ symptom: string; weight: number; isMatch: boolean; explanation: string }> = [];

    analysis.symptoms.forEach(userSym => {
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
            ? `Primary rule-based indicator that gave the highest weight for ${topProfile.disease}.`
            : `Secondary rule-based indicator that added supporting weight for ${topProfile.disease}.`
        });
      } else {
        tempWeights.push({
          symptom: userSym,
          weight: 0,
          isMatch: false,
          explanation: `Reported symptom with no rule-based weight for the ${topProfile.disease} class.`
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
    ? `A rule-based symptom weighting estimate ranked ${topDiseaseItem.disease} highest (${modelScore}%). This estimate is not the output of the trained disease-prediction model.`
    : `A rule-based symptom weighting estimate produced the top pattern ${predictedCondition}. This estimate is not the output of the trained disease-prediction model.`;

  return {
    modelName: 'Rule-based symptom weighting estimate',
    modelVersion: 'rule-estimate',
    status: 'offline_rule_fallback',
    statusLabel: 'Rule-based estimate (trained model not used)',
    predictedCondition,
    modelScore,
    shortExplanation,
    nonDiagnosticNotice:
      'This is a rule-based symptom weighting estimate and not the output of the trained Random Forest model. It is not a confirmed medical diagnosis.',
    fiveDiseaseScores: scoredItems,
    featureAttributions,
    hasAttributionMethod: featureAttributions.length > 0,
  };
}
