import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { DBService } from './server/dbService';
import { PredictionService } from './server/predictionService';
import { GeminiService } from './server/geminiService';
import { DemoService } from './server/demoService';
import { AnalysisRecord, MedicalReportRecord, ChatMessage } from './src/types';
import { predictWithPython, warmUpModelService, shutdownModelService, MLModelResponse } from './server/mlModelService';
import { buildMLPredictionSystem, buildModelPossiblePatterns } from './server/mlPredictionSystem';
import { sanitizeSymptomList } from './src/utils/symptomValidation';

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; token?: string };
    }
  }
}

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middlewares
  app.use(cors({
    origin: true,
    credentials: true,
  }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Helper auth middleware
  const authMiddleware = (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      req.user = { id: 'usr_authenticated', token: authHeader.split(' ')[1] };
    } else {
      req.user = { id: 'usr_demo' };
    }
    next();
  };

  app.use('/api', authMiddleware);

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    const isGeminiAvailable = GeminiService.isAvailable();
    res.json({
      status: 'ok',
      service: 'HealAI Pro Healthcare API',
      geminiAvailable: isGeminiAvailable,
      demoMode: !isGeminiAvailable,
    });
  });

  // POST /api/analysis
  app.post('/api/analysis', async (req, res) => {
    console.log('[Analysis] Request received');
    try {
      const {
        symptoms = [],
        customSymptoms = [],
        description = '',
        age,
        gender = 'Female',
        duration = '2 days',
        severityInput = 'Moderate',
        existingConditions = '',
        allergies = '',
        language = 'en',
      } = req.body;

      // Symptoms reported by the user. Custom symptoms live in the same list
      // so they are always sent to the backend, they are only flagged
      // separately so the machine learning model can be told which of them
      // are not part of the predefined symptom library.
      const reportedSymptoms = sanitizeSymptomList(symptoms);
      const userCreatedSymptoms = sanitizeSymptomList(customSymptoms);

      console.log(
        `[Analysis] Symptoms: ${JSON.stringify(reportedSymptoms)} | Custom: ${JSON.stringify(userCreatedSymptoms)} | Description: "${description}"`
      );

      // Validation
      if (reportedSymptoms.length === 0 && !description.trim()) {
        console.warn('[Analysis ERROR] Validation failed: No symptoms provided');
        return res.status(400).json({
          error: 'Please select at least one symptom or describe your symptoms.',
        });
      }

      // Step 1: Run the existing heuristic service. It provides the health
      // insight, the safety checks and the recommendations. It never provides
      // a machine learning prediction.
      console.log('[Analysis] Prediction service started');

      const mlResult = PredictionService.predict(
        reportedSymptoms,
        age ? Number(age) : undefined,
        gender,
        duration,
        description
      );

      // Step 2: Run the Python disease-prediction model and the supplementary
      // Gemini narrative concurrently. Gemini never contributes a machine
      // learning prediction, so it must not make the model result wait longer
      // than its bounded timeout.
      console.log('[Analysis] Running Python disease-prediction model');

      const geminiPromise: Promise<any> = GeminiService.isAvailable()
        ? GeminiService.analyzeSymptoms({
            symptoms: reportedSymptoms,
            description,
            age: age ? Number(age) : undefined,
            gender,
            duration,
            severityInput,
            existingConditions,
            allergies,
            language,
          }).catch((geminiErr: any) => {
            console.warn(
              '[Analysis] Gemini service call fallback to ML engine:',
              geminiErr.message || geminiErr
            );
            return null;
          })
        : Promise.resolve(null);

      let pythonPrediction: MLModelResponse | null = null;
      // The reason why the trained model could not produce a prediction. It is
      // kept so the report can state the actual cause instead of a generic
      // message.
      let pythonModelIssue: MLModelResponse | null = null;

      if (reportedSymptoms.length > 0) {
        try {
          const result = await predictWithPython(reportedSymptoms);

          if (result.status === 'success') {
            pythonPrediction = result;
            console.log(
              '[Analysis] Python model prediction:',
              result.prediction,
              '| mapped features:',
              result.matched_symptoms?.length ?? 0,
              '| unmatched symptoms:',
              result.unmatched_symptoms?.length ?? 0
            );
          } else {
            pythonModelIssue = result;
            console.warn(
              '[Analysis] Python model produced no prediction:',
              result.status,
              '|',
              result.error
            );
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          console.error('[Analysis] Python prediction failed:', error);
          pythonModelIssue = {
            status: 'error',
            error: `The Python prediction process failed: ${message}`,
          };
        }
      } else {
        pythonModelIssue = {
          status: 'insufficient_input',
          error:
            'No symptoms were selected, so the trained model was not run. ' +
            'Select at least one symptom to get a machine learning prediction.',
        };
      }

      // Step 3: Wait for the bounded Gemini narrative. When it timed out or
      // failed, the locally computed ML/heuristic explanation is used.
      const geminiData: any = await geminiPromise;

      const userId = req.user?.id || 'usr_demo';
      const analysisId = `an_${Date.now().toString(36)}`;

      // Compute Trend Comparison with previous user record
      const comparison = DBService.computeComparison(reportedSymptoms, userId);

      // Machine learning block. It is only filled with values that the
      // trained Python model actually produced.
      const mlPredictionSystem = buildMLPredictionSystem(
        pythonPrediction ?? pythonModelIssue,
        reportedSymptoms,
        userCreatedSymptoms
      );

      // Emergency warnings: the deterministic local check is always kept and
      // merged with the flags reported by Gemini.
      const mergedRedFlags = Array.from(
        new Set([
          ...mlResult.red_flags,
          ...(geminiData?.safetyCheck?.flaggedItems || []),
        ])
      );
      const hasEmergencySigns =
        mergedRedFlags.length > 0 ||
        Boolean(geminiData?.safetyCheck?.hasEmergencySigns) ||
        mlResult.safetyCheck.hasEmergencySigns;

      // Assemble unified Explainable AI Health Insight object
      const finalAnalysis: AnalysisRecord = {
        id: analysisId,
        user_id: userId,
        symptoms: reportedSymptoms.length > 0 ? reportedSymptoms : ['Reported Symptom'],
        customSymptoms: userCreatedSymptoms,
        possible_conditions:
          pythonPrediction?.status === 'success' && pythonPrediction.results?.length
            ? pythonPrediction.results.map((item) => ({
                name: item.condition,
                probability: item.model_score,
                // Condition specific: only the reported symptoms that the
                // training data associates with this condition.
                matching_symptoms:
                  pythonPrediction?.condition_matching_symptoms?.[item.condition] || [],
                reason:
                  'Model score of the trained Python disease-prediction model. It is not a clinical probability.',
              }))
            : mlResult.possible_conditions,
        severity: hasEmergencySigns
          ? 'Emergency'
          : (mlResult.calculated_severity as any) || 'Moderate',
        recommendations: {
          general_guidance:
            geminiData?.nextSteps?.now || mlResult.nextSteps.now,
          prevention: [
            'Maintain good hand hygiene and respiratory etiquette.',
            'Ensure adequate rest and hydration to support immune function.',
          ],
          doctor_consultation:
            (geminiData?.nextSteps?.next && geminiData.nextSteps.next[0]) ||
            mlResult.nextSteps.next[0] ||
            'Consult a physician if fever lasts beyond 72 hours or exceeds 102°F.',
        },
        ai_explanation:
          geminiData?.healthInsight?.summary ||
          mlResult.healthInsight.summary,
        red_flags: mergedRedFlags,
        language,
        created_at: new Date().toISOString(),
        patientDetails: {
          age: age ? Number(age) : undefined,
          gender,
          duration,
          description,
          severityInput,
          existingConditions,
          allergies,
        },
        healthInsight: geminiData?.healthInsight || mlResult.healthInsight,
        symptomPattern: mlResult.symptomPattern,
        timeline: geminiData?.timeline || mlResult.timeline,
        // When the trained model produced a prediction, the pattern list is
        // derived from the model output so it cannot show a condition that the
        // model did not score. The rule based patterns remain the fallback for
        // inputs the model could not use.
        possiblePatterns:
          buildModelPossiblePatterns(
            pythonPrediction,
            reportedSymptoms,
            duration,
            description
          ) ||
          geminiData?.possiblePatterns ||
          mlResult.possiblePatterns,
        confidence: geminiData?.confidence || mlResult.confidence,
        safetyCheck: {
          ...(geminiData?.safetyCheck || mlResult.safetyCheck),
          hasEmergencySigns,
          flaggedItems: mergedRedFlags,
          statusMessage: hasEmergencySigns
            ? mlResult.safetyCheck.statusMessage
            : (geminiData?.safetyCheck?.statusMessage ||
              mlResult.safetyCheck.statusMessage),
          guidance: hasEmergencySigns
            ? mlResult.safetyCheck.guidance
            : (geminiData?.safetyCheck?.guidance || mlResult.safetyCheck.guidance),
        },
        nextSteps: geminiData?.nextSteps || mlResult.nextSteps,
        followUpQuestions: geminiData?.followUpQuestions || mlResult.followUpQuestions,
        comparison,
        mlPredictionSystem,
      };

      // Save to database/store
      DBService.saveAnalysis(finalAnalysis);
      console.log('[Analysis] Analysis completed successfully with Explainable AI payload');

      return res.json({
        success: true,
        analysis: finalAnalysis,
        data: finalAnalysis,
      });
    } catch (err: any) {
      console.error('[Analysis ERROR] Internal server error in /api/analysis:', err);
      return res.status(500).json({
        error: 'AI service is unavailable. Please try again.',
      });
    }
  });

  // POST /api/analysis/follow-up
  app.post('/api/analysis/follow-up', async (req, res) => {
    console.log('[Analysis Follow-up] Request received');
    try {
      const { analysisId, answers = {}, symptoms = [] } = req.body;

      let existingAnalysis = analysisId ? DBService.getAnalysisById(analysisId) : null;
      const requestedSymptoms = sanitizeSymptomList(symptoms);
      const activeSymptoms =
        requestedSymptoms.length > 0
          ? requestedSymptoms
          : (existingAnalysis?.symptoms || ['Fever']);

      let refinedData: any = null;

      if (GeminiService.isAvailable() && existingAnalysis) {
        try {
          refinedData = await GeminiService.refineFollowUpAnalysis({
            originalAnalysis: existingAnalysis,
            answers,
          });
        } catch (geminiErr) {
          console.warn('[Analysis Follow-up] Gemini refinement fallback to ML prediction');
        }
      }

      // If Gemini wasn't available or errored, generate intelligent refinement via ML engine
      if (!refinedData) {
        const mlUpdated = PredictionService.predict(
          activeSymptoms,
          existingAnalysis?.patientDetails?.age,
          existingAnalysis?.patientDetails?.gender,
          existingAnalysis?.patientDetails?.duration,
          existingAnalysis?.patientDetails?.description,
          answers
        );

        // Formulate refined explanation based on specific user answers
        const answerSummaryParts: string[] = [];
        Object.entries(answers).forEach(([key, val]) => {
          if (val) answerSummaryParts.push(String(val).toLowerCase());
        });

        const updateReason = answerSummaryParts.length > 0
          ? `Refined assessment based on your answers: ${answerSummaryParts.join(', ')}.`
          : 'Assessment updated with additional clinical context.';

        refinedData = {
          healthInsight: {
            ...mlUpdated.healthInsight,
            summary: `${mlUpdated.healthInsight.summary} Follow-up input clarified symptom stability and severity.`,
          },
          possiblePatterns: mlUpdated.possiblePatterns,
          confidence: {
            ...mlUpdated.confidence,
            level: 'High',
            score: Math.min(mlUpdated.confidence.score + 12, 92),
            explanation: 'Confidence increased following patient-provided follow-up clarifications.',
          },
          safetyCheck: mlUpdated.safetyCheck,
          nextSteps: mlUpdated.nextSteps,
          updateReason,
        };
      }

      if (existingAnalysis) {
        existingAnalysis.healthInsight = refinedData.healthInsight || existingAnalysis.healthInsight;
        existingAnalysis.possiblePatterns = refinedData.possiblePatterns || existingAnalysis.possiblePatterns;
        existingAnalysis.confidence = refinedData.confidence || existingAnalysis.confidence;
        existingAnalysis.safetyCheck = refinedData.safetyCheck || existingAnalysis.safetyCheck;
        existingAnalysis.nextSteps = refinedData.nextSteps || existingAnalysis.nextSteps;
        existingAnalysis.followUpAnswers = answers;
        existingAnalysis.insightUpdated = true;
        existingAnalysis.updateReason = refinedData.updateReason || 'Updated assessment based on your responses.';

        DBService.saveAnalysis(existingAnalysis);
        return res.json({
          success: true,
          analysis: existingAnalysis,
          insightUpdated: true,
          updateReason: existingAnalysis.updateReason,
        });
      }

      return res.json({
        success: true,
        refinedData,
        insightUpdated: true,
        updateReason: refinedData.updateReason || 'Assessment updated.',
      });
    } catch (err: any) {
      console.error('[Analysis Follow-up ERROR]:', err);
      return res.status(500).json({ error: 'Failed to update health insight.' });
    }
  });

  // GET /api/analysis/history
  app.get('/api/analysis/history', (req, res) => {
    try {
      const { search, severity } = req.query as any;
      const userId = req.user?.id || 'usr_demo';
      const history = DBService.getAnalysisHistory(userId, search, severity);
      res.json({ success: true, history, data: history });
    } catch (err) {
      console.error('[History ERROR]:', err);
      res.status(500).json({ error: 'Failed to retrieve analysis history.' });
    }
  });

  // GET /api/analysis/:id
  app.get('/api/analysis/:id', (req, res) => {
    try {
      const record = DBService.getAnalysisById(req.params.id);
      if (!record) {
        return res.status(404).json({ error: 'Analysis record not found.' });
      }
      res.json({ success: true, analysis: record });
    } catch (err) {
      res.status(500).json({ error: 'Failed to retrieve analysis.' });
    }
  });

  // GET /api/analysis/:id/comparison
  app.get('/api/analysis/:id/comparison', (req, res) => {
    try {
      const record = DBService.getAnalysisById(req.params.id);
      if (!record) {
        return res.status(404).json({ error: 'Analysis record not found.' });
      }
      const comparison = DBService.computeComparison(record.symptoms, record.user_id, record.id);
      res.json({ success: true, comparison });
    } catch (err) {
      res.status(500).json({ error: 'Failed to compute comparison.' });
    }
  });

  // DELETE /api/analysis/:id
  app.delete('/api/analysis/:id', (req, res) => {
    try {
      const success = DBService.deleteAnalysis(req.params.id);
      res.json({ success, message: success ? 'Record deleted' : 'Record not found' });
    } catch (err) {
      res.status(500).json({ error: 'Failed to delete record.' });
    }
  });

  // POST /api/chat
  app.post('/api/chat', async (req, res) => {
    const reqStart = Date.now();
    const requestId = `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,6)}`;
    try {
      const { message, language = 'en' } = req.body;
      if (!message || !message.trim()) {
        return res.status(400).json({ error: 'Message content is required.' });
      }

      let responseText = '';
      if (GeminiService.isAvailable()) {
        try {
          const historyStart = Date.now();
          const history = DBService.getChatHistory(req.user?.id || 'usr_demo');
          console.log(`[ChatTiming] ${requestId} history_load_ms=${Date.now() - historyStart}`);
          const geminiCallStart = Date.now();
          responseText = await GeminiService.chatWithAssistant(message, history, language, requestId);
          console.log(`[ChatTiming] ${requestId} backend_gemini_call_total_ms=${Date.now() - geminiCallStart}`);
        } catch (chatErr: any) {
          const errMsg = chatErr?.message || String(chatErr);
          console.error('[Chat Gemini ERROR]:', errMsg.replace(/"api[_-]?key"[^,}]+/gi, '"api_key":"[REDACTED]"'));
          if (errMsg === 'The AI assistant request timed out. Please try again.') {
            console.log(`[ChatTiming] ${requestId} total_ms=${Date.now() - reqStart} timed_out=true`);
            return res.status(504).json({ error: 'The AI assistant took too long to respond. Please try a shorter question.' });
          }
          if (errMsg.includes('GEMINI_API_KEY is not configured')) {
            return res.status(503).json({ error: 'The AI assistant is temporarily unavailable. Please try again later.' });
          }
          const lower = errMsg.toLowerCase();
          if (lower.includes('unavailable') || lower.includes('high demand') || lower.includes('quota') || lower.includes('rate') || lower.includes('resource_exhausted')) {
            return res.status(503).json({ error: 'The AI assistant is temporarily busy due to high demand. Please try again in a moment.' });
          }
          return res.status(503).json({ error: 'The AI assistant is temporarily unavailable. Please try again later.' });
        }
      } else {
        return res.status(503).json({ error: 'The AI assistant is not configured. Please try again later.' });
      }

      const saveStart = Date.now();
      const chatMsg: ChatMessage = {
        id: `msg_${Date.now()}`,
        user_id: req.user?.id || 'usr_demo',
        message,
        response: responseText,
        created_at: new Date().toISOString(),
      };

      DBService.saveChatMessage(chatMsg);
      console.log(`[ChatTiming] ${requestId} save_ms=${Date.now() - saveStart} total_ms=${Date.now() - reqStart}`);
      res.json({ success: true, response: responseText, chat: chatMsg });
    } catch (err) {
      console.error('[Chat ERROR]:', err);
      console.log(`[ChatTiming] ${requestId} total_ms=${Date.now() - reqStart} error=true`);
      res.status(500).json({ error: 'Failed to process chat message.' });
    }
  });

  // GET /api/chat/history
  app.get('/api/chat/history', (req, res) => {
    const history = DBService.getChatHistory(req.user?.id || 'usr_demo');
    res.json({ success: true, history });
  });

  // DELETE /api/chat/history
  app.delete('/api/chat/history', (req, res) => {
    DBService.clearChatHistory(req.user?.id || 'usr_demo');
    res.json({ success: true, message: 'Chat history cleared.' });
  });

  // POST /api/reports/upload
  app.post('/api/reports/upload', upload.single('report_file'), async (req, res) => {
    try {
      const language = req.body.language || 'en';
      const file = req.file;

      let reportAnalysis: any;

      if (file && GeminiService.isAvailable()) {
        try {
          reportAnalysis = await GeminiService.analyzeMedicalReport(file.buffer, file.mimetype, language);
        } catch (reportErr) {
          console.error('[Report Gemini ERROR]:', reportErr);
          reportAnalysis = DemoService.getDemoReportAnalysis();
        }
      } else {
        reportAnalysis = DemoService.getDemoReportAnalysis();
      }

      const reportRecord: MedicalReportRecord = {
        id: `rep_${Date.now().toString(36)}`,
        user_id: req.user?.id || 'usr_demo',
        file_name: file ? file.originalname : 'Sample_Lab_Report.pdf',
        file_type: file ? file.mimetype : 'application/pdf',
        extracted_text: reportAnalysis.summary || 'Lab report document parsed.',
        analysis_result: reportAnalysis,
        created_at: new Date().toISOString(),
      };

      DBService.saveReport(reportRecord);

      res.json({
        success: true,
        report: reportRecord,
        data: reportRecord,
      });
    } catch (err) {
      console.error('[Report Upload ERROR]:', err);
      res.status(500).json({ error: 'Failed to process medical report upload.' });
    }
  });

  // GET /api/reports
  app.get('/api/reports', (req, res) => {
    const reports = DBService.getReports(req.user?.id || 'usr_demo');
    res.json({ success: true, reports, data: reports });
  });

  // DELETE /api/reports/:id
  app.delete('/api/reports/:id', (req, res) => {
    const success = DBService.deleteReport(req.params.id);
    res.json({ success });
  });

  // GET /api/admin/dashboard
  app.get('/api/admin/dashboard', (req, res) => {
    const stats = DBService.getAdminStats();
    res.json({ success: true, stats, data: stats });
  });

  // Serve static files or Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[HealAI Pro Server] Running on http://0.0.0.0:${PORT}`);
    // Load the trained Python model in the background, so the first analysis
    // does not have to wait for the interpreter and the model to start.
    warmUpModelService();
  });
}

// The Python prediction worker is a child process. It is stopped when the
// server exits, so that it does not stay behind as an orphan.
process.on('exit', () => {
  shutdownModelService();
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    shutdownModelService();
    process.exit(0);
  });
}

startServer();
