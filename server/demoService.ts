import { AnalysisRecord } from '../src/types';

export class DemoService {
  static getDemoAnalysis(payload: {
    symptoms: string[];
    description?: string;
    age?: number;
    gender?: string;
    duration?: string;
    severityInput?: string;
    existingConditions?: string;
    allergies?: string;
    language?: string;
  }): AnalysisRecord {
    console.log('[Analysis] Generating Demo Mode response (external AI service unconfigured or unavailable)');

    const symptomsList = payload.symptoms && payload.symptoms.length > 0
      ? payload.symptoms
      : ['Fever', 'Headache'];

    const hasChestPain = symptomsList.some(s => s.toLowerCase().includes('chest')) || (payload.description || '').toLowerCase().includes('chest');
    const hasBreathless = symptomsList.some(s => s.toLowerCase().includes('shortness of breath'));

    const red_flags: string[] = [];
    let severity: 'Low' | 'Moderate' | 'High' | 'Emergency' = (payload.severityInput as any) || 'Moderate';

    if (hasChestPain || hasBreathless) {
      severity = 'Emergency';
      red_flags.push('Urgent chest pain or difficulty breathing reported. Please call emergency services immediately.');
    }

    const ageText = payload.age ? ` (Age: ${payload.age}, Gender: ${payload.gender || 'Not specified'})` : '';
    const durationText = payload.duration ? ` reported over ${payload.duration}` : '';

    return {
      id: `demo_${Date.now().toString(36)}`,
      user_id: 'demo_user',
      symptoms: symptomsList,
      possible_conditions: [
        {
          name: symptomsList.includes('Fever') ? 'Viral Infection / Seasonal Flu (Demo Result)' : 'General Medical Assessment (Demo Result)',
          probability: 72,
          matching_symptoms: symptomsList,
          reason: `Combination of ${symptomsList.join(', ')}${durationText} typically aligns with common viral or upper respiratory conditions.`,
        },
        {
          name: 'Mild Fatigue / Dehydration (Demo Result)',
          probability: 40,
          matching_symptoms: symptomsList.slice(0, 1),
          reason: 'Secondary physiological response to acute illness or insufficient fluid intake.',
        },
      ],
      severity,
      red_flags,
      recommendations: {
        general_guidance: [
          'Rest in a comfortable, well-ventilated room.',
          'Maintain regular fluid intake with water or electrolyte solutions.',
          'Monitor body temperature and symptom progression twice daily.',
        ],
        prevention: [
          'Practice frequent hand washing with soap and water.',
          'Cover mouth and nose when coughing or sneezing.',
          'Avoid sharing personal utensils during active symptoms.',
        ],
        doctor_consultation: 'Demo result — external AI service unavailable. Consult a qualified physician for actual diagnosis.',
      },
      ai_explanation: `Demo Result — External AI service unavailable. Showing educational sample data for symptoms: ${symptomsList.join(', ')}${ageText}${durationText}.`,
      language: payload.language || 'en',
      created_at: new Date().toISOString(),
    };
  }

  static getDemoChatResponse(message: string, language: string = 'en'): string {
    const responses: Record<string, string> = {
      en: `[Demo Mode] Thank you for your question regarding "${message}". Please note that external AI services (Gemini API) are currently unavailable or unconfigured. In general, for health concerns, always consult a qualified healthcare professional. This is informational only and not a substitute for professional medical advice.`,
      hi: `[डेमो मोड] आपके प्रश्न "${message}" के लिए धन्यवाद। कृपया ध्यान दें कि बाहरी AI सेवाएँ (Gemini API) वर्तमान में अनुपलब्ध या कॉन्फ़िगर नहीं हैं। स्वास्थ्य संबंधी चिंताओं के लिए, हमेशा एक योग्य स्वास्थ्य देखभाल पेशेवर से परामर्श लें। यह केवल सूचनात्मक है और पेशेवर चिकित्सा सलाह का विकल्प नहीं है।`,
      ta: `[டெமோ பயன்முறை] "${message}" தொடர்பான உங்கள் கேள்விக்கு நன்றி. Gemini API போன்ற வெளிப்புற AI சேவைகள் தற்போது கிடைக்கவில்லை அல்லது உள்ளமைக்கப்படவில்லை என்பதை நினைவில் கொள்ளவும். சுகாதாரக் கவலைகளுக்கு, எப்போதும் தகுதிவாய்ந்த சுகாதார நிபுணரை அணுகவும். இது தகவலுக்காக மட்டுமே மற்றும் தொழில்முறை மருத்துவ ஆலோசனைக்கு மாற்றாக அல்ல.`,
      te: `[డెమో మోడ్] "${message}" గురించి మీ ప్రశ్నకు ధన్యవాదాలు. గమనించండి, బాహ్య AI సేవలు (Gemini API) ప్రస్తుతం అందుబాటులో లేవు లేదా కాన్ఫిగర్ చేయబడలేదు. ఆరోగ్య సంబంధిత ఆందోళనల కోసం, ఎల్లప్పుడూ అర్హత కలిగిన ఆరోగ్య సంరక్షణ నిపుణులను సంప్రదించండి. ఇది కేవలం సమాచారమే మరియు వృత్తిపరమైన వైద్య సలహాకు ప్రత్యామ్నాయం కాదు.`,
      ml: `[ഡെമോ മോഡ്] "${message}" എന്നതുമായി ബന്ധപ്പെട്ട നിങ്ങളുടെ ചോദ്യത്തിന് നന്ദി. എക്സ്റ്റെർണൽ AI സേവനങ്ങൾ (Gemini API) നിലവിൽ ലഭ്യമല്ല അല്ലെങ്കിൽ കോൺഫിഗർ ചെയ്യപ്പെട്ടിട്ടില്ലെന്നത് ദയവായി ശ്രദ്ധിക്കുക. ആരോഗ്യപരമായ ആശങ്കകൾക്ക്, എല്ലായ്പ്പോഴും യോഗ്യതയുള്ള ആരോഗ്യ സേവന വിദഗ്ധರನ್ನು സമീപിക്കുക. ഇത് معلومات മാത്രമാണ്, പ്രൊഫഷണൽ മെഡിക്കൽ ഉപദേശത്തിന് പകരമല്ല.`,
      kn: `[ಡೆಮೊ ಮೋಡ್] "${message}" ಕುರಿತಾದ ನಿಮ್ಮ ಪ್ರಶ್ನೆಗೆ ಧನ್ಯವಾದಗಳು. ದಯವಿಟ್ಟು ಗಮನಿಸಿ, ಬಾಹ್ಯ AI ಸೇವೆಗಳು (Gemini API) ಪ್ರಸ್ತುತ ಲಭ್ಯವಿಲ್ಲ ಅಥವಾ ಕಾನ್ಫಿಗರ್ ಮಾಡಲಾಗಿಲ್ಲ. ಆರೋಗ್ಯ ಕಾಳಜಿಗಳಿಗಾಗಿ, ಯಾವಾಗಲೂ ಅರ್ಹತ ಪಡೆದ ಆರೋಗ್ಯ ರಕ್ಷಣಾ ವೃತ್ತಿಪರರನ್ನು ಸಂಪರ್ಕಿಸಿ. ಇದು ಮಾಹಿತಿಗಾಗಿ ಮಾತ್ರ ಮತ್ತು ವೃತ್ತಿಪರ ವೈದ್ಯಕೀಯ ಸಲಹೆಗೆ ಬದಲಿಯಾಗುವುದಿಲ್ಲ.`,
    };
    return responses[language] || responses['en'];
  }

  static getDemoReportAnalysis(): any {
    return {
      summary: '[Demo Mode] Medical report parsed using sample educational data. Gemini OCR service is currently unavailable.',
      findings: [
        { parameter: 'Hemoglobin', value: '13.5', unit: 'g/dL', reference_range: '12.0 - 15.5', status: 'Normal' },
        { parameter: 'WBC Count', value: '11.2', unit: '10^3/uL', reference_range: '4.5 - 11.0', status: 'High' },
        { parameter: 'Platelets', value: '250', unit: '10^3/uL', reference_range: '150 - 450', status: 'Normal' },
      ],
      simplified_terms: [
        { term: 'WBC Count', definition: 'White Blood Cell count — elevated values indicate the body is fighting an active infection or inflammation.' },
      ],
      abnormal_values: ['WBC Count (11.2 10^3/uL - Slightly Elevated)'],
      doctor_questions: ['What does the slightly elevated WBC count mean for my recent symptoms?'],
      disclaimer: 'Demo result — external AI service unavailable. Not a substitute for professional lab interpretation.',
    };
  }
}
