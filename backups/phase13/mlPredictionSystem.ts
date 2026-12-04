import {
  FeatureAttributionItem,
  FiveDiseaseComparisonItem,
  MLPredictionSystem,
  PossibleHealthPattern,
} from '../src/types';
import { MLModelResponse } from './mlModelService';

export const MODEL_NAME = 'Random Forest 5-Disease Multi-Class Classifier';
export const MODEL_VERSION = 'v1.2-ensemble';

export const MODEL_CONNECTED_LABEL = 'Trained Ensemble Classifier Connected';
export const MODEL_UNAVAILABLE_LABEL = 'Trained Model Not Applied';
export const MODEL_INPUT_NOT_USABLE_LABEL = 'Model Output Not Usable For This Input';
export const MODEL_NO_FEATURES_LABEL = 'No Recognized Model Features';

/**
 * Builds the machine learning prediction system block of an analysis record.
 *
 * Every number in this block comes from the trained Python model. When the
 * model could not be applied - because it is missing, because it failed or
 * because none of the reported symptoms map to a feature the model was
 * trained on - no prediction, probability or score is invented. The status is
 * reported as a rule based fallback and the score stays at zero.
 */
export function buildMLPredictionSystem(
  modelResult: MLModelResponse | null,
  reportedSymptoms: string[],
  customSymptoms: string[]
): MLPredictionSystem {
  const customKeys = new Set(customSymptoms.map(s => s.toLowerCase()));

  if (
    modelResult &&
    modelResult.status === 'success' &&
    modelResult.results &&
    modelResult.results.length > 0
  ) {
    const matchedLabels = modelResult.matched_symptom_labels || [];
    const unmappedSymptoms = modelResult.unmatched_symptoms || [];

    // Symptom profile of every modeled condition, measured on the training
    // data by the Python prediction script. The matching symptoms of a
    // condition are only shown when the training data supports them, so no
    // condition shows the same symptom list as another one.
    const conditionProfiles = modelResult.condition_symptom_profiles || {};
    const conditionMatching = modelResult.condition_matching_symptoms || {};

    const fiveDiseaseScores: FiveDiseaseComparisonItem[] = modelResult.results.map(
      (item, index) => {
        const profile = conditionProfiles[item.condition];
        const matching = conditionMatching[item.condition] || [];

        return {
          disease: item.condition,
          score: item.model_score,
          matchingSymptoms: matching,
          totalKeySymptoms: profile ? profile.characteristic_symptoms.length : 0,
          characteristicSymptoms: profile ? profile.characteristic_symptoms : [],
          description: profile
            ? `Trained Random Forest class output for ${item.condition}. Key features measured on ${profile.row_count} training rows of this condition.`
            : `Trained Random Forest class output for ${item.condition}.`,
          rank: index + 1,
        };
      }
    );

    const featureAttributions: FeatureAttributionItem[] = (
      modelResult.feature_attributions || []
    ).map(item => ({
      symptom: item.symptom,
      contributionWeight: item.contribution_weight,
      impact: item.impact,
      measurable: item.measurable,
      trainingPrevalence: item.training_prevalence,
      explanation: item.explanation,
    }));

    const topScore = fiveDiseaseScores[0]?.score ?? 0;
    const unmappedCustomSymptoms = unmappedSymptoms.filter(symptom =>
      customKeys.has(symptom.toLowerCase())
    );

    const explanationParts = [
      `The trained Random Forest model mapped ${matchedLabels.length} of the ${reportedSymptoms.length} reported symptoms to its feature columns and scored ${fiveDiseaseScores[0]?.disease} highest with a model score of ${topScore}%.`,
    ];
    // The reported symptoms only support the prediction when the model output
    // really changes when they are set. When it does not change, the score is
    // the default output of the model and must not be presented as evidence.
    const symptomsAffectPrediction = modelResult.reported_symptoms_affect_prediction !== false;
    if (!symptomsAffectPrediction) {
      explanationParts.push(
        `The model returns exactly the same scores when the reported symptoms are removed, so this score is the default output of the model for the five modeled diseases and is not evidence that the reported symptoms match ${fiveDiseaseScores[0]?.disease}.`
      );
    }

    const notMeasurable = featureAttributions.filter(
      item => item.impact === 'not_measurable'
    );
    if (notMeasurable.length > 0) {
      const absent = notMeasurable
        .filter(item => (item.trainingPrevalence ?? 0) <= 0)
        .map(item => item.symptom);
      const present = notMeasurable
        .filter(item => (item.trainingPrevalence ?? 0) > 0)
        .map(item => item.symptom);

      const notMeasurableParts = [
        `No influence could be measured for ${notMeasurable
          .map(item => item.symptom)
          .join(', ')}: the model output does not change when they are removed.`,
      ];
      if (absent.length > 0) {
        notMeasurableParts.push(
          `${absent.join(', ')} do not occur in the training data of the five modeled conditions, which is why the trained model does not use them.`
        );
      }
      if (present.length > 0) {
        notMeasurableParts.push(
          `${present.join(', ')} do occur in the training data, but the trained model does not use them in a way that changes the score for the top condition.`
        );
      }
      explanationParts.push(notMeasurableParts.join(' '));
    }

    if (unmappedSymptoms.length > 0) {
      explanationParts.push(
        `The following reported symptoms have no documented mapping to a trained model feature and were therefore not passed to the model: ${unmappedSymptoms.join(', ')}.`
      );
    }

    if (unmappedCustomSymptoms.length > 0) {
      explanationParts.push(
        `The custom symptoms ${unmappedCustomSymptoms.join(', ')} are not part of the symptom set the model was trained on. They are kept as user reported information only and cannot directly affect the prediction.`
      );
    }

    const evidenceNote = !symptomsAffectPrediction
      ? `The reported symptoms do not change the model output. The trained model returns the same scores for ${fiveDiseaseScores[0]?.disease} with and without them, so the model score reflects its default output for the five modeled diseases and not evidence collected from the reported symptoms.`
      : undefined;

    return {
      modelName: MODEL_NAME,
      modelVersion: MODEL_VERSION,
      status: 'connected',
      statusLabel: MODEL_CONNECTED_LABEL,
      predictedCondition: modelResult.prediction || fiveDiseaseScores[0].disease,
      modelScore: topScore,
      shortExplanation: explanationParts.join(' '),
      nonDiagnosticNotice:
        'Model scores come from the trained Random Forest classifier and are not clinical probabilities or a medical diagnosis.',
      fiveDiseaseScores,
      featureAttributions,
      hasAttributionMethod: featureAttributions.length > 0,
      mappedSymptoms: matchedLabels,
      unmappedSymptoms,
      reportedSymptomsAffectPrediction: symptomsAffectPrediction,
      evidenceNote,
      modelNotice:
        unmappedSymptoms.length > 0
          ? `Kept as user reported information only (no trained model feature): ${unmappedSymptoms.join(', ')}.`
          : undefined,
    };
  }

  const unmappedSymptoms =
    modelResult?.unmatched_symptoms && modelResult.unmatched_symptoms.length > 0
      ? modelResult.unmatched_symptoms
      : reportedSymptoms;

  // The model ran, but it cannot say anything about this input: either no
  // reported symptom maps to a trained feature, or the mapped symptoms do not
  // change the model output at all. The reason is reported as it is and no
  // score is shown.
  if (modelResult?.status === 'insufficient_input') {
    const unsupported = modelResult.unsupported_symptoms || [];
    const detail = [
      modelResult.error,
      modelResult.detail,
      unsupported.length > 0
        ? `Symptoms the model cannot use for the five modeled conditions: ${unsupported.join(', ')}.`
        : '',
    ]
      .filter(Boolean)
      .join(' ');

    return {
      modelName: MODEL_NAME,
      modelVersion: MODEL_VERSION,
      status: 'offline_rule_fallback',
      statusLabel: MODEL_INPUT_NOT_USABLE_LABEL,
      predictedCondition: '',
      modelScore: 0,
      shortExplanation: `${detail} No machine learning prediction or probability is shown for this report.`,
      nonDiagnosticNotice:
        'No machine learning prediction is available for this report. The information below is an educational pattern summary only.',
      fiveDiseaseScores: [],
      featureAttributions: [],
      hasAttributionMethod: false,
      mappedSymptoms: modelResult.matched_symptom_labels || [],
      unmappedSymptoms: modelResult.unmatched_symptoms || [],
      statusDetail: detail,
      modelNotice: `${detail} The reported symptoms were kept as user reported information only.`,
    };
  }

  if (modelResult?.status === 'unavailable') {
    const reason = modelResult.error
      ? `The trained model could not be applied: ${modelResult.error}`
      : 'The trained model could not be applied to the reported symptoms.';

    return {
      modelName: MODEL_NAME,
      modelVersion: MODEL_VERSION,
      status: 'offline_rule_fallback',
      statusLabel: MODEL_NO_FEATURES_LABEL,
      predictedCondition: '',
      modelScore: 0,
      shortExplanation: `${reason} No machine learning prediction or probability is shown for this report.`,
      nonDiagnosticNotice:
        'No machine learning prediction is available for this report. The information below is an educational pattern summary only.',
      fiveDiseaseScores: [],
      featureAttributions: [],
      hasAttributionMethod: false,
      mappedSymptoms: [],
      unmappedSymptoms,
      statusDetail: reason,
      modelNotice: `${reason} The reported symptoms were kept as user reported information only.`,
    };
  }

  const reason = modelResult?.error
    ? `The trained model could not be applied: ${modelResult.error}`
    : 'The trained model could not be applied to the reported symptoms.';

  return {
    modelName: MODEL_NAME,
    modelVersion: MODEL_VERSION,
    status: 'offline_rule_fallback',
    statusLabel: MODEL_UNAVAILABLE_LABEL,
    predictedCondition: '',
    modelScore: 0,
    shortExplanation: `${reason} No machine learning prediction or probability is shown for this report.`,
    nonDiagnosticNotice:
      'No machine learning prediction is available for this report. The information below is an educational pattern summary only.',
    fiveDiseaseScores: [],
    featureAttributions: [],
    hasAttributionMethod: false,
    mappedSymptoms: [],
    unmappedSymptoms,
    statusDetail: reason,
    modelNotice: `${reason} The reported symptoms were kept as user reported information only.`,
  };
}

/**
 * Builds the "possible health patterns" list from the trained model result.
 *
 * When the Python model produced a prediction, the pattern list shown in the
 * report must come from the model output and not from the unrelated rule based
 * heuristic. Every entry therefore mirrors the ranked five-disease model scores
 * and only cites the reported symptoms the training data associates with that
 * condition. Returns null when no model prediction is available, so the caller
 * can keep the rule based patterns in that case.
 */
export function buildModelPossiblePatterns(
  modelResult: MLModelResponse | null,
  reportedSymptoms: string[],
  duration: string,
  description: string
): PossibleHealthPattern[] | null {
  if (
    !modelResult ||
    modelResult.status !== 'success' ||
    !modelResult.results ||
    modelResult.results.length === 0
  ) {
    return null;
  }

  const conditionMatching = modelResult.condition_matching_symptoms || {};

  return modelResult.results.map(item => {
    const matchLevel: PossibleHealthPattern['matchLevel'] =
      item.model_score >= 60
        ? 'HIGH MATCH'
        : item.model_score >= 25
          ? 'MODERATE MATCH'
          : 'LOW MATCH';

    return {
      name: item.condition,
      matchLevel,
      matchPercentage: item.model_score,
      // Only the reported symptoms the training data associates with this
      // condition, so no condition shows the symptoms of another one.
      supportingSymptoms: conditionMatching[item.condition] || [],
      whyIdentified: `The trained Random Forest model scored this condition ${item.model_score}% for the reported symptoms. This is a model score, not a clinical probability.`,
      uncertaintyNote:
        'The model score is the output of a classifier on a small educational dataset. It is not a confirmed diagnosis and does not replace a clinical examination.',
      explanationDetails: {
        symptomsConsidered: reportedSymptoms,
        durationConsidered: duration || '2 days',
        importantFeatures:
          conditionMatching[item.condition] && conditionMatching[item.condition].length > 0
            ? `Reported symptoms matched to this condition in the training data: ${conditionMatching[item.condition].join(', ')}.`
            : 'None of the reported symptoms are key features of this condition in the training data, so the model score comes only from the overall symptom combination.',
        missingFeatures:
          'Physical examination, vital signs, and laboratory tests that are not available from reported symptoms.',
        overlapReason:
          'The five modeled conditions share several symptoms, which is why the model distributes its score across them.',
        whyNotDiagnosis:
          description
            ? `Additional context was noted: "${description}". A medical diagnosis still requires examination by a qualified clinician.`
            : 'A medical diagnosis requires examination and testing by a qualified clinician.',
      },
    };
  });
}
