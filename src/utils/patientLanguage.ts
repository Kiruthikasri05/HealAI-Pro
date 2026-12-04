import { SupportedLanguage, AnalysisRecord } from '../types';

/**
 * Patient-Friendly Language Layer (HealAI Pro)
 *
 * Converts complex medical, biological, and technical terminology
 * into simple, everyday, clear, and reassuring language that any person
 * without medical training can easily understand. Supports English, Tamil (தமிழ்),
 * and Indian languages.
 */

// Core medical jargon replacement mappings for English
const MEDICAL_REPLACEMENTS: Array<{ regex: RegExp; replacement: string }> = [
  { regex: /\bupper respiratory tract irritation\b/gi, replacement: 'irritation in the nose and throat' },
  { regex: /\bupper respiratory tract\b/gi, replacement: 'nose, throat, and breathing passages' },
  { regex: /\bupper respiratory\b/gi, replacement: 'nose, throat, and breathing' },
  { regex: /\brespiratory irritation\b/gi, replacement: 'irritation in the nose or throat' },
  { regex: /\brespiratory\b/gi, replacement: 'breathing-related' },
  { regex: /\bpharyngitis\b/gi, replacement: 'sore throat' },
  { regex: /\brhinovirus\b/gi, replacement: 'common cold virus' },
  { regex: /\bmucosal tissue involvement\b/gi, replacement: 'irritation in the lining of the throat or nose' },
  { regex: /\bmucosal\b/gi, replacement: 'inner lining' },
  { regex: /\bauscultation\b/gi, replacement: 'listening to breathing sounds with a stethoscope' },
  { regex: /\bpalpation\b/gi, replacement: 'physical touch or exam' },
  { regex: /\bfatigue\b/gi, replacement: 'tiredness' },
  { regex: /\bfebrile response\b/gi, replacement: 'fever' },
  { regex: /\bfebrile prodrome\b/gi, replacement: 'early fever signs' },
  { regex: /\bfebrile\b/gi, replacement: 'fever' },
  { regex: /\bpyrexia\b/gi, replacement: 'fever' },
  { regex: /\bmyalgia\b/gi, replacement: 'muscle or body pain' },
  { regex: /\barthralgia\b/gi, replacement: 'joint pain' },
  { regex: /\bcephalgia\b/gi, replacement: 'headache' },
  { regex: /\bcephalic pressure\b/gi, replacement: 'head pressure' },
  { regex: /\bdyspnea\b/gi, replacement: 'difficulty breathing' },
  { regex: /\bshortness of breath\b/gi, replacement: 'difficulty breathing' },
  { regex: /\bnausea\b/gi, replacement: 'feeling sick to your stomach' },
  { regex: /\bemesis\b/gi, replacement: 'vomiting' },
  { regex: /\bdiarrhea\b/gi, replacement: 'loose stools' },
  { regex: /\bimmune response\b/gi, replacement: "the body's response to an infection" },
  { regex: /\bimmune defense\b/gi, replacement: "fighting off an illness" },
  { regex: /\bviral exposure\b/gi, replacement: 'contact with a virus' },
  { regex: /\bviral infection\b/gi, replacement: 'viral illness' },
  { regex: /\bviral pathogens\b/gi, replacement: 'common viruses' },
  { regex: /\bpathogens\b/gi, replacement: 'viruses or bacteria' },
  { regex: /\bcytokines?\b/gi, replacement: 'natural chemical signals produced while fighting an infection' },
  { regex: /\binflammation\b/gi, replacement: 'swelling or irritation' },
  { regex: /\bneuro-inflammatory response\b/gi, replacement: 'nerve sensitivity during illness' },
  { regex: /\bacute\b/gi, replacement: 'sudden or short-term' },
  { regex: /\bchronic\b/gi, replacement: 'long-lasting' },
  { regex: /\bclinical\b/gi, replacement: 'medical' },
  { regex: /\bprognosis\b/gi, replacement: 'what may happen over time' },
  { regex: /\betiology\b/gi, replacement: 'possible cause' },
  { regex: /\bcomorbidity\b/gi, replacement: 'other health conditions' },
  { regex: /\bcomorbidities\b/gi, replacement: 'other health conditions' },
  { regex: /\bsymptomatology\b/gi, replacement: 'symptoms' },
  { regex: /\bcorrelates with\b/gi, replacement: 'can be seen with' },
  { regex: /\bstrongly correlates with\b/gi, replacement: 'is often seen together with' },
  { regex: /\bindicative of\b/gi, replacement: 'may be linked to' },
  { regex: /\bconvergent symptom pattern\b/gi, replacement: 'a group of symptoms that often appear together' },
  { regex: /\bphysiological role\b/gi, replacement: 'how this connects to your body' },
  { regex: /\bphysiological\b/gi, replacement: 'related to how the body works' },
  { regex: /\bgastrointestinal\b/gi, replacement: 'stomach and digestive system' },
  { regex: /\bneurological\b/gi, replacement: 'related to the brain or nerves' },
  { regex: /\bcardiovascular\b/gi, replacement: 'related to the heart and blood vessels' },
  { regex: /\bcardiopulmonary\b/gi, replacement: 'heart and lung' },
  { regex: /\bsystemic manifestations\b/gi, replacement: 'general body symptoms' },
  { regex: /\bsystemic discomfort\b/gi, replacement: 'overall body aches and discomfort' },
  { regex: /\bsystemic\b/gi, replacement: 'whole-body' },
  { regex: /\bmanifestations\b/gi, replacement: 'symptoms' },
  { regex: /\bmanifestation\b/gi, replacement: 'symptom' },
  { regex: /\bobjective biomarkers\b/gi, replacement: 'medical lab test results' },
  { regex: /\bprodrome\b/gi, replacement: 'early stage symptoms' },
  { regex: /\bausculatory\b/gi, replacement: 'stethoscope' },
  { regex: /\bdefinitive diagnosis\b/gi, replacement: 'confirmed medical diagnosis' },
];

export const SYMPTOM_TRANSLATIONS: Record<string, Record<SupportedLanguage, string>> = {
  fever: { en: 'Fever', ta: 'காய்ச்சல்', hi: 'बुखार', te: 'జ్వరం', ml: 'പനി', kn: 'ಜ್ವರ' },
  cough: { en: 'Cough', ta: 'இருமல்', hi: 'खांसी', te: 'దగ్గు', ml: 'ചുമ', kn: 'ಕೆಮ್ಮು' },
  headache: { en: 'Headache', ta: 'தலைவலி', hi: 'सिरदर्द', te: 'తలనొప్పి', ml: 'തലവേദന', kn: 'ತಲೆನೋವು' },
  fatigue: { en: 'Tiredness', ta: 'சோர்வு', hi: 'थकान', te: 'అలసట', ml: 'ക്ഷീണം', kn: 'ಆಯಾಸ' },
  tiredness: { en: 'Tiredness', ta: 'சோர்வு', hi: 'थकान', te: 'అలసట', ml: 'ക്ഷീണം', kn: 'ಆಯಾಸ' },
  'sore throat': { en: 'Sore throat', ta: 'தொண்டை வலி', hi: 'गले में खराश', te: 'గొంతు నొప్పి', ml: 'തൊണ്ടവേദന', kn: 'ಗಂಟಲು ನೋವು' },
  nausea: { en: 'Feeling sick to your stomach', ta: 'குமட்டல்', hi: 'जी मिचलाना', te: 'వికారం', ml: 'ഓക്കാനം', kn: 'ವಾಕರಿಕೆ' },
  vomiting: { en: 'Vomiting', ta: 'வாந்தி', hi: 'उल्टी', te: 'వాంతులు', ml: 'ഛർദ്ദി', kn: 'ವಾಂತಿ' },
  'stomach pain': { en: 'Stomach pain', ta: 'வயிற்று வலி', hi: 'पेट दर्द', te: 'కడుపు నొప్పి', ml: 'വയറുവേദന', kn: 'ಹೊಟ್ಟೆ ನೋವು' },
  'abdominal pain': { en: 'Abdominal pain', ta: 'வயிற்று வலி', hi: 'पेट दर्द', te: 'కడుపు నొప్పి', ml: 'വയറുവേദന', kn: 'ಹೊಟ್ಟೆ ನೋವು' },
  'chest discomfort': { en: 'Chest discomfort', ta: 'மார்பு அசௌகரியம்', hi: 'सीने में बेचैनी', te: 'ఛాతీలో అసౌకర్యం', ml: 'നെഞ്ചിലെ അസ്വസ്ഥത', kn: 'ಎದೆ ಅಸ್ವಸ್ಥತೆ' },
  'shortness of breath': { en: 'Difficulty breathing', ta: 'மூச்சுத்திணறல்', hi: 'सांस लेने में कठिनाई', te: 'శ్వాస ఆడకపోవడం', ml: 'ശ്വാസതടസ്സം', kn: 'ಉಸಿರಾಟದ ತೊಂದರೆ' },
  dizziness: { en: 'Dizziness', ta: 'தலைச்சுற்றல்', hi: 'चक्कर आना', te: 'తలతిరగడం', ml: 'തലകറക്കം', kn: 'ತಲೆತಿರುಗುವಿಕೆ' },
  'body pain': { en: 'Muscle or body pain', ta: 'உடல் வலி', hi: 'बदन दर्द', te: 'శరీర నొప్పులు', ml: 'ശരീരവേദന', kn: 'ಮೈಕೈ ನೋವು' },
  'joint pain': { en: 'Joint pain', ta: 'மூட்டு வலி', hi: 'जोड़ों का दर्द', te: 'కీళ్ల నొప్పులు', ml: 'സന്ധിവേദന', kn: 'ಕೀಲು ನೋವು' },
  'skin rash': { en: 'Skin rash', ta: 'தோல் தடிப்பு', hi: 'त्वचा पर चकत्ते', te: 'చర్మ దద్దుర్లు', ml: 'ത്വക്ക് തിണർപ്പ്', kn: 'ಚರ್ಮದ ದದ್ದು' },
  diarrhea: { en: 'Loose stools', ta: 'வயிற்றுப்போக்கு', hi: 'दस्त', te: 'విరేచనాలు', ml: 'വയറിളക്കം', kn: 'ಅತಿಸಾರ' },
  'loss of taste or smell': { en: 'Loss of taste or smell', ta: 'சுவை அல்லது வாசனை இழப்பு', hi: 'स्वाद या गंध की कमी', te: 'రుచి లేదా వాసన కోల్పోవడం', ml: 'രുചിയോ മണമോ നഷ്ടപ്പെടൽ', kn: 'ರುಚಿ ಅಥವಾ ವಾಸನೆ ಕಳೆದುಕೊಳ್ಳುವುದು' },
  wheezing: { en: 'Wheezing', ta: 'மூச்சிரைப்பு', hi: 'घरघराहट', te: 'శ్వాసలో శబ్దం', ml: 'ശ്വാസംമുട്ടൽ', kn: 'ಉಬ್ಬಸ' },
  'excessive thirst': { en: 'Excessive thirst', ta: 'அதிக தாகம்', hi: 'अत्यधिक प्यास', te: 'విపరీతమైన దాహం', ml: 'അമിതമായ ദാഹം', kn: 'ವಿಪರೀತ ಬಾಯಾರಿಕೆ' },
  'blurry vision': { en: 'Blurry vision', ta: 'மங்கலான பார்வை', hi: 'धुंधली दृष्टि', te: 'మసక దృష్టి', ml: 'കാഴ്ച മങ്ങൽ', kn: 'ಮಸುಕಾದ ದೃಷ್ಟಿ' },
};

/**
 * Replace complex medical terminology in general text with simple everyday language.
 */
export function simplifyMedicalText(text?: string | null, language: SupportedLanguage = 'en'): string {
  if (!text) return '';
  let simplified = text;

  if (language === 'ta') {
    // Check common English phrases and translate them to natural Tamil
    if (simplified.includes('upper respiratory') || simplified.includes('viral infection') || simplified.includes('cold') || simplified.includes('flu')) {
      return 'நீங்கள் தெரிவித்த அறிகுறிகள் பொதுவான சளி, காய்ச்சல் போன்ற ஒரு வகை வைரஸ் தொற்றின் போது ஒன்றாகக் காணப்படலாம். இருப்பினும், இதே போன்ற அறிகுறிகள் வெவ்வேறு காரணங்களாலும் ஏற்படலாம் என்பதால், இது ஒரு குறிப்பிட்ட நோயை உறுதிப்படுத்த முடியாது.';
    }
    if (simplified.includes('Stop all physical activity') || simplified.includes('emergency')) {
      return 'உடனடியாக அனைத்து உடல் செயல்பாடுகளையும் நிறுத்திவிட்டு அமர்ந்த நிலையில் ஓய்வெடுக்கவும். தாமதிக்காமல் அவசர மருத்துவ உதவியை நாடவும்.';
    }
    if (simplified.includes('adequate oral hydration') || simplified.includes('Maintain oral')) {
      return 'வெதுவெதுப்பான நீர், எலக்ட்ரோலைட்டுகள் மற்றும் கஞ்சி போன்ற திரவங்களை அதிக அளவில் அருந்தி ஓய்வெடுக்கவும்.';
    }
    if (simplified.includes('wash hands') || simplified.includes('Wash hands')) {
      return 'சோப்பு போட்டு அடிக்கடி கைகளை 20 விநாடிகள் கழுவவும், நோய் பரவாமல் தடுக்க மற்றவர்களுடன் நெருங்கிய தொடர்பைத் தவிர்க்கவும்.';
    }
    if (simplified.includes('consult a doctor') || simplified.includes('Consult a primary care')) {
      return 'அறிகுறிகள் 3-5 நாட்களுக்கு மேல் நீடித்தாலோ அல்லது தீவிரமடைந்தாலோ தகுதிவாய்ந்த மருத்துவரை அணுகவும்.';
    }
    if (simplified.includes('Non-diagnostic') || simplified.includes('educational purposes')) {
      return 'இந்த முடிவு கல்வி நோக்கங்களுக்கான AI சுகாதார வழிகாட்டல் மட்டுமே. இது மருத்துவ நோயறிதல் அல்ல.';
    }
    return simplified;
  }

  // Handle common repetitive academic phrases first for English
  simplified = simplified
    .replace(
      /Your reported combination of .*? strongly correlates with common acute upper respiratory tract symptom patterns\..*?viral exposure\./gis,
      'You reported symptoms that can happen together when a person has a common cold, flu-like illness, or another viral infection. However, these symptoms can have different causes, so this result cannot confirm a specific illness.'
    )
    .replace(
      /Upper respiratory symptom pattern detected/gi,
      'Your symptoms look similar to a common cold or other viral illness.'
    )
    .replace(
      /Flu-like symptom pattern detected/gi,
      'Your symptoms may be linked to a common viral illness.'
    );

  // Apply replacement rules
  for (const { regex, replacement } of MEDICAL_REPLACEMENTS) {
    simplified = simplified.replace(regex, match => {
      if (match.charAt(0) === match.charAt(0).toUpperCase() && match.charAt(0) !== match.charAt(0).toLowerCase()) {
        return replacement.charAt(0).toUpperCase() + replacement.slice(1);
      }
      return replacement;
    });
  }

  // Ensure "safe" statements are never falsely reassuring
  simplified = simplified.replace(/\byou are safe\b/gi, 'you do not have immediate emergency warning signs right now');

  return simplified;
}

/**
 * Simplify a single symptom name for display, with full language support.
 */
export function simplifySymptomName(symptom: string, language: SupportedLanguage = 'en'): string {
  const s = symptom.trim();
  const lower = s.toLowerCase();

  // Check matching in the translation map
  for (const key of Object.keys(SYMPTOM_TRANSLATIONS)) {
    if (lower === key || lower.includes(key)) {
      const match = SYMPTOM_TRANSLATIONS[key];
      return match[language] || match['en'] || s;
    }
  }

  if (language === 'ta') {
    if (lower.includes('fever') || lower.includes('febrile') || lower.includes('pyrexia')) return 'காய்ச்சல்';
    if (lower.includes('cough')) return 'இருமல்';
    if (lower.includes('headache') || lower.includes('cephalgia')) return 'தலைவலி';
    if (lower.includes('fatigue') || lower.includes('tiredness')) return 'சோர்வு';
    if (lower.includes('throat') || lower.includes('pharyngitis')) return 'தொண்டை வலி';
    if (lower.includes('nausea')) return 'குமட்டல்';
    if (lower.includes('vomit') || lower.includes('emesis')) return 'வாந்தி';
    if (lower.includes('stomach') || lower.includes('abdominal')) return 'வயிற்று வலி';
    if (lower.includes('chest')) return 'மார்பு அசௌகரியம்';
    if (lower.includes('breath') || lower.includes('dyspnea')) return 'மூச்சுத்திணறல்';
    if (lower.includes('dizz')) return 'தலைச்சுற்றல்';
    if (lower.includes('body pain') || lower.includes('myalgia') || lower.includes('ache')) return 'உடல் வலி';
    if (lower.includes('joint') || lower.includes('arthralgia')) return 'மூட்டு வலி';
    if (lower.includes('rash')) return 'தோல் தடிப்பு';
    if (lower.includes('diarrhea')) return 'வயிற்றுப்போக்கு';
  }

  if (lower === 'fatigue') return 'Tiredness';
  if (lower === 'febrile' || lower === 'pyrexia') return 'Fever';
  if (lower === 'myalgia') return 'Muscle or body pain';
  if (lower === 'arthralgia') return 'Joint pain';
  if (lower === 'cephalgia') return 'Headache';
  if (lower === 'dyspnea' || lower === 'shortness of breath') return 'Difficulty breathing';
  if (lower === 'nausea') return 'Feeling sick to your stomach';
  if (lower === 'emesis') return 'Vomiting';
  if (lower === 'diarrhea') return 'Loose stools';
  if (lower === 'pharyngitis') return 'Sore throat';

  return s;
}

export const CONDITION_TRANSLATIONS: Record<string, Record<SupportedLanguage, string>> = {
  influenza: {
    en: 'Influenza (Flu)',
    ta: 'இன்ஃப்ளூயன்ஸா (காய்ச்சல்)',
    hi: 'इन्फ्लुएंजा (फ्लू)',
    te: 'ఇన్‌ఫ్లుయెంజా (ఫ్లూ)',
    ml: 'ഇൻഫ്ലുവൻസ (ഫ്ലൂ)',
    kn: 'ಇನ್ಫ್ಲುಯೆಂಜಾ (ಫ್ಲೂ)',
  },
  covid: {
    en: 'COVID-19 Respiratory Syndrome',
    ta: 'கோவிட்-19 சுவாச நோய்க்குறி',
    hi: 'कोविड-19 श्वसन सिंड्रोम',
    te: 'కోవిడ్-19 శ్వాసకోశ సిండ్రోమ్',
    ml: 'കോവിഡ്-19 ശ്വാസകോശ സിൻഡ്രോം',
    kn: 'ಕೋವಿಡ್-19 ಉಸಿರಾಟದ ಸಿಂಡ್ರೋಮ್',
  },
  cold: {
    en: 'Common Cold',
    ta: 'சாதாரண சளி',
    hi: 'सामान्य सर्दी-जुकाम',
    te: 'సాధారణ జలుబు',
    ml: 'സാധാരണ ജലദോഷം',
    kn: 'ಸಾಮಾನ್ಯ ಶೀತ',
  },
  migraine: {
    en: 'Migraine / Tension Headache',
    ta: 'ஒற்றைத் தலைவலி (மைக்ரேன்)',
    hi: 'माइग्रेन / सिरदर्द',
    te: 'మైగ్రేన్ / తీవ్ర తలనొప్పి',
    ml: 'മൈഗ്രെയ്ൻ / തലവേദന',
    kn: 'ಮೈಗ್ರೇನ್ / ತಲೆನೋವು',
  },
  gastroenteritis: {
    en: 'Acute Gastroenteritis',
    ta: 'இரைப்பை குடல் அழற்சி (வயிற்று உபாதை)',
    hi: 'गैस्ट्रोएंटेराइटिस (पेट का संक्रमण)',
    te: 'గ్యాస్ట్రోఎంటరైటిస్ (కడుపు ఇన్ఫెక్షన్)',
    ml: 'ഗ്യാസ്ട്രോഎന്ററൈറ്റിസ് (വയറ്റിലെ അണുബാധ)',
    kn: 'ಗ್ಯಾಸ್ಟ್ರೋಎಂಟರೈಟಿಸ್ (ಹೊಟ್ಟೆಯ ಸೋಂಕು)',
  },
  no_pattern: {
    en: 'No Conclusive 5-Disease Pattern',
    ta: '5-நோய் வடிவம் எதுவும் முடிவாகக் கண்டறியப்படவில்லை',
    hi: 'कोई निर्णायक 5-रोग पैटर्न नहीं मिला',
    te: 'నిర్ణయాత్మక 5-వ్యాధుల నమూనా కనుగొనబడలేదు',
    ml: 'തീരുമാനപരമായ 5-രോഗ പാറ്റേൺ കണ്ടെത്തിയില്ല',
    kn: 'ಯಾವುದೇ ನಿರ್ಣಾಯಕ 5-ರೋಗಗಳ ಮಾದರಿ ಕಂಡುಬಂದಿಲ್ಲ',
  },
};

/**
 * Simplify pattern titles into patient-friendly titles in the chosen language.
 */
export function simplifyPatternTitle(title?: string | null, language: SupportedLanguage = 'en'): string {
  if (!title) {
    const defaultTitles: Record<SupportedLanguage, string> = {
      en: 'Your symptoms may be linked to a common health pattern.',
      ta: 'உங்கள் அறிகுறிகள் ஒரு பொதுவான சுகாதார முறையைக் காட்டுகின்றன.',
      hi: 'आपके लक्षण एक सामान्य स्वास्थ्य पैटर्न से जुड़े हो सकते हैं।',
      te: 'మీ లక్షణాలు సాధారణ ఆరోగ్య నమూనాతో సంబంధం కలిగి ఉండవచ్చు.',
      ml: 'നിങ്ങളുടെ ലക്ഷണങ്ങൾ ഒരു സാധാരണ ആരോഗ്യ പാറ്റേണുമായി ബന്ധപ്പെട്ടിരിക്കാം.',
      kn: 'ನಿಮ್ಮ ಲಕ್ಷಣಗಳು ಸಾಮಾನ್ಯ ಆರೋಗ್ಯ ಮಾದರಿಗೆ ಸಂಬಂಧಿಸಿರಬಹುದು.',
    };
    return defaultTitles[language] || defaultTitles.en;
  }

  const lower = title.toLowerCase();

  // 1. Direct ML Disease matching
  if (lower.includes('influenza') || lower.includes('flu')) {
    return CONDITION_TRANSLATIONS.influenza[language] || CONDITION_TRANSLATIONS.influenza.en;
  }
  if (lower.includes('covid') || lower.includes('sars')) {
    return CONDITION_TRANSLATIONS.covid[language] || CONDITION_TRANSLATIONS.covid.en;
  }
  if (lower.includes('common cold') || (lower.includes('cold') && !lower.includes('sore'))) {
    return CONDITION_TRANSLATIONS.cold[language] || CONDITION_TRANSLATIONS.cold.en;
  }
  if (lower.includes('migraine') || (lower.includes('headache') && lower.includes('tension'))) {
    return CONDITION_TRANSLATIONS.migraine[language] || CONDITION_TRANSLATIONS.migraine.en;
  }
  if (lower.includes('gastro') || lower.includes('enteric') || (lower.includes('stomach') && lower.includes('pain'))) {
    return CONDITION_TRANSLATIONS.gastroenteritis[language] || CONDITION_TRANSLATIONS.gastroenteritis.en;
  }
  if (lower.includes('no conclusive') || lower.includes('no active symptom')) {
    return CONDITION_TRANSLATIONS.no_pattern[language] || CONDITION_TRANSLATIONS.no_pattern.en;
  }

  // 2. Urgent / emergency patterns
  if (lower.includes('coronary') || lower.includes('cardio') || lower.includes('respiratory distress') || lower.includes('emergency') || lower.includes('urgent')) {
    const urgentMap: Record<SupportedLanguage, string> = {
      en: 'Urgent symptoms that need immediate medical evaluation.',
      ta: 'உடனடி மருத்துவ மதிப்பீடு தேவைப்படும் அவசர அறிகுறிகள்.',
      hi: 'तत्काल चिकित्सा मूल्यांकन की आवश्यकता वाले गंभीर लक्षण।',
      te: 'తక్షణ వైద్య మూల్యాంకనం అవసరమైన అత్యవసర లక్షణాలు.',
      ml: 'ഉടൻ തന്നെ വൈദ്യപരിശോധന ആവശ്യമുള്ള അടിയന്തിര ലക്ഷണങ്ങൾ.',
      kn: 'ತಕ್ಷಣದ ವೈದ್ಯಕೀಯ ಮೌಲ್ಯಮಾಪನ ಅಗತ್ಯವಿರುವ ತುರ್ತು ಲಕ್ಷಣಗಳು.',
    };
    return urgentMap[language] || urgentMap.en;
  }

  // 3. Respiratory / Viral Patterns
  if (lower.includes('upper respiratory') || lower.includes('airway') || lower.includes('viral')) {
    const viralMap: Record<SupportedLanguage, string> = {
      en: 'Your symptoms look similar to a common cold or other viral illness.',
      ta: 'உங்கள் அறிகுறிகள் பொதுவான சளி அல்லது வைரஸ் தொற்று போன்ற ஒரு வடிவத்தைக் காட்டுகின்றன.',
      hi: 'आपके लक्षण सामान्य सर्दी या अन्य वायरल बीमारी जैसे दिखते हैं।',
      te: 'మీ లక్షణాలు సాధారణ జలుబు లేదా ఇతర వైరల్ అనారోగ్యాన్ని పోలి ఉన్నాయి.',
      ml: 'നിങ്ങളുടെ ലക്ഷണങ്ങൾ സാധാരണ ജലദോഷം അല്ലെങ്കിൽ മറ്റ് വൈറൽ അസുഖം പോലെ കാണപ്പെടുന്നു.',
      kn: 'ನಿಮ್ಮ ಲಕ್ಷಣಗಳು ಸಾಮಾನ್ಯ ಶೀತ ಅಥವಾ ಇತರ ವೈರಲ್ ಕಾಯಿಲೆಯಂತೆ ಕಾಣುತ್ತವೆ.',
    };
    return viralMap[language] || viralMap.en;
  }

  if (language === 'ta') {
    return 'உங்கள் அறிகுறிகள் பொதுவான சுகாதார முறையைக் காட்டுகின்றன.';
  }
  if (language === 'hi') {
    return 'आपके लक्षण सामान्य स्वास्थ्य पैटर्न से संबंधित हैं।';
  }
  if (language === 'te') {
    return 'మీ లక్షణాలు సాధారణ ఆరోగ్య నమూనాను సూచిస్తున్నాయి.';
  }
  if (language === 'ml') {
    return 'നിങ്ങളുടെ ലക്ഷണങ്ങൾ ഒരു സാധാരണ ആരോഗ്യ പാറ്റേൺ കാണിക്കുന്നു.';
  }
  if (language === 'kn') {
    return 'ನಿಮ್ಮ ಲಕ್ಷಣಗಳು ಸಾಮಾನ್ಯ ಆರೋಗ್ಯ ಮಾದರಿಯನ್ನು ತೋರಿಸುತ್ತವೆ.';
  }

  let clean = title
    .replace(/\bpattern detected\b/gi, '')
    .replace(/\bclinical pattern\b/gi, 'health pattern')
    .trim();

  if (!clean.toLowerCase().startsWith('your symptoms') && !clean.toLowerCase().startsWith('urgent')) {
    return `Your symptoms show a pattern that can happen with ${clean.toLowerCase()}.`;
  }
  return clean;
}

/**
 * Formats the primary health insight into 4 user-friendly sections in the target language.
 */
export function formatHealthInsightSections(
  symptoms: string[],
  patternTitle?: string,
  _duration?: string,
  rawSummary?: string,
  language: SupportedLanguage = 'en',
  predictedCondition?: string
) {
  // 1. Main message. When the trained model produced a prediction, the model's
  // top condition is the main message, so the headline cannot describe a
  // different condition than the machine learning block.
  const mainMessage = predictedCondition
    ? simplifyPatternTitle(predictedCondition, language)
    : simplifyPatternTitle(patternTitle, language);

  // 2. What you reported
  const reportedSymptoms = (symptoms && symptoms.length > 0 ? symptoms : ['Reported symptoms']).map(
    s => simplifySymptomName(s, language)
  );

  const listStr = reportedSymptoms.slice(0, 3).join(', ');

  // 3. What this may mean. The explanation is tied to the condition the model
  // actually predicted. When there is no model prediction, a neutral wording is
  // used instead of a common-cold specific description.
  const conditionName = predictedCondition
    ? simplifyPatternTitle(predictedCondition, language)
    : '';

  let whatThisMayMean = '';
  if (language === 'ta') {
    whatThisMayMean = conditionName
      ? `நீங்கள் உள்ளிட்ட அறிகுறிகள் (${listStr || 'அசௌகரியம்'}) "${conditionName}" எனும் வடிவத்துடன் ஒத்துப்போகின்றன. இது பயிற்சி பெற்ற மாதிரியின் மதிப்பெண் மட்டுமே; இதே போன்ற அறிகுறிகள் வெவ்வேறு காரணங்களாலும் ஏற்படலாம் என்பதால், இது ஒரு குறிப்பிட்ட நோயை உறுதிப்படுத்தாது.`
      : `நீங்கள் உள்ளிட்ட அறிகுறிகள் (${listStr || 'அசௌகரியம்'}) ஒரு பொதுவான சுகாதார வடிவத்துடன் ஒத்துப்போகின்றன. பயிற்சி பெற்ற மாதிரி இந்த உள்ளீட்டிற்கு கணிப்பை வழங்கவில்லை. இது ஒரு குறிப்பிட்ட நோயை உறுதிப்படுத்தாது.`;
  } else if (language === 'hi') {
    whatThisMayMean = conditionName
      ? `आपके द्वारा बताए गए लक्षण (${listStr || 'अस्वस्थता'}) "${conditionName}" पैटर्न से मेल खाते हैं। यह केवल प्रशिक्षित मॉडल का स्कोर है; समान लक्षण अन्य कारणों से भी हो सकते हैं, इसलिए यह किसी विशिष्ट बीमारी की पुष्टि नहीं करता।`
      : `आपके द्वारा बताए गए लक्षण (${listStr || 'अस्वस्थता'}) एक सामान्य स्वास्थ्य पैटर्न से मेल खाते हैं। प्रशिक्षित मॉडल इस इनपुट के लिए कोई अनुमान नहीं दे सका। यह किसी विशिष्ट बीमारी की पुष्टि नहीं करता।`;
  } else if (language === 'te') {
    whatThisMayMean = conditionName
      ? `మీరు నమోదు చేసిన లక్షణాలు (${listStr || 'అసౌకర్యం'}) "${conditionName}" నమూనాతో సరిపోతాయి. ఇది శిక్షణ పొందిన నమూనా స్కోరు మాత్రమే; ఇలాంటి లక్షణాలు వేరే కారణాల వల్ల కూడా రావచ్చు, కాబట్టి ఇది నిర్దిష్ట వ్యాధిని నిర్ధారించదు.`
      : `మీరు నమోదు చేసిన లక్షణాలు (${listStr || 'అసౌకర్యం'}) సాధారణ ఆరోగ్య నమూనాతో సరిపోతాయి. శిక్షణ పొందిన నమూనా ఈ ఇన్‌పుట్‌కు అంచనా ఇవ్వలేకపోయింది. ఇది నిర్దిష్ట వ్యాధిని నిర్ధారించదు.`;
  } else if (language === 'ml') {
    whatThisMayMean = conditionName
      ? `നിങ്ങൾ രേഖപ്പെടുത്തിയ ലക്ഷണങ്ങൾ (${listStr || 'അസ്വസ്ഥത'}) "${conditionName}" എന്ന പാറ്റേണുമായി പൊരുത്തപ്പെടുന്നു. ഇത് പരിശീലിപ്പിച്ച മോഡലിന്റെ സ്കോർ മാത്രമാണ്; സമാനമായ ലക്ഷണങ്ങൾ മറ്റ് കാരണങ്ങളാലും ഉണ്ടാകാം, അതിനാൽ ഇത് ഒരു നിർദ്ദിഷ്ട രോഗനിർണ്ണയമല്ല.`
      : `നിങ്ങൾ രേഖപ്പെടുത്തിയ ലക്ഷണങ്ങൾ (${listStr || 'അസ്വസ്ഥത'}) ഒരു സാധാരണ ആരോഗ്യ പാറ്റേണുമായി പൊരുത്തപ്പെടുന്നു. പരിശീലിപ്പിച്ച മോഡലിന് ഈ ഇൻപുട്ടിന് പ്രവചനം നൽകാനായില്ല. ഇതൊരു നിർദ്ദിഷ്ട രോഗനിർണ്ണയമല്ല.`;
  } else if (language === 'kn') {
    whatThisMayMean = conditionName
      ? `ನೀವು ನಮೂದಿಸಿದ ಲಕ್ಷಣಗಳು (${listStr || 'ಅಸ್ವಸ್ಥತೆ'}) "${conditionName}" ಮಾದರಿಗೆ ಹೊಂದಿಕೆಯಾಗುತ್ತವೆ. ಇದು ತರಬೇತಿ ಪಡೆದ ಮಾದರಿಯ ಸ್ಕೋರ್ ಮಾತ್ರ; ಇಂತಹ ಲಕ್ಷಣಗಳು ಬೇರೆ ಕಾರಣಗಳಿಂದಲೂ ಉಂಟಾಗಬಹುದು, ಆದ್ದರಿಂದ ಇದು ನಿರ್ದಿಷ್ಟ ಕಾಯಿಲೆಯನ್ನು ದೃಢೀಕರಿಸುವುದಿಲ್ಲ.`
      : `ನೀವು ನಮೂದಿಸಿದ ಲಕ್ಷಣಗಳು (${listStr || 'ಅಸ್ವಸ್ಥತೆ'}) ಸಾಮಾನ್ಯ ಆರೋಗ್ಯ ಮಾದರಿಗೆ ಹೊಂದಿಕೆಯಾಗುತ್ತವೆ. ತರಬೇತಿ ಪಡೆದ ಮಾದರಿಗೆ ಈ ಇನ್‌ಪುಟ್‌ಗೆ ಮುನ್ಸೂಚನೆ ನೀಡಲಾಗಲಿಲ್ಲ. ಇದು ನಿರ್ದಿಷ್ಟ ಕಾಯಿಲೆಯನ್ನು ದೃಢೀಕರಿಸುವುದಿಲ್ಲ.`;
  } else {
    whatThisMayMean = conditionName
      ? `You reported symptoms including ${listStr.toLowerCase() || 'discomfort'}. These symptoms are consistent with the "${conditionName}" pattern that the trained model scored highest. This is a model score, not a clinical probability, and similar symptoms can have different causes, so this result cannot confirm a specific illness.`
      : `You reported symptoms including ${listStr.toLowerCase() || 'discomfort'}. These symptoms match a general health pattern. The trained model could not produce a prediction for this input. This result cannot confirm a specific illness.`;
  }

  // 4. Important Notice
  const importantNoticeMap: Record<SupportedLanguage, string> = {
    en: 'This is an AI-generated health assessment for information only. It is not a medical diagnosis.',
    ta: 'இது தகவல் நோக்கங்களுக்கான AI சுகாதார மதிப்பீடு மட்டுமே. இது ஒரு மருத்துவ நோயறிதல் அல்ல.',
    hi: 'यह केवल सूचनात्मक उद्देश्यों के लिए एआई स्वास्थ्य मूल्यांकन है। यह कोई चिकित्सा निदान नहीं है।',
    te: 'ఇది సమాచార ప్రయోజనాల కోసం మాత్రమే AI ఆరోగ్య అంచనా. ఇది వైద్య నిర్ధారణ కాదు.',
    ml: 'ഇത് വിവരപരമായ ആവശ്യങ്ങൾക്ക് മാത്രമുള്ള എഐ ആരോഗ്യ വിലയിരുത്തലാണ്. ഇതൊരു മെഡിക്കൽ രോഗനിർണയമല്ല.',
    kn: 'ಇದು ಕೇವಲ ಮಾಹಿತಿ ಉದ್ದೇಶಗಳಿಗಾಗಿ ಎಐ ಆರೋಗ್ಯ ಮೌಲ್ಯಮಾಪನವಾಗಿದೆ. ಇದು ವೈದ್ಯಕೀಯ ರೋಗನಿರ್ಣಯವಲ್ಲ.',
  };

  const importantNotice = importantNoticeMap[language] || importantNoticeMap.en;

  return {
    mainMessage,
    reportedSymptoms,
    whatThisMayMean,
    importantNotice,
  };
}

/**
 * Returns simple, friendly explanations for each symptom's relationship to the pattern.
 */
export function getSymptomConnectionExplanation(symptom: string, language: SupportedLanguage = 'en'): string {
  const s = symptom.toLowerCase();

  if (language === 'ta') {
    if (s.includes('fever') || s.includes('காய்ச்சல்')) {
      return 'காய்ச்சல்: உங்கள் உடல் ஒரு தொற்றுநோயை எதிர்த்து தீவிரமாக செயல்படுகிறது என்பதற்கான பொதுவான அறிகுறி.';
    }
    if (s.includes('headache') || s.includes('தலைவலி')) {
      return 'தலைவலி: தொற்று அல்லது சோர்வின் போது பொதுவாக ஏற்படும் தலை வலி அல்லது அழுத்தம்.';
    }
    if (s.includes('body pain') || s.includes('உடல் வலி')) {
      return 'உடல் வலி: வைரஸ் தொற்றுகளின் போது தசைகள் அல்லது மூட்டுகளில் ஏற்படும் பொதுவான வலி.';
    }
    if (s.includes('fatigue') || s.includes('சோர்வு')) {
      return 'சோர்வு: உடல் குணமடைய தனது ஆற்றலை ஒருமுகப்படுத்தும் போது ஏற்படும் தற்காலிக ஆற்றல் குறைவு.';
    }
    if (s.includes('cough') || s.includes('இருமல்')) {
      return 'இருமல்: சுவாசப்பாதை மற்றும் தொண்டையில் உள்ள எரிச்சலை நீக்குவதற்கான இயற்கையான அனிச்சை செயல்.';
    }
    if (s.includes('throat') || s.includes('தொண்டை')) {
      return 'தொண்டை வலி: சளி அல்லது வைரஸ்களால் தொண்டையில் ஏற்படும் உறுத்தல் அல்லது கரகரப்பு.';
    }
    return `${simplifySymptomName(symptom, 'ta')}: இந்த பொதுவான சுகாதார முறைக்கு பொருந்தும் நீங்கள் உள்ளிட்ட ஒரு அறிகுறி.`;
  }

  if (s.includes('fever')) {
    return 'Fever: A common sign that your body is actively working to fight an infection.';
  }
  if (s.includes('headache')) {
    return 'Headache: Head pain or pressure that frequently occurs when fighting an infection or needing rest.';
  }
  if (s.includes('body pain') || s.includes('ache') || s.includes('myalgia')) {
    return 'Body pain: Muscle or joint soreness that often happens during viral illnesses.';
  }
  if (s.includes('fatigue') || s.includes('tiredness')) {
    return 'Tiredness: Feeling low on energy while your body redirects its strength to recover.';
  }
  if (s.includes('cough')) {
    return 'Cough: A natural reflex to clear irritation from your airways and throat.';
  }
  if (s.includes('throat')) {
    return 'Sore throat: Irritation or scratchiness in the throat commonly seen with colds or viruses.';
  }
  if (s.includes('nausea') || s.includes('sick')) {
    return 'Feeling sick: Stomach discomfort that can occur with viral infections or dehydration.';
  }
  if (s.includes('chest')) {
    return 'Chest discomfort: An important symptom that requires careful observation and prompt doctor advice.';
  }
  if (s.includes('breath')) {
    return 'Breathing trouble: A key symptom that requires immediate medical attention if severe.';
  }
  return `${simplifySymptomName(symptom, 'en')}: A symptom you entered that fits this general health pattern.`;
}

/**
 * Simplify follow-up questions to everyday language.
 */
export function simplifyQuestionText(question: string, language: SupportedLanguage = 'en'): string {
  const q = question.trim();
  const lower = q.toLowerCase();

  if (language === 'ta') {
    if (lower.includes('progression of symptom severity') || lower.includes('better, worse, or stayed') || lower.includes('better')) {
      return 'உங்கள் அறிகுறிகள் குணமாகிறதா, மோசமாகிறதா அல்லது அப்படியே உள்ளதா?';
    }
    if (lower.includes('additional constitutional symptoms') || lower.includes('additional symptoms') || lower.includes('new symptoms')) {
      return 'ஏதேனும் புதிய அறிகுறிகளைக் கவனித்தீர்களா?';
    }
    if (lower.includes('characterize the duration') || lower.includes('duration of your symptomatology') || lower.includes('how long')) {
      return 'இந்த அறிகுறிகள் எவ்வளவு காலமாக உள்ளன?';
    }
    if (lower.includes('rate the severity') || lower.includes('severity of your presenting') || lower.includes('how severe')) {
      return 'உங்கள் அறிகுறிகள் எவ்வளவு கடுமையானவை?';
    }
    if (lower.includes('thermometer') || lower.includes('body temperature') || lower.includes('temperature')) {
      return 'தெர்மாமீட்டர் மூலம் உடல் வெப்பநிலையை பரிசோதித்தீர்களா?';
    }
    return simplifyMedicalText(q, 'ta');
  }

  if (lower.includes('progression of symptom severity') || lower.includes('better, worse, or stayed')) {
    return 'Are your symptoms getting better, worse, or staying the same?';
  }
  if (lower.includes('additional constitutional symptoms') || lower.includes('additional symptoms')) {
    return 'Have you noticed any new symptoms?';
  }
  if (lower.includes('characterize the duration') || lower.includes('duration of your symptomatology')) {
    return 'How long have you had these symptoms?';
  }
  if (lower.includes('rate the severity') || lower.includes('severity of your presenting')) {
    return 'How severe are your symptoms?';
  }
  if (lower.includes('thermometer') || lower.includes('body temperature')) {
    return 'Have you checked your temperature with a thermometer?';
  }

  return simplifyMedicalText(q, 'en');
}

/**
 * Standard patient-friendly Next Steps with multilingual support.
 */
export function getPatientFriendlyNextSteps(
  customSteps?: {
    now?: string[];
    next?: string[];
    urgent?: string[];
  },
  language: SupportedLanguage = 'en'
) {
  if (language === 'ta') {
    return {
      now: {
        title: 'உங்கள் சுய பாதுகாப்பு',
        summary: customSteps?.now?.[0]
          ? simplifyMedicalText(customSteps.now[0], 'ta')
          : 'நன்றாக ஓய்வெடுக்கவும், போதுமான அளவு திரவங்களை அருந்தவும், உங்கள் அறிகுறிகளில் ஏற்படும் மாற்றங்களைக் கண்காணிக்கவும்.',
      },
      next: {
        title: 'மருத்துவரிடம் ஆலோசனை பெறுங்கள்',
        summary: customSteps?.next?.[0]
          ? simplifyMedicalText(customSteps.next[0], 'ta')
          : 'உங்கள் அறிகுறிகள் தொடர்ந்தால், தீவிரமடைந்தால் அல்லது கவலையளித்தால், தகுதிவாய்ந்த மருத்துவ நிபுணரை அணுகவும்.',
      },
      urgent: {
        title: 'அவசர மருத்துவ உதவி பெறவும்',
        summary: customSteps?.urgent?.[0]
          ? simplifyMedicalText(customSteps.urgent[0], 'ta')
          : 'கடுமையான மூச்சுத்திணறல், தீவிர நெஞ்சு வலி, மயக்கம் அல்லது பிற ஆபத்தான அறிகுறிகள் ஏற்பட்டால் உடனடியாக அவசர மருத்துவ உதவியை நாடவும்.',
      },
    };
  }

  if (language === 'hi') {
    return {
      now: {
        title: 'अपनी देखभाल करें',
        summary: customSteps?.now?.[0]
          ? customSteps.now[0]
          : 'पर्याप्त आराम करें, खूब तरल पदार्थ पिएं और अपने लक्षणों पर लगातार नज़र रखें।',
      },
      next: {
        title: 'डॉक्टर से परामर्श करें',
        summary: customSteps?.next?.[0]
          ? customSteps.next[0]
          : 'यदि लक्षण बने रहते हैं या बिगड़ते हैं, तो किसी योग्य स्वास्थ्य पेशेवर से बात करें।',
      },
      urgent: {
        title: 'आपातकालीन सहायता लें',
        summary: customSteps?.urgent?.[0]
          ? customSteps.urgent[0]
          : 'गंभीर सांस लेने में कठिनाई या सीने में तेज दर्द होने पर तत्काल आपातकालीन चिकित्सा सहायता लें।',
      },
    };
  }

  if (language === 'te') {
    return {
      now: {
        title: 'మీ ఆరోగ్యాన్ని జాగ్రత్తగా చూసుకోండి',
        summary: customSteps?.now?.[0]
          ? customSteps.now[0]
          : 'తగినంత విశ్రాంతి తీసుకోండి, ద్రవాలు పుష్కలంగా తాగండి మరియు లక్షణాలను గమనించండి.',
      },
      next: {
        title: 'వైద్యుడిని సంప్రదించండి',
        summary: customSteps?.next?.[0]
          ? customSteps.next[0]
          : 'లక్షణాలు కొనసాగితే లేదా మరింత ఎక్కువైతే అర్హత కలిగిన వైద్యుడిని సంప్రదించండి.',
      },
      urgent: {
        title: 'అత్యవసర సహాయం పొందండి',
        summary: customSteps?.urgent?.[0]
          ? customSteps.urgent[0]
          : 'తీవ్రమైన శ్వాసకోశ సమస్యలు లేదా తీవ్రమైన ఛాతీ నొప్పి వంటి సమస్యలు ఉంటే వెంటనే అత్యవసర వైద్య సహాయం పొందండి.',
      },
    };
  }

  if (language === 'ml') {
    return {
      now: {
        title: 'സ്വയം പരിചരണം ഉറപ്പാക്കുക',
        summary: customSteps?.now?.[0]
          ? customSteps.now[0]
          : 'നന്നായി വിശ്രമിക്കുക, ധാരാളം വെള്ളം കുടിക്കുക, ലക്ഷണങ്ങൾ ശ്രദ്ധിക്കുക.',
      },
      next: {
        title: 'ഡോക്ടറെ സമീപിക്കുക',
        summary: customSteps?.next?.[0]
          ? customSteps.next[0]
          : 'ലക്ഷണങ്ങൾ തുടരുകയോ വഷളാകുകയോ ചെയ്താൽ ഡോക്ടറുടെ ഉപദേശം തേടുക.',
      },
      urgent: {
        title: 'അടിയന്തിര സഹായം തേടുക',
        summary: customSteps?.urgent?.[0]
          ? customSteps.urgent[0]
          : 'കഠിനമായ ശ്വാസതടസ്സമോ നെഞ്ചുവേദനയോ ഉണ്ടായാൽ ഉടൻ അടിയന്തിര വൈദ്യസഹായം തേടുക.',
      },
    };
  }

  if (language === 'kn') {
    return {
      now: {
        title: 'ಸ್ವಯಂ ಕಾಳಜಿ ವಹಿಸಿ',
        summary: customSteps?.now?.[0]
          ? customSteps.now[0]
          : 'ಚೆನ್ನಾಗಿ ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ, ಸಾಕಷ್ಟು ದ್ರವಾಹಾರ ಸೇವಿಸಿ ಮತ್ತು ಲಕ್ಷಣಗಳನ್ನು ಗಮನಿಸಿ.',
      },
      next: {
        title: 'ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ',
        summary: customSteps?.next?.[0]
          ? customSteps.next[0]
          : 'ಲಕ್ಷಣಗಳು ಮುಂದುವರಿದರೆ ಅಥವಾ ಉಲ್ಬಣಗೊಂಡರೆ ಅರ್ಹ ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ.',
      },
      urgent: {
        title: 'ತುರ್ತು ಸಹಾಯ ಪಡೆಯಿರಿ',
        summary: customSteps?.urgent?.[0]
          ? customSteps.urgent[0]
          : 'ತೀವ್ರ ಉಸಿರಾಟದ ತೊಂದರೆ ಅಥವಾ ಎದೆ ನೋವು ಉಂಟಾದರೆ ತಕ್ಷಣವೇ ತುರ್ತು ವೈದ್ಯಕೀಯ ಸಹಾಯ ಪಡೆಯಿರಿ.',
      },
    };
  }

  return {
    now: {
      title: 'Take care of yourself',
      summary:
        customSteps?.now?.[0]
          ? simplifyMedicalText(customSteps.now[0], 'en')
          : 'Rest, drink enough fluids, and keep track of how your symptoms change.',
    },
    next: {
      title: 'Consider talking to a doctor',
      summary:
        customSteps?.next?.[0]
          ? simplifyMedicalText(customSteps.next[0], 'en')
          : 'If your symptoms continue, get worse, or concern you, speak with a qualified healthcare professional.',
    },
    urgent: {
      title: 'Get emergency help',
      summary:
        customSteps?.urgent?.[0]
          ? simplifyMedicalText(customSteps.urgent[0], 'en')
          : 'Seek immediate emergency medical care if you develop serious symptoms such as severe difficulty breathing, severe chest pain, fainting, or other serious warning signs.',
    },
  };
}

/**
 * Standard patient-friendly Safety Check with multilingual support.
 */
export function getPatientFriendlySafetyCheck(
  hasEmergencySigns: boolean,
  flaggedItems: string[] = [],
  customStatusMessage?: string,
  customGuidance?: string,
  language: SupportedLanguage = 'en'
) {
  if (language === 'ta') {
    if (hasEmergencySigns) {
      return {
        statusMessage: 'நீங்கள் உள்ளிட்ட தகவல்களில் எச்சரிக்கை அறிகுறிகள் கண்டறியப்பட்டன.',
        guidance: customGuidance
          ? simplifyMedicalText(customGuidance, 'ta')
          : 'உடனடியாக அவசர மருத்துவ சிகிச்சையை நாடவும் அல்லது உங்கள் உள்ளூர் அவசர உதவி எண்ணை அழைக்கவும்.',
        isEmergency: true,
        flaggedItems: flaggedItems.map(item => simplifyMedicalText(item, 'ta')),
      };
    }
    return {
      statusMessage: 'நீங்கள் உள்ளிட்ட தகவல்களில் அவசர எச்சரிக்கை அறிகுறிகள் எதுவும் கண்டறியப்படவில்லை.',
      guidance: customGuidance && !customGuidance.toLowerCase().includes('you are safe')
        ? simplifyMedicalText(customGuidance, 'ta')
        : 'உங்கள் உடல்நிலையைத் தொடர்ந்து கவனியுங்கள். அறிகுறிகள் மிகவும் மோசமடைந்தால் அல்லது ஆபத்தான எச்சரிக்கை அறிகுறிகள் தோன்றினால் மருத்துவ உதவியை நாடுங்கள்.',
      isEmergency: false,
      flaggedItems: [],
    };
  }

  if (language === 'hi') {
    if (hasEmergencySigns) {
      return {
        statusMessage: 'आपके द्वारा दर्ज की गई जानकारी में चेतावनी के संकेत पाए गए।',
        guidance: customGuidance || 'तुरंत आपातकालीन चिकित्सा सहायता प्राप्त करें या अपने स्थानीय आपातकालीन नंबर पर कॉल करें।',
        isEmergency: true,
        flaggedItems: flaggedItems.map(item => simplifySymptomName(item, 'hi')),
      };
    }
    return {
      statusMessage: 'आपके द्वारा दर्ज जानकारी में कोई आपातकालीन चेतावनी संकेत नहीं मिला।',
      guidance: customGuidance || 'अपनी स्थिति पर नज़र रखें। यदि लक्षण बिगड़ते हैं या गंभीर संकेत दिखते हैं, तो डॉक्टर से सलाह लें।',
      isEmergency: false,
      flaggedItems: [],
    };
  }

  if (language === 'te') {
    if (hasEmergencySigns) {
      return {
        statusMessage: 'మీరు నమోదు చేసిన సమాచారంలో హెచ్చరిక సంకేతాలు కనుగొనబడ్డాయి.',
        guidance: customGuidance || 'వెంటనే అత్యవసర వైద్య సంరక్షణను పొందండి లేదా మీ స్థానిక అత్యవసర నంబర్‌కు కాల్ చేయండి.',
        isEmergency: true,
        flaggedItems: flaggedItems.map(item => simplifySymptomName(item, 'te')),
      };
    }
    return {
      statusMessage: 'మీరు నమోదు చేసిన సమాచారంలో ఎలాంటి అత్యవసర హెచ్చరిక సంకేతాలు కనుగొనబడలేదు.',
      guidance: customGuidance || 'మీ ఆరోగ్యాన్ని గమనిస్తూ ఉండండి. లక్షణాలు మరింత తీవ్రమైతే వైద్య సహాయం తీసుకోండి.',
      isEmergency: false,
      flaggedItems: [],
    };
  }

  if (language === 'ml') {
    if (hasEmergencySigns) {
      return {
        statusMessage: 'നിങ്ങൾ നൽകിയ വിവരങ്ങളിൽ അപായ സൂചനകൾ കണ്ടെത്തി.',
        guidance: customGuidance || 'ഉടൻ തന്നെ അടിയന്തിര വൈദ്യസഹായം തേടുകയോ ലോക്കൽ എമർജൻസി നമ്പറിൽ വിളിക്കുകയോ ചെയ്യുക.',
        isEmergency: true,
        flaggedItems: flaggedItems.map(item => simplifySymptomName(item, 'ml')),
      };
    }
    return {
      statusMessage: 'നിങ്ങൾ നൽകിയ വിവരങ്ങളിൽ അടിയന്തിര അപായ സൂചനകളൊന്നും കണ്ടെത്തിയില്ല.',
      guidance: customGuidance || 'നിങ്ങളുടെ ലക്ഷണങ്ങൾ നിരീക്ഷിക്കുക. ലക്ഷണങ്ങൾ വഷളാകുകയാണെങ്കിൽ ഡോക്ടറെ കാണുക.',
      isEmergency: false,
      flaggedItems: [],
    };
  }

  if (language === 'kn') {
    if (hasEmergencySigns) {
      return {
        statusMessage: 'ನೀವು ನಮೂದಿಸಿದ ಮಾಹಿತಿಯಲ್ಲಿ ಎಚ್ಚರಿಕೆ ಚಿಹ್ನೆಗಳು ಕಂಡುಬಂದಿವೆ.',
        guidance: customGuidance || 'ತಕ್ಷಣವೇ ತುರ್ತು ವೈದ್ಯಕೀಯ ಚಿಕಿತ್ಸೆಯನ್ನು ಪಡೆಯಿರಿ ಅಥವಾ ನಿಮ್ಮ ಸ್ಥಳೀಯ ತುರ್ತು ಸಂಖ್ಯೆಗೆ ಕರೆ ಮಾಡಿ.',
        isEmergency: true,
        flaggedItems: flaggedItems.map(item => simplifySymptomName(item, 'kn')),
      };
    }
    return {
      statusMessage: 'ನೀವು ನಮೂದಿಸಿದ ಮಾಹಿತಿಯಲ್ಲಿ ಯಾವುದೇ ತುರ್ತು ಎಚ್ಚರಿಕೆ ಚಿಹ್ನೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.',
      guidance: customGuidance || 'ನಿಮ್ಮ ಆರೋಗ್ಯವನ್ನು ಗಮನಿಸುತ್ತಿರಿ. ಲಕ್ಷಣಗಳು ಉಲ್ಬಣಗೊಂಡರೆ ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ.',
      isEmergency: false,
      flaggedItems: [],
    };
  }

  if (hasEmergencySigns) {
    return {
      statusMessage: 'Warning signs were found in the information you entered.',
      guidance:
        customGuidance
          ? simplifyMedicalText(customGuidance, 'en')
          : 'Seek immediate emergency medical care or call your local emergency number right away.',
      isEmergency: true,
      flaggedItems: flaggedItems.map(item => simplifyMedicalText(item, 'en')),
    };
  }

  return {
    statusMessage: 'We did not find any emergency warning signs in the information you entered.',
    guidance:
      customGuidance && !customGuidance.toLowerCase().includes('you are safe')
        ? simplifyMedicalText(customGuidance, 'en')
        : 'Keep monitoring how you feel. If your symptoms become much worse or you develop serious warning signs, seek medical help.',
    isEmergency: false,
    flaggedItems: [],
  };
}

/**
 * Builds the complete spoken text for Voice Read in the active selected language.
 * Covers heading, ML prediction, reported symptoms, duration, what this may mean,
 * safety check, and next steps in that language without mixing English.
 */
export function buildResultPageSpokenText(
  analysis: AnalysisRecord,
  language: SupportedLanguage,
  t: (key: string) => string
): string {
  const parts: string[] = [];

  // 1. Heading
  parts.push(`${t('explainableAiHealthInsight')}.`);

  // 2. Machine Learning Prediction Section
  parts.push(`${t('machineLearningPrediction')}.`);

  const isModelConnected =
    analysis.mlPredictionSystem?.status === 'connected' &&
    (analysis.mlPredictionSystem?.fiveDiseaseScores?.length ?? 0) > 0;

  if (isModelConnected) {
    const predictedCondition = simplifyPatternTitle(
      analysis.mlPredictionSystem?.predictedCondition || analysis.possible_conditions?.[0]?.name,
      language
    );
    parts.push(`${t('predictedCondition')}: ${predictedCondition}.`);

    const modelScore = analysis.mlPredictionSystem?.modelScore ?? 0;
    parts.push(`${t('actualModelScore')}: ${modelScore}%.`);

    if (analysis.mlPredictionSystem?.shortExplanation) {
      parts.push(`${simplifyMedicalText(analysis.mlPredictionSystem.shortExplanation, language)}.`);
    }
  } else {
    parts.push(`${t('modelNotConnected')}. ${t('modelNotConnectedDesc')}`);
  }

  parts.push(`${t('notConfirmedDiagnosisNotice')}`);

  // 3. What You Reported & Duration
  const localizedSymptoms = (analysis.symptoms || []).map(s => simplifySymptomName(s, language)).join(', ');
  if (localizedSymptoms) {
    parts.push(`${t('whatYouReported')}: ${localizedSymptoms}.`);
  }
  if (analysis.patientDetails?.duration) {
    parts.push(`${t('symptomPresenceNote')} ${analysis.patientDetails.duration}.`);
  }

  // 4. What This May Mean
  const sections = formatHealthInsightSections(
    analysis.symptoms,
    analysis.healthInsight?.title,
    analysis.patientDetails?.duration,
    analysis.healthInsight?.summary,
    language
  );
  parts.push(`${t('whatThisMayMean')}: ${sections.whatThisMayMean}`);

  // 5. Safety Check
  const safety = getPatientFriendlySafetyCheck(
    analysis.safetyCheck?.hasEmergencySigns || false,
    analysis.safetyCheck?.flaggedItems,
    analysis.safetyCheck?.statusMessage,
    analysis.safetyCheck?.guidance,
    language
  );
  parts.push(`${t('safetyCheck') || 'Safety Check'}: ${safety.statusMessage} ${safety.guidance}`);

  // 6. Next Steps
  const steps = getPatientFriendlyNextSteps(analysis.nextSteps, language);
  parts.push(
    `${t('nextStepNavigator') || 'Next Steps'}: ${steps.now.title}. ${steps.now.summary}. ${steps.next.title}. ${steps.next.summary}. ${steps.urgent.title}. ${steps.urgent.summary}.`
  );

  return parts.join(' ');
}
