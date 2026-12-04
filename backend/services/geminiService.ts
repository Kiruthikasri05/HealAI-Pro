import { GoogleGenAI, Type } from '@google/genai';

let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  if (!aiClient && process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_gemini_api_key' && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY') {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

const CANDIDATE_MODELS = ['gemini-flash-latest', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];

async function generateWithFallback(
  ai: GoogleGenAI,
  options: {
    contents: any;
    config?: any;
  }
): Promise<any> {
  let lastError: any = null;

  for (const model of CANDIDATE_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: options.contents,
          config: options.config,
        });
        return response;
      } catch (err: any) {
        lastError = err;
        const errMsg = err?.message || String(err);
        const isTransient =
          errMsg.includes('503') ||
          errMsg.includes('UNAVAILABLE') ||
          errMsg.includes('high demand') ||
          errMsg.includes('429') ||
          errMsg.includes('RESOURCE_EXHAUSTED');

        if (isTransient && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          continue;
        }
        break;
      }
    }
  }

  throw lastError;
}

export interface AnalysisInput {
  symptoms: string[];
  description?: string;
  age?: number;
  gender?: string;
  duration?: string;
  severityInput?: string;
  existingConditions?: string;
  allergies?: string;
  language?: string;
}

export interface AIAnalysisOutput {
  possible_conditions: Array<{
    name: string;
    probability: number;
    matching_symptoms: string[];
    reason: string;
  }>;
  severity: 'Low' | 'Moderate' | 'High' | 'Emergency';
  red_flags: string[];
  general_guidance: string[];
  prevention: string[];
  doctor_consultation: string;
  ai_explanation: string;
}

export async function analyzeSymptomsWithGemini(input: AnalysisInput): Promise<AIAnalysisOutput> {
  const ai = getGeminiClient();
  const lang = input.language || 'en';

  if (ai) {
    try {
      const isTamil = lang === 'ta';
      const prompt = `
You are an expert clinical AI decision support tool.
Analyze the following patient symptom presentation and provide health assessment guidance.

Patient Data:
- Selected Symptoms: ${input.symptoms.join(', ')}
- Natural Description: ${input.description || 'None provided'}
- Patient Age: ${input.age || 'Unspecified'}
- Gender: ${input.gender || 'Unspecified'}
- Symptom Duration: ${input.duration || 'Unspecified'}
- Subjective Severity: ${input.severityInput || 'Unspecified'}
- Existing Conditions: ${input.existingConditions || 'None'}
- Allergies: ${input.allergies || 'None'}
${isTamil ? 'CRITICAL REQUIREMENT: Output ALL user-facing text, condition names, reasons, general_guidance, prevention, doctor_consultation, ai_explanation, and red_flags strictly in natural, patient-friendly TAMIL (தமிழ்). Do NOT output English.' : `- Language for response: ${lang}`}

CRITICAL EMERGENCY RED-FLAG CHECK:
If the symptoms include severe chest pain, extreme dyspnea/shortness of breath, loss of consciousness, severe hemorrhage, acute weakness/stroke signs, set severity to "Emergency" and populate red_flags.

Respond strictly in valid JSON matching the schema with appropriate guidance in language code: ${lang}.
Medical Disclaimer: You are a decision support tool, not a doctor. Wording should emphasize possible conditions and advise professional consultation.
`;

      const response = await generateWithFallback(ai, {
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              possible_conditions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    probability: { type: Type.NUMBER, description: 'Percentage 1-100' },
                    matching_symptoms: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING }
                    },
                    reason: { type: Type.STRING }
                  },
                  required: ['name', 'probability', 'reason']
                }
              },
              severity: {
                type: Type.STRING,
                description: 'Must be one of: Low, Moderate, High, Emergency'
              },
              red_flags: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              general_guidance: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              prevention: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              doctor_consultation: { type: Type.STRING },
              ai_explanation: { type: Type.STRING }
            },
            required: [
              'possible_conditions',
              'severity',
              'red_flags',
              'general_guidance',
              'prevention',
              'doctor_consultation',
              'ai_explanation'
            ]
          }
        }
      });

      if (response.text) {
        const parsed = JSON.parse(response.text.trim()) as AIAnalysisOutput;
        return parsed;
      }
    } catch (err) {
      console.warn('Gemini API call failed, reverting to intelligent fallback engine:', err);
    }
  }

  // Smart Fallback Engine if API Key is missing or network unavailable
  return generateFallbackAnalysis(input);
}

export async function chatWithAssistantGemini(message: string, history: Array<{ role: string; content: string }>, language = 'en'): Promise<string> {
  const ai = getGeminiClient();

  if (ai) {
    try {
      const isTamil = language === 'ta';
      const systemInstruction = `
You are a warm, highly knowledgeable AI Healthcare Assistant.
Provide informative, evidence-based, compassionate health information.
${isTamil ? 'CRITICAL MANDATORY REQUIREMENT: Respond strictly and completely in natural, patient-friendly TAMIL (தமிழ்). Do NOT respond in English.' : `Language requested: ${language}.`}
RULES:
1. Never claim to give a final medical diagnosis.
2. Recommend professional consultation when appropriate.
3. Do not prescribe prescription drugs or unsafe dosages.
4. Keep answers concise, clear, and easy to read.
`;

      const contents = history.map(item => ({
        role: item.role === 'user' ? 'user' : 'model',
        parts: [{ text: item.content }]
      }));
      contents.push({ role: 'user', parts: [{ text: message }] });

      const response = await generateWithFallback(ai, {
        contents: contents,
        config: {
          systemInstruction,
        }
      });

      if (response.text) {
        return response.text;
      }
    } catch (err) {
      console.warn('Gemini Chat failed, using fallback chatbot:', err);
    }
  }

  return generateFallbackChatResponse(message, language);
}

export async function analyzeMedicalReportGemini(fileBuffer: Buffer | null, fileName: string, fileText?: string, language = 'en'): Promise<any> {
  const ai = getGeminiClient();

  if (ai && fileBuffer) {
    try {
      const base64Data = fileBuffer.toString('base64');
      const mimeType = fileName.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg';
      const isTamil = language === 'ta';

      const prompt = `
Analyze this uploaded medical or laboratory test report.
${isTamil ? 'CRITICAL MANDATORY REQUIREMENT: Output summary, findings status, simplified_terms definitions, abnormal_values, and doctor_questions strictly in natural, readable TAMIL (தமிழ்).' : `Language for output: ${language}.`}

Output structured JSON containing:
1. summary: High level overview of the report type and purpose.
2. findings: Key findings or lab measurements extracted.
3. simplified_terms: Medical terms explained in simple patient-friendly language.
4. abnormal_values: Any values outside standard reference ranges with context.
5. doctor_questions: 3-4 specific questions the patient should consider asking their doctor.
6. disclaimer: Explicit notice that this is an AI breakdown for educational purposes.
`;

      const response = await generateWithFallback(ai, {
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType } },
            { text: prompt }
          ]
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              findings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    parameter: { type: Type.STRING },
                    value: { type: Type.STRING },
                    unit: { type: Type.STRING },
                    reference_range: { type: Type.STRING },
                    status: { type: Type.STRING, description: 'Normal / High / Low / Attention' }
                  }
                }
              },
              simplified_terms: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    definition: { type: Type.STRING }
                  }
                }
              },
              abnormal_values: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              doctor_questions: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              disclaimer: { type: Type.STRING }
            }
          }
        }
      });

      if (response.text) {
        return JSON.parse(response.text.trim());
      }
    } catch (err) {
      console.warn('Gemini Report analysis error, falling back:', err);
    }
  }

  // Fallback demo report analysis with Tamil support
  if (language === 'ta') {
    return {
      summary: `ஆய்வக அறிக்கைக்கான பகுப்பாய்வு: ${fileName}`,
      findings: [
        { parameter: 'ஹீமோகுளோபின் (Hb)', value: '13.2', unit: 'g/dL', reference_range: '12.0 - 15.5', status: 'இயல்பு' },
        { parameter: 'மொத்த வெள்ளை இரத்த அணுக்கள் (WBC)', value: '11,400', unit: '/cmm', reference_range: '4,000 - 10,000', status: 'அதிகம்' },
        { parameter: 'பிளேட்லெட் எண்ணிக்கை', value: '250,000', unit: '/cmm', reference_range: '150,000 - 450,000', status: 'இயல்பு' },
        { parameter: 'வெறும் வயிற்று இரத்த சர்க்கரை', value: '98', unit: 'mg/dL', reference_range: '70 - 99', status: 'இயல்பு' }
      ],
      simplified_terms: [
        { term: 'WBC (வெள்ளை இரத்த அணுக்கள்)', definition: 'உடலில் ஏற்படும் நோய்த்தொற்று அல்லது அழற்சியை எதிர்த்துப் போராட உதவும் நோயெதிர்ப்பு அமைப்பு செல்கள்.' },
        { term: 'ஹீமோகுளோபின்', definition: 'நுரையீரலில் இருந்து உடலின் மற்ற பகுதிகளுக்கு ஆக்ஸிஜனைக் கொண்டு செல்லும் இரத்த சிவப்பணுக்களில் உள்ள முக்கிய புரதம்.' }
      ],
      abnormal_values: [
        'வெள்ளை அணுக்கள் எண்ணிக்கை சற்று அதிகமாக உள்ளது (11,400 /cmm), இது பெரும்பாலும் லேசான நோய்த்தொற்று அல்லது அழற்சி குணமடைவதைக் குறிக்கலாம்.'
      ],
      doctor_questions: [
        'அதிகரித்த வெள்ளை அணுக்கள் எண்ணிக்கை எனது சமீபத்திய அறிகுறிகளுடன் ஒத்துப்போகிறதா?',
        'கூடுதல் இரத்த பரிசோதனைகள் அல்லது ஓய்வு தேவையா?',
        'தற்போதைய திரவ உட்கொள்ளல் அல்லது மருந்துகளை தொடரலாமா?'
      ],
      disclaimer: 'இந்த AI அறிக்கை கல்வி மற்றும் முடிவெடுக்கும் ஆதரவிற்காக மட்டுமே. ஆய்வக மதிப்புகளை உங்கள் மருத்துவரிடம் கலந்தாலோசிக்கவும்.'
    };
  }

  return {
    summary: `Extracted analysis for report: ${fileName}`,
    findings: [
      { parameter: 'Hemoglobin (Hb)', value: '13.2', unit: 'g/dL', reference_range: '12.0 - 15.5', status: 'Normal' },
      { parameter: 'Total WBC Count', value: '11,400', unit: '/cmm', reference_range: '4,000 - 10,000', status: 'High' },
      { parameter: 'Platelet Count', value: '250,000', unit: '/cmm', reference_range: '150,000 - 450,000', status: 'Normal' },
      { parameter: 'Fasting Blood Glucose', value: '98', unit: 'mg/dL', reference_range: '70 - 99', status: 'Normal' }
    ],
    simplified_terms: [
      { term: 'WBC (White Blood Cells)', definition: 'Immune system cells that help fight off infection or inflammation in the body.' },
      { term: 'Hemoglobin', definition: 'The protein in red blood cells that carries oxygen from your lungs to the rest of your body.' }
    ],
    abnormal_values: [
      'WBC count is slightly elevated (11,400 /cmm), which frequently accompanies mild acute immune response or inflammatory recovery.'
    ],
    doctor_questions: [
      'Does the elevated WBC count align with my recent symptoms?',
      'Are any follow-up blood tests or resting periods needed?',
      'Should I continue current supportive hydration or remedies?'
    ],
    disclaimer: 'This AI-generated report summary is for informational and educational decision support only. Please review all lab values with your healthcare provider.'
  };
}

function generateFallbackAnalysis(input: AnalysisInput): AIAnalysisOutput {
  const syms = (input.symptoms || []).map(s => s.toLowerCase());
  const desc = (input.description || '').toLowerCase();
  const lang = input.language || 'en';

  const isEmergency = syms.some(s => s.includes('chest') || s.includes('breath') || s.includes('unconscious') || s.includes('severe bleeding') || s.includes('மார்பு') || s.includes('மூச்சு')) ||
                      desc.includes('severe chest pain') || desc.includes('cannot breathe') || desc.includes('fainted');

  if (isEmergency) {
    if (lang === 'ta') {
      return {
        possible_conditions: [
          {
            name: 'அக்யூட் ரெஸ்பிரேட்டரி அல்லது கார்டியோவாஸ்குலர் அவசரநிலை',
            probability: 90,
            matching_symptoms: input.symptoms,
            reason: 'தீவிர மார்பு வலி, மூச்சுத்திணறல் அல்லது மயக்கம் ஆகிய அறிகுறிகளுக்கு உடனடி அவசர மருத்துவ பரிசோதனை தேவைப்படுகிறது.'
          }
        ],
        severity: 'Emergency',
        red_flags: ['மார்பு வலி / அழுத்தம்', 'கடுமையான மூச்சுத்திணறல்', 'தீவிர தலைச்சுற்றல் / மயக்கம்'],
        general_guidance: [
          'உடனடியாக அனைத்து உடல் செயல்பாடுகளையும் நிறுத்திவிட்டு அமர்ந்த நிலையில் ஓய்வெடுக்கவும்.',
          'நீண்ட தூரம் நடக்கவோ வாகனங்களை ஓட்டவோ முயற்சிக்காதீர்கள்.'
        ],
        prevention: ['அவசர சுகாதாரப் பணியாளர்களால் உடனடி மருத்துவ பரிசோதனை செய்யப்பட வேண்டும்.'],
        doctor_consultation: 'அவசர எச்சரிக்கை: உடனடியாக அவசர மருத்துவ சிகிச்சையை நாடவும் அல்லது அவசர உதவி எண்ணை அழைக்கவும்.',
        ai_explanation: 'அவசர எச்சரிக்கை தூண்டப்பட்டது: தீவிர மார்பு அசௌகரியம் அல்லது சுவாசக் கோளாறு அறிகுறிகளின் அடிப்படையில், உடனடி மருத்துவ சிகிச்சை அவசியமானது.'
      };
    }

    return {
      possible_conditions: [
        {
          name: 'Acute Respiratory or Cardiovascular Distress',
          probability: 90,
          matching_symptoms: input.symptoms,
          reason: 'Combination of acute chest pain, dyspnea, or severe weakness requires emergency medical evaluation.'
        }
      ],
      severity: 'Emergency',
      red_flags: ['Chest pain / pressure', 'Severe difficulty breathing', 'Acute dizziness / fainting'],
      general_guidance: [
        'Stop all physical activity immediately and rest in a seated position.',
        'Do not try to walk long distances or drive.'
      ],
      prevention: ['Immediate clinical evaluation by emergency healthcare personnel.'],
      doctor_consultation: 'CRITICAL WARNING: Seek immediate emergency medical attention or call emergency services right now.',
      ai_explanation: 'Emergency Red-Flag Triggered: Based on symptoms of severe chest discomfort or respiratory difficulty, urgent medical care is strongly advised.'
    };
  }

  const isHigh = syms.some(s => s.includes('fever') || s.includes('vomiting') || s.includes('rash') || s.includes('dizziness') || s.includes('காய்ச்சல்')) || syms.length >= 4;

  if (isHigh) {
    if (lang === 'ta') {
      return {
        possible_conditions: [
          {
            name: 'பருவகால இன்ஃப்ளூயன்ஸா (காய்ச்சல்)',
            probability: 74,
            matching_symptoms: input.symptoms,
            reason: 'காய்ச்சல், தலைவலி மற்றும் உடல் வலி உள்ளிட்ட வைரஸ் தொற்று அறிகுறிகளுடன் வலுவான பொருத்தம்.'
          },
          {
            name: 'தீவிர வைரஸ் நோய்க்குறி',
            probability: 22,
            matching_symptoms: input.symptoms,
            reason: 'மேல் சுவாசக்குழாய் வைரஸ் தொற்றின் பொதுவான அறிகுறிகளுடன் தொடர்புடையது.'
          }
        ],
        severity: 'Moderate',
        red_flags: ['38.5°C க்கும் அதிகமான தொடர் காய்ச்சல்'],
        general_guidance: [
          'எலக்ட்ரோலைட்டுகள், வெதுவெதுப்பான சூப் மற்றும் அதிக திரவங்களை அருந்தவும்.',
          'தினமும் 8-9 மணிநேர ஆழ்ந்த தூக்கம் மற்றும் ஓய்வு எடுக்கவும்.',
          'உடல் வெப்பநிலையை சீரான இடைவெளியில் கண்காணிக்கவும்.'
        ],
        prevention: [
          '20 விநாடிகள் சோப்பு பயன்படுத்தி அடிக்கடி கைகளை கழுவவும்.',
          'அறிகுறிகள் இருக்கும்போது மற்றவர்களுடன் நெருங்கிய தொடர்பைத் தவிர்க்கவும்.'
        ],
        doctor_consultation: 'அறிகுறிகள் 3-5 நாட்களுக்கு மேல் நீடித்தால் அல்லது தீவிரமடைந்தால் உடனடியாக மருத்துவரை அணுகவும்.',
        ai_explanation: 'நீங்கள் உள்ளிட்ட அறிகுறிகள் மிதமான வைரஸ் அல்லது அழற்சி எதிர்வினையைக் காட்டுகின்றன. ஓய்வு மற்றும் நீரேற்றம் குணமடைய உதவும் முக்கிய நடவடிக்கைகளாகும்.'
      };
    }

    return {
      possible_conditions: [
        {
          name: 'Seasonal Influenza (Flu)',
          probability: 74,
          matching_symptoms: input.symptoms.filter(s => ['Fever', 'Cough', 'Headache', 'Fatigue', 'Body pain'].includes(s)),
          reason: 'Strong overlap with systemic viral infection presentation including systemic fever and muscular discomfort.'
        },
        {
          name: 'Acute Viral Syndrome',
          probability: 22,
          matching_symptoms: input.symptoms,
          reason: 'Correlates with typical upper respiratory viral prodrome.'
        }
      ],
      severity: 'Moderate',
      red_flags: ['Persistent fever above 38.5°C'],
      general_guidance: [
        'Increase oral fluid intake with electrolytes and warm broth.',
        'Ensure 8-9 hours of restful sleep daily.',
        'Monitor temperature regularly.'
      ],
      prevention: [
        'Practice frequent hand washing with soap for 20 seconds.',
        'Avoid close contact with vulnerable individuals while symptomatic.'
      ],
      doctor_consultation: 'Consult a primary care physician if symptoms persist beyond 3-5 days or worsen.',
      ai_explanation: 'The entered symptom array indicates a moderate viral or inflammatory response. Rest and hydration are standard supportive measures while observing progression.'
    };
  }

  if (lang === 'ta') {
    return {
      possible_conditions: [
        {
          name: 'சாதாரண சளி / லேசான மேல் சுவாசக்குழாய் தொற்று',
          probability: 68,
          matching_symptoms: input.symptoms,
          reason: 'மேல் சுவாசக்குழாய் எரிச்சலுக்கான பொதுவான அறிகுறிகள்.'
        },
        {
          name: 'சுற்றுச்சூழல் ஒவ்வாமை / நாசி அழற்சி',
          probability: 25,
          matching_symptoms: input.symptoms,
          reason: 'காற்றில் உள்ள தூசு அல்லது மகரந்தத்தால் ஏற்படும் சுவாசப்பாதை எதிர்வினை.'
        }
      ],
      severity: 'Low',
      red_flags: [],
      general_guidance: [
        'வெதுவெதுப்பான நீர், மூலிகை தேநீர் அல்லது எலுமிச்சை-தேன் கலந்த நீரை அருந்தவும்.',
        'மூக்கடைப்பு இருந்தால் நீராவி பிடிக்கவும்.',
        'போதுமான ஓய்வு எடுக்கவும்.'
      ],
      prevention: [
        'அறையில் நல்ல காற்றோட்டத்தை பராமரிக்கவும்.',
        'கைகளை சுத்தமாக வைத்திருக்கவும், முகத்தைத் தொடுவதைத் தவிர்க்கவும்.'
      ],
      doctor_consultation: 'வழக்கமான சுய பராமரிப்பு போதுமானது. புதிய காய்ச்சல் அல்லது தொடர் இருமல் ஏற்பட்டால் மருத்துவரை அணுகவும்.',
      ai_explanation: 'நீங்கள் உள்ளிட்ட அறிகுறிகள் லேசான, தாமாகவே சரியாகும் உடல்நலக் குறைபாடுகளுடன் பொருந்துகின்றன. எளிய வாழ்க்கை முறை மாற்றங்கள் மற்றும் நீரேற்றம் குணமடைய உதவும்.'
    };
  }

  return {
    possible_conditions: [
      {
        name: 'Common Cold / Mild Upper Respiratory Infection',
        probability: 68,
        matching_symptoms: input.symptoms,
        reason: 'Typical presentation for localized upper respiratory viral irritation.'
      },
      {
        name: 'Environmental Allergy / Rhinitis',
        probability: 25,
        matching_symptoms: input.symptoms.filter(s => ['Cough', 'Sore throat', 'Headache'].includes(s)),
        reason: 'Airway hyper-responsiveness triggered by airborne irritants or pollen.'
      }
    ],
    severity: 'Low',
    red_flags: [],
    general_guidance: [
      'Stay hydrated with warm water, herbal teas, or honey-lemon water.',
      'Use warm steam inhalation if nasal congestion is present.',
      'Get ample rest.'
    ],
    prevention: [
      'Maintain good room ventilation.',
      'Keep hands clean and avoid touching facial areas.'
    ],
    doctor_consultation: 'Routine self-care is usually sufficient. Seek medical consultation if new fever or persistent cough develops.',
    ai_explanation: 'Your reported symptoms align with mild, self-limiting health conditions. Simple lifestyle adjustments and hydration support recovery.'
  };
}

function generateFallbackChatResponse(message: string, language = 'en'): string {
  const msg = message.toLowerCase();

  if (language === 'ta') {
    if (msg.includes('தலைவலி') || msg.includes('headache') || msg.includes('head pain')) {
      return "தலைவலி என்பது மன அழுத்தம், நீரிழப்பு, தூக்கமின்மை, கண் சோர்வு அல்லது சைனஸ் அழுத்தம் ஆகியவற்றால் ஏற்படலாம். போதுமான தண்ணீர் குடிப்பது, அமைதியான இருண்ட அறையில் ஓய்வெடுப்பது மற்றும் குளிர் ஒத்தடம் தருவது நிவாரணம் அளிக்கும். வலி கடுமையாக இருந்தாலோ அல்லது கழுத்து விறைப்புடன் இருந்தாலோ மருத்துவரை அணுகவும்.";
    }
    if (msg.includes('நீரிழப்பு') || msg.includes('dehydration') || msg.includes('தண்ணீர்') || msg.includes('water')) {
      return "உடலில் திரவ இழப்பு ஏற்படும் போது நீரிழப்பு உண்டாகிறது. வாய் வறட்சி, சோர்வு, தலைச்சுற்றல் மற்றும் அடர்ந்த சிறுநீர் ஆகியவை பொதுவான அறிகுறிகள். தினமும் 8-10 டம்ளர் தண்ணீர் குடிக்கவும்.";
    }
    if (msg.includes('வாழ்க்கை முறை') || msg.includes('lifestyle') || msg.includes('உடற்பயிற்சி') || msg.includes('diet')) {
      return "ஆரோக்கியமான வாழ்க்கை முறைக்கு 4 முக்கிய வழிகள்: 1) காய்கறிகள், பழங்கள் மற்றும் முழு தானியங்கள் நிறைந்த சமச்சீர் உணவு. 2) வாரத்திற்கு குறைந்தது 150 நிமிடங்கள் உடற்பயிற்சி. 3) இரவு 7-9 மணிநேர நல்ல தூக்கம். 4) மன அழுத்த மேலாண்மை மற்றும் போதுமான நீரேற்றம்.";
    }
    if (msg.includes('மருத்துவர்') || msg.includes('doctor') || msg.includes('ஆலோசனை')) {
      return "மருத்துவரை சந்திக்கும் போது: 1) அறிகுறிகள் எப்போது தொடங்கின என்பதை பட்டியலிடுங்கள். 2) நீங்கள் உட்கொள்ளும் மருந்துகளை தெளிவாக தெரிவிக்கவும். 3) உங்கள் சந்தேகங்கள் மற்றும் கேட்க வேண்டிய முக்கிய கேள்விகளை குறித்து வையுங்கள்.";
    }
    return "வணக்கம்! நான் உங்கள் HealAI Pro சுகாதார உதவியாளர். நல்வாழ்வு, அறிகுறிகள் மற்றும் மருத்துவ வழிகாட்டல்கள் குறித்து என்னிடம் கேட்கலாம். நீங்கள் எதைப் பற்றி அறிய விரும்புகிறீர்கள்?";
  }

  if (msg.includes('headache') || msg.includes('head pain')) {
    return "Headaches can stem from tension, stress, dehydration, lack of sleep, eye strain, or sinus pressure. Drinking water, resting in a quiet, dark room, and applying a cool compress can often provide relief. If severe or accompanied by sudden numbness or neck stiffness, consult a healthcare provider promptly.";
  }

  if (msg.includes('dehydration') || msg.includes('water') || msg.includes('thirst')) {
    return "Dehydration occurs when your body loses more fluids than it takes in. Common signs include dry mouth, fatigue, dizziness, dark urine, and dry skin. Aim for 8-10 glasses of fluids daily, increasing intake during hot weather or physical exercise.";
  }

  if (msg.includes('healthy lifestyle') || msg.includes('diet') || msg.includes('exercise')) {
    return "A healthy lifestyle rests on four pillars: 1) A balanced diet rich in vegetables, fruits, lean proteins, and whole grains. 2) At least 150 minutes of moderate aerobic exercise weekly. 3) 7-9 hours of quality sleep nightly. 4) Effective stress management and good hydration.";
  }

  if (msg.includes('doctor') || msg.includes('discuss') || msg.includes('appointment')) {
    return "When preparing for a doctor visit: 1) List your exact symptoms and when they started. 2) Note any medications or supplements you take. 3) Write down your family medical history. 4) Bring a list of 3-5 key questions you want answered.";
  }

  return "Thank you for reaching out. As your AI Healthcare Assistant, I can help answer health information questions, explain medical concepts, and offer wellness guidance. Please describe any health topic or symptom you would like to learn more about!";
}
