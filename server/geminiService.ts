import { GoogleGenAI, Type } from '@google/genai';
import {
  HealthInsight,
  PossibleHealthPattern,
  TimelineItem,
  ConfidenceInfo,
  SafetyCheck,
  NextStepNavigator,
  FollowUpQuestion,
} from '../src/types';

let ai: GoogleGenAI | null = null;

function getAi(): GoogleGenAI | null {
  if (ai) return ai;
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey.trim()) {
    ai = new GoogleGenAI({
      apiKey: apiKey.trim(),
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return ai;
}

function cleanJsonResponse(text: string): string {
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
  }
  return cleaned;
}

const CANDIDATE_MODELS = ['gemini-flash-latest', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];
const CHAT_TIMEOUT_MS = 15000;
const ANALYSIS_TIMEOUT_MS = 15000;
const CHAT_MAX_OUTPUT_TOKENS = 192;

function getErrorStatus(err: any): number | null {
  try {
    if (err?.error?.code) return err.error.code;
    if (err?.status) return err.status;
    const msg = err?.message || String(err);
    const m = msg.match(/"code"\s*:\s*(\d+)/);
    if (m) return parseInt(m[1]);
  } catch {}
  return null;
}

function getRetryAfterMs(err: any): number {
  try {
    const ra = err?.error?.details?.find((d: any) => d['@type']?.includes('RetryInfo'))?.retryDelay || err?.error?.retryDelay || err?.retryDelay || err?.headers?.['retry-after'] || err?.headers?.['Retry-After'];
    if (typeof ra === 'string') {
      const s = ra.match(/([0-9.]+)s/);
      if (s) return Math.min(1000, Math.max(250, Math.round(parseFloat(s[1]) * 1000)));
      const num = parseInt(ra);
      if (!isNaN(num)) return Math.min(1000, Math.max(250, num * 1000));
    }
    if (typeof ra === 'number') return Math.min(1000, Math.max(250, ra));
  } catch {}
  return 500;
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  message: string,
  controller?: AbortController
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      controller?.abort();
      reject(new Error(message));
    }, Math.max(1, timeoutMs));
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

async function generateContentWithRetryAndFallback(options: {
  contents: any;
  systemInstruction?: string;
  responseMimeType?: string;
  maxOutputTokens?: number;
  temperature?: number;
  fastMode?: boolean;
  timeoutMs?: number;
  requestId?: string;
}): Promise<any> {
  const aiClient = getAi();
  if (!aiClient) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const models = options.fastMode ? CANDIDATE_MODELS : CANDIDATE_MODELS;
  const totalTimeoutMs = options.timeoutMs ?? (options.fastMode ? CHAT_TIMEOUT_MS : 0);
  const hasDeadline = totalTimeoutMs > 0;
  const deadline = hasDeadline ? Date.now() + totalTimeoutMs : Number.POSITIVE_INFINITY;
  const timeoutMessage = options.fastMode
    ? 'The AI assistant request timed out. Please try again.'
    : 'The AI analysis request timed out. Please try again.';
  const remainingMs = () => (hasDeadline ? deadline - Date.now() : Number.POSITIVE_INFINITY);
  let lastError: any = null;

  for (let m = 0; m < models.length; m++) {
    const model = models[m];
    const geminiStart = Date.now();
    if (hasDeadline && remainingMs() <= 0) {
      lastError = new Error(timeoutMessage);
      break;
    }

    try {
      const controller = new AbortController();
      const callPromise = aiClient.models.generateContent({
        model,
        contents: options.contents,
        config: {
          systemInstruction: options.systemInstruction,
          maxOutputTokens: options.maxOutputTokens,
          temperature: options.temperature,
          abortSignal: controller.signal,
        },
      });

      const response = hasDeadline
        ? await withTimeout(callPromise, remainingMs(), 'GEMINI_TIMEOUT', controller)
        : await callPromise;

      if (options.requestId) {
        console.log(`[ChatTiming] ${options.requestId} gemini_duration_ms=${Date.now() - geminiStart} model=${model} status=ok`);
      }
      return response;
    } catch (err: any) {
      const geminiEnd = Date.now();
      const errMsg = err?.message || String(err);
      const statusCode = getErrorStatus(err);
      if (options.requestId) {
        console.log(`[ChatTiming] ${options.requestId} gemini_duration_ms=${geminiEnd - geminiStart} model=${model} status=error code=${statusCode ?? 'unknown'}`);
      }
      if (errMsg === 'GEMINI_TIMEOUT') {
        lastError = new Error(timeoutMessage);
        if (remainingMs() > 0 && m < models.length - 1) {
          continue;
        }
        throw lastError;
      }

      const isInvalidKey = statusCode === 401 || statusCode === 403 || errMsg.includes('API key') || errMsg.includes('PERMISSION_DENIED');
      const isInvalidModel = statusCode === 404 || errMsg.includes('NOT_FOUND') || errMsg.includes('no longer available');
      if (isInvalidKey || isInvalidModel) {
        lastError = err;
        break;
      }

      const isRetryable = statusCode === 503 || statusCode === 429 || errMsg.includes('UNAVAILABLE') || errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('high demand');
      if (isRetryable && m < models.length) {
        const delayMs = Math.min(800, Math.max(250, getRetryAfterMs(err)));
        if (hasDeadline && remainingMs() <= delayMs) {
          lastError = new Error(timeoutMessage);
          break;
        }
        await new Promise((r) => setTimeout(r, delayMs));
        const retryStart = Date.now();
        try {
          const controller2 = new AbortController();
          const callPromise2 = aiClient.models.generateContent({
            model,
            contents: options.contents,
            config: {
              systemInstruction: options.systemInstruction,
              maxOutputTokens: options.maxOutputTokens,
              temperature: options.temperature,
              abortSignal: controller2.signal,
            },
          });
          const response2 = hasDeadline
            ? await withTimeout(callPromise2, remainingMs(), 'GEMINI_TIMEOUT', controller2)
            : await callPromise2;
          if (options.requestId) {
            console.log(`[ChatTiming] ${options.requestId} gemini_duration_ms=${Date.now() - retryStart} model=${model} status=ok retry=1`);
          }
          return response2;
        } catch (err2: any) {
          const err2Msg = err2?.message || String(err2);
          const statusCode2 = getErrorStatus(err2);
          if (options.requestId) {
            console.log(`[ChatTiming] ${options.requestId} gemini_duration_ms=${Date.now() - retryStart} model=${model} status=error code=${statusCode2 ?? 'unknown'} retry=1`);
          }
          if (err2Msg === 'GEMINI_TIMEOUT') {
            lastError = new Error(timeoutMessage);
            if (remainingMs() > 0 && m < models.length - 1) {
              continue;
            }
            throw lastError;
          }
          lastError = err2;
          continue;
        }
      }
      lastError = err;
      continue;
    }
  }

  throw lastError || new Error('The AI request failed. Please try again.');
}

export class GeminiService {
  static isAvailable(): boolean {
    const k = process.env.GEMINI_API_KEY;
    return Boolean(k && k.trim().length > 0);
  }

  static async analyzeSymptoms(payload: {
    symptoms: string[];
    description?: string;
    age?: number;
    gender?: string;
    duration?: string;
    severityInput?: string;
    existingConditions?: string;
    allergies?: string;
    language?: string;
    followUpAnswers?: Record<string, string>;
  }): Promise<any> {
    const aiClient = getAi();
    if (!aiClient || !this.isAvailable()) {
      throw new Error('GEMINI_API_KEY is not configured on the server.');
    }

    console.log('[Analysis] Gemini service started');

    const systemInstruction = `You are HealAI Pro, an Explainable AI Health Insight decision-support system.
CRITICAL MEDICAL SAFETY RULES:
- This is an educational decision-support application, NOT a medical diagnosis system.
- Do NOT claim that the AI has diagnosed a disease or condition.
- Do NOT present probabilities as clinically validated lab or doctor diagnosis.
- Use strictly approved terminology: "AI Pattern Match", "Possible Health Pattern", "Confidence Level", "Supporting Symptoms", "Information-based Assessment".
- Do NOT prescribe prescription medicines or provide unsafe treatment instructions.
- If emergency warning signs exist (severe chest pain, sudden difficulty breathing, stiff neck with high fever, acute confusion), clearly flag them in safetyCheck and urgent next steps.
- If NO emergency warning signs are identified from user input, state: "No emergency warning signs were identified from the information provided." Do NOT say "you are completely safe".
- Return ONLY valid JSON matching the requested schema.`;

    const answersSummary = payload.followUpAnswers
      ? Object.entries(payload.followUpAnswers)
          .map(([q, a]) => `- ${q}: ${a}`)
          .join('\n')
      : 'None provided';

    const prompt = `Patient Details:
- Reported Symptoms: ${payload.symptoms.join(', ') || 'Described only in text'}
- Natural Language Description: ${payload.description || 'None provided'}
- Patient Age: ${payload.age || 'Not provided'}
- Patient Gender: ${payload.gender || 'Not provided'}
- Duration of Symptoms: ${payload.duration || '2 days'}
- User Reported Severity: ${payload.severityInput || 'Moderate'}
- Existing Medical Conditions: ${payload.existingConditions || 'None'}
- Known Allergies: ${payload.allergies || 'None'}
- Preferred Language: ${payload.language || 'en'}
- Follow-up Answers Provided:
${answersSummary}

Analyze these symptoms and generate an Explainable AI Health Insight JSON object with the following schema:
{
  "healthInsight": {
    "title": "Short pattern headline (e.g. Flu-like symptom pattern detected)",
    "patternMatchLevel": "High" | "Moderate" | "Low",
    "primaryPattern": "Short clinical pattern category",
    "summary": "Clear, empathetic clinical explanation of how reported symptoms correlate with known physiological patterns.",
    "disclaimerText": "Your reported symptoms overlap with several possible health conditions. This assessment is informational and cannot determine a definitive diagnosis."
  },
  "possiblePatterns": [
    {
      "name": "Health Pattern Name (e.g. Influenza-like illness)",
      "matchLevel": "HIGH MATCH" | "MODERATE MATCH" | "LOW MATCH",
      "matchPercentage": 82,
      "supportingSymptoms": ["Fever", "Headache", "Body pain"],
      "whyIdentified": "The reported symptoms overlap with a commonly recognized flu-like symptom pattern.",
      "uncertaintyNote": "Common viral infections share identical early systemic symptoms.",
      "explanationDetails": {
        "symptomsConsidered": ["Fever", "Headache", "Body pain", "Fatigue"],
        "durationConsidered": "2 days",
        "importantFeatures": "Acute simultaneous fever and generalized body aches.",
        "missingFeatures": "Laboratory tests (swab/blood panels) and physical stethoscope examination.",
        "overlapReason": "Cytokines released during viral response trigger fever and aches across multiple illnesses.",
        "whyNotDiagnosis": "A definitive diagnosis requires in-person medical evaluation and objective tests."
      }
    }
  ],
  "timeline": [
    {
      "timeframe": "Day 1",
      "symptoms": ["Fever", "Headache"],
      "notes": "Initial manifestation of elevated body temperature and head pressure.",
      "phase": "Onset Phase"
    },
    {
      "timeframe": "Day 2",
      "symptoms": ["Body pain", "Fatigue"],
      "notes": "Progression to generalized myalgia and reduced energy levels.",
      "phase": "Active Immune Phase"
    },
    {
      "timeframe": "Today",
      "symptoms": ["Current Symptoms"],
      "notes": "Present state under observation and rest.",
      "phase": "Current Assessment"
    }
  ],
  "confidence": {
    "level": "High" | "Moderate" | "Low",
    "score": 75,
    "explanation": "Confidence score based on completeness of reported symptoms against pattern benchmarks.",
    "disclaimer": "AI confidence reflects how well the available user-provided information supports the generated pattern. It is not a measure of medical certainty."
  },
  "safetyCheck": {
    "hasEmergencySigns": false,
    "statusMessage": "No emergency warning signs were identified from the information provided.",
    "flaggedItems": [],
    "guidance": "Continue supportive self-care and consult a healthcare professional if symptoms escalate."
  },
  "nextSteps": {
    "now": ["Log body temperature morning and evening", "Rest and maintain fluid intake with water or broths"],
    "next": ["Schedule a doctor appointment if fever lasts > 72h or exceeds 102°F (38.9°C)"],
    "urgent": ["Seek emergency care if you experience shortness of breath, sudden severe chest pain, or stiff neck with high fever"]
  },
  "followUpQuestions": [
    {
      "id": "q1",
      "question": "How severe are your symptoms right now?",
      "options": ["Mild (can do normal tasks)", "Moderate (need rest)", "Severe (bedridden)"]
    },
    {
      "id": "q2",
      "question": "Have your symptoms become better, worse, or stayed the same?",
      "options": ["Gradually improving", "Stayed about the same", "Steadily worsening"]
    },
    {
      "id": "q3",
      "question": "Have you developed any additional symptoms?",
      "options": ["No additional symptoms", "Mild cough or throat irritation", "Chills or sweating"]
    }
  ]
}`;

    const response = await generateContentWithRetryAndFallback({
      contents: prompt,
      systemInstruction,
      responseMimeType: 'application/json',
      timeoutMs: ANALYSIS_TIMEOUT_MS,
    });

    console.log('[Analysis] Gemini response received');
    const rawText = response.text || '';
    const cleanedJson = cleanJsonResponse(rawText);

    try {
      const parsed = JSON.parse(cleanedJson);
      console.log('[Analysis] Response validated');
      return parsed;
    } catch (parseErr) {
      console.error('[Analysis ERROR] Failed to parse Gemini JSON output:', parseErr, rawText);
      throw new Error('Received malformed response from Gemini AI model.');
    }
  }

  static async refineFollowUpAnalysis(payload: {
    originalAnalysis: any;
    answers: Record<string, string>;
  }): Promise<any> {
    const aiClient = getAi();
    if (!aiClient || !this.isAvailable()) {
      throw new Error('GEMINI_API_KEY is not configured on the server.');
    }

    const systemInstruction = `You are HealAI Pro.
The user provided follow-up answers to refine their health insight.
Refine the healthInsight, possiblePatterns, confidence, and nextSteps accordingly.
Do NOT make definitive diagnoses.
Return ONLY valid JSON with updated:
{
  "healthInsight": {},
  "possiblePatterns": [],
  "confidence": {},
  "safetyCheck": {},
  "nextSteps": {},
  "updateReason": "Clear sentence explaining how the new answers clarified or refined the assessment."
}`;

    const prompt = `Original Symptoms: ${JSON.stringify(payload.originalAnalysis.symptoms)}
Original Health Pattern: ${payload.originalAnalysis.healthInsight?.title || payload.originalAnalysis.possible_conditions?.[0]?.name}
Original Severity: ${payload.originalAnalysis.severity}

User's Follow-Up Answers:
${JSON.stringify(payload.answers, null, 2)}

Refine this health assessment using the schema.`;

    const response = await generateContentWithRetryAndFallback({
      contents: prompt,
      systemInstruction,
      responseMimeType: 'application/json',
    });

    const cleaned = cleanJsonResponse(response.text || '');
    return JSON.parse(cleaned);
  }

  static async analyzeMedicalReport(fileBuffer: Buffer | string, mimeType: string, language = 'en'): Promise<any> {
    const aiClient = getAi();
    if (!aiClient || !this.isAvailable()) {
      throw new Error('GEMINI_API_KEY is not configured on the server.');
    }

    const systemInstruction = `You are an AI medical report interpreter.
Examine the uploaded lab report document or image text.
Extract lab test parameters, observed values, standard reference ranges, and determine if each result is Normal, High, Low, or requires Attention.
Explain medical terms in plain, easy-to-understand language.
Identify any out-of-range abnormal values and provide questions the patient can ask their doctor.
Return ONLY valid JSON matching the requested schema.`;

    let contents: any;
    if (typeof fileBuffer === 'string') {
      contents = `Language: ${language}\nMedical Report Text Content:\n${fileBuffer}`;
    } else {
      const base64Data = fileBuffer.toString('base64');
      contents = {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          {
            text: `Analyze this medical lab report image/document in language '${language}'. Extract parameters, ranges, abnormal findings, simplified explanations, and questions for doctor. Return JSON schema.`,
          },
        ],
      };
    }

    const response = await generateContentWithRetryAndFallback({
      contents,
      systemInstruction,
      responseMimeType: 'application/json',
    });

    const rawText = response.text || '';
    const cleanedJson = cleanJsonResponse(rawText);

    try {
      return JSON.parse(cleanedJson);
    } catch (e) {
      console.error('[Gemini Report ERROR] JSON Parse failed:', e);
      throw new Error('Unable to parse lab report results from AI vision engine.');
    }
  }

  static async chatWithAssistant(userMessage: string, history: any[] = [], language = 'en', requestId?: string): Promise<string> {
    const aiClient = getAi();
    if (!aiClient || !this.isAvailable()) {
      throw new Error('GEMINI_API_KEY is not configured on the server.');
    }

    const systemInstruction = `You are HealAI Pro, a concise AI health information assistant in language '${language}'.
Answer in 1 sentence if possible, max 40 words.
Include: "I am an AI assistant, not a doctor. This is informational only, not a substitute for professional medical diagnosis or treatment."
For emergencies, advise calling local emergency services immediately.
Do not give prescription dosages or specific drug regimens.`;

    const contents: any[] = [];
    const recentHistory = history.slice(-2);
    recentHistory.forEach((item) => {
      if (item.role === 'user' || item.role === 'model') {
        const txt = item.text || item.content || item.message || '';
        if (!txt) return;
        contents.push({
          role: item.role === 'user' ? 'user' : 'model',
          parts: [{ text: txt }],
        });
      } else if (item.message) {
        contents.push({
          role: 'user',
          parts: [{ text: item.message }],
        });
        if (item.response) {
          contents.push({
            role: 'model',
            parts: [{ text: item.response }],
          });
        }
      }
    });
    contents.push({
      role: 'user',
      parts: [{ text: userMessage }],
    });

    const response = await generateContentWithRetryAndFallback({
      contents,
      systemInstruction,
      maxOutputTokens: CHAT_MAX_OUTPUT_TOKENS,
      temperature: 0.1,
      fastMode: true,
      requestId,
    });

    return response.text || 'I am sorry, I could not generate a response at this time.';
  }
}
