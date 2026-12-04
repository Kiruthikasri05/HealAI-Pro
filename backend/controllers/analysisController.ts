import { Response } from 'express';
import { db } from '../config/database.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { analyzeSymptomsWithGemini } from '../services/geminiService.js';
import { predictConditionsWithML, predictFiveDiseaseSystem } from '../services/predictionService.js';

export async function analyzeSymptoms(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id || 'usr-demo-001';
    const {
      symptoms = [],
      description = '',
      age,
      gender,
      duration,
      severityInput,
      existingConditions,
      allergies,
      language = 'en',
    } = req.body;

    if ((!symptoms || symptoms.length === 0) && !description.trim()) {
      return res.status(400).json({ error: 'Please select at least one symptom or enter a natural description.' });
    }

    // 1. Run 5-Disease Machine Learning Prediction System
    const mlSystem = predictFiveDiseaseSystem(symptoms);
    const mlPredictions = predictConditionsWithML(symptoms);

    // 2. Run Gemini Generative AI Analysis Service (for clinical explanations and guidance)
    const aiResult = await analyzeSymptomsWithGemini({
      symptoms,
      description,
      age: Number(age) || undefined,
      gender,
      duration,
      severityInput,
      existingConditions,
      allergies,
      language,
    });

    // 3. Prioritize actual ML prediction when connected; combine with Gemini clinical insights
    const isMLConnected = mlSystem.status === 'connected' && mlSystem.fiveDiseaseScores.length > 0;
    const topMLCondition = isMLConnected && mlSystem.predictedCondition !== 'No Conclusive 5-Disease Pattern'
      ? mlSystem.predictedCondition
      : (aiResult.possible_conditions?.[0]?.name || 'General Symptomatic Presentation');

    const combinedConditions = (aiResult.possible_conditions || []).map(aiCond => {
      if (!isMLConnected) {
        return aiCond;
      }
      const mlMatch = mlSystem.fiveDiseaseScores.find(
        m => m.disease.toLowerCase().includes(aiCond.name.toLowerCase()) ||
             aiCond.name.toLowerCase().includes(m.disease.toLowerCase())
      );
      return {
        name: aiCond.name,
        probability: mlMatch ? mlMatch.score : aiCond.probability,
        matching_symptoms: aiCond.matching_symptoms || symptoms,
        reason: aiCond.reason + (mlMatch ? ` (ML Model Score: ${mlMatch.score}%)` : ''),
      };
    });

    // If ML is connected and top ML condition is not in Gemini's list, prepend it with actual ML output score
    if (isMLConnected && !combinedConditions.some(c => c.name.toLowerCase().includes(topMLCondition.toLowerCase()))) {
      combinedConditions.unshift({
        name: topMLCondition,
        probability: mlSystem.modelScore,
        matching_symptoms: mlSystem.featureAttributions.map(f => f.symptom),
        reason: mlSystem.shortExplanation,
      });
    }

    // 4. Save analysis record with complete ML prediction system details
    const analysisRecord = {
      id: `an-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      user_id: userId,
      symptoms,
      possible_conditions: combinedConditions,
      severity: aiResult.severity,
      recommendations: {
        general_guidance: aiResult.general_guidance,
        prevention: aiResult.prevention,
        doctor_consultation: aiResult.doctor_consultation,
      },
      ai_explanation: aiResult.ai_explanation,
      red_flags: aiResult.red_flags || [],
      language,
      patientDetails: {
        age: Number(age) || undefined,
        gender,
        duration: duration || '2 days',
        description,
        severityInput,
        existingConditions,
        allergies,
      },
      mlPredictionSystem: mlSystem,
      created_at: new Date().toISOString(),
    };

    db.health_analyses.unshift(analysisRecord);
    db.saveToFile();

    return res.status(201).json({
      message: 'Symptom analysis completed successfully',
      analysis: analysisRecord,
      ml_model_insights: mlPredictions,
      ml_prediction_system: mlSystem,
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Unable to analyze symptoms: ' + err.message });
  }
}

export async function getAnalysisHistory(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    const { search, severity, condition } = req.query;

    let userAnalyses = db.health_analyses.filter(a => a.user_id === userId);

    userAnalyses = userAnalyses.map(a => {
      if (!a.mlPredictionSystem) {
        return {
          ...a,
          mlPredictionSystem: predictFiveDiseaseSystem(a.symptoms || []),
        };
      }
      return a;
    });

    if (search) {
      const term = String(search).toLowerCase();
      userAnalyses = userAnalyses.filter(
        a => a.symptoms.some(s => s.toLowerCase().includes(term)) ||
             a.possible_conditions.some(c => c.name.toLowerCase().includes(term)) ||
             (a.mlPredictionSystem?.predictedCondition && a.mlPredictionSystem.predictedCondition.toLowerCase().includes(term))
      );
    }

    if (severity && severity !== 'all') {
      userAnalyses = userAnalyses.filter(a => a.severity.toLowerCase() === String(severity).toLowerCase());
    }

    if (condition) {
      const condTerm = String(condition).toLowerCase();
      userAnalyses = userAnalyses.filter(a =>
        a.possible_conditions.some(c => c.name.toLowerCase().includes(condTerm)) ||
        (a.mlPredictionSystem?.predictedCondition && a.mlPredictionSystem.predictedCondition.toLowerCase().includes(condTerm))
      );
    }

    return res.json({ history: userAnalyses });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to retrieve analysis history.' });
  }
}

export async function getAnalysisById(req: AuthenticatedRequest, res: Response) {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    let analysis = db.health_analyses.find(a => a.id === id && a.user_id === userId);

    if (!analysis) {
      return res.status(404).json({ error: 'Analysis report not found.' });
    }

    if (!analysis.mlPredictionSystem) {
      analysis = {
        ...analysis,
        mlPredictionSystem: predictFiveDiseaseSystem(analysis.symptoms || []),
      };
    }

    return res.json({ analysis });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to retrieve analysis.' });
  }
}

export async function deleteAnalysis(req: AuthenticatedRequest, res: Response) {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    const index = db.health_analyses.findIndex(a => a.id === id && a.user_id === userId);

    if (index === -1) {
      return res.status(404).json({ error: 'Analysis record not found.' });
    }

    db.health_analyses.splice(index, 1);
    db.saveToFile();

    return res.json({ message: 'Analysis record deleted successfully.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to delete analysis record.' });
  }
}

export async function handleFollowUpAnalysis(req: AuthenticatedRequest, res: Response) {
  try {
    const { analysisId, answers } = req.body;
    const userId = req.user?.id;
    const analysis = db.health_analyses.find(a => a.id === analysisId && a.user_id === userId);

    if (analysis) {
      analysis.followUpAnswers = answers;
      analysis.insightUpdated = true;
      db.saveToFile();
    }

    return res.json({
      message: 'Follow-up answers recorded',
      analysis: analysis || null,
      updateReason: 'Refined assessment incorporating clarifying answers.'
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to record follow-up answers: ' + err.message });
  }
}
