import { jsPDF } from 'jspdf';
import { AnalysisRecord, User } from '../types';
import {
  simplifyPatternTitle,
  simplifySymptomName,
} from './patientLanguage';

export function downloadHealthReportPDF(analysis: AnalysisRecord, user?: User | null) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const bottomMargin = 16;
  let y = 0;

  const drawContinuationHeader = () => {
    doc.setFillColor(15, 23, 42); // Slate 900
    doc.rect(0, 0, pageWidth, 12, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('HealAI Pro - Personal Health Guidance Report', marginX, 7.5);
  };

  const addPage = () => {
    doc.addPage();
    drawContinuationHeader();
    y = 20;
  };

  const checkPageBreak = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - bottomMargin) {
      addPage();
    }
  };

  const writeSectionHeading = (title: string, warning = false) => {
    checkPageBreak(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);

    if (warning) {
      doc.setFillColor(254, 226, 226); // Red 100
      doc.roundedRect(marginX, y, contentWidth, 8, 1.5, 1.5, 'F');
      doc.setTextColor(153, 27, 27); // Red 800
      doc.text(title, marginX + 3, y + 5.2);
      y += 11;
      return;
    }

    doc.setTextColor(15, 23, 42);
    doc.text(title, marginX, y + 4);
    y += 7;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 4;
  };

  const writeParagraph = (
    text: string,
    options: {
      x?: number;
      size?: number;
      style?: 'normal' | 'bold' | 'italic';
      color?: [number, number, number];
      lineHeight?: number;
      gapAfter?: number;
      maxWidth?: number;
    } = {}
  ) => {
    const x = options.x ?? marginX;
    const size = options.size ?? 8.5;
    const lineHeight = options.lineHeight ?? 4.2;
    const maxWidth = options.maxWidth ?? pageWidth - x - marginX;

    doc.setFont('helvetica', options.style ?? 'normal');
    doc.setFontSize(size);
    if (options.color) {
      doc.setTextColor(options.color[0], options.color[1], options.color[2]);
    }

    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    lines.forEach(line => {
      checkPageBreak(lineHeight);
      doc.text(line, x, y);
      y += lineHeight;
    });

    if (options.gapAfter) {
      y += options.gapAfter;
    }
  };

  const writeBullet = (
    text: string,
    options: {
      size?: number;
      color?: [number, number, number];
      lineHeight?: number;
      gapAfter?: number;
    } = {}
  ) => {
    const size = options.size ?? 8.5;
    const lineHeight = options.lineHeight ?? 4.2;
    const textX = marginX + 4;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(size);
    if (options.color) {
      doc.setTextColor(options.color[0], options.color[1], options.color[2]);
    }

    const lines = doc.splitTextToSize(text, pageWidth - textX - marginX) as string[];
    lines.forEach((line, index) => {
      checkPageBreak(lineHeight);
      if (index === 0) {
        doc.text('•', marginX, y);
      }
      doc.text(line, textX, y);
      y += lineHeight;
    });

    if (options.gapAfter) {
      y += options.gapAfter;
    }
  };

  // 1. Header Banner
  doc.setFillColor(15, 23, 42); // Slate 900
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('HealAI Pro - Personal Health Guidance Report', 14, 13);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text('Personal Health Guidance Report', 14, 21);
  doc.text(
    `Assessment date and time: ${new Date(analysis.created_at).toLocaleDateString()} ${new Date(analysis.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
    pageWidth - marginX,
    21,
    { align: 'right' }
  );

  y = 34;

  // 2. Patient Info & Meta Box
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, pageWidth - 28, 20, 2, 2, 'FD');

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`User: ${user?.full_name || 'Registered User'}`, 18, y + 8);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Age: ${analysis.patientDetails?.age !== undefined && analysis.patientDetails?.age !== null ? analysis.patientDetails.age : 'Not provided'} | Gender: ${analysis.patientDetails?.gender || user?.gender || 'Not provided'}`,
    18,
    y + 14
  );

  doc.setFont('helvetica', 'bold');
  doc.text(`Assessment ID: ${analysis.id}`, pageWidth - marginX - 4, y + 8, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Symptom duration: ${analysis.patientDetails?.duration || 'Not provided'}`,
    pageWidth - marginX - 4,
    y + 14,
    { align: 'right' }
  );

  y += 26;

  // 3. AI-generated health summary and possible health pattern
  const mlSystem = analysis.mlPredictionSystem;
  const isModelConnected = mlSystem?.status === 'connected' && (mlSystem?.fiveDiseaseScores?.length ?? 0) > 0;
  const predictedCondition = isModelConnected
    ? (mlSystem?.predictedCondition || analysis.possible_conditions?.[0]?.name || undefined)
    : undefined;

  writeSectionHeading('1. AI-GENERATED HEALTH SUMMARY');

  const summaryText = analysis.healthInsight?.summary || analysis.ai_explanation || 'Summary not provided.';
  writeParagraph(summaryText, { color: [71, 85, 105], gapAfter: 4 });

  if (predictedCondition) {
    writeParagraph('Possible health pattern (if available):', {
      size: 9,
      style: 'bold',
      color: [30, 41, 59],
      gapAfter: 1,
    });
    writeParagraph(simplifyPatternTitle(predictedCondition), {
      color: [71, 85, 105],
      gapAfter: 4,
    });
  } else {
    writeParagraph('Possible health pattern: Not available for this assessment.', {
      size: 8,
      style: 'italic',
      color: [100, 116, 139],
      gapAfter: 6,
    });
  }

  // 4. Reported Symptoms Section
  writeSectionHeading('2. USER-REPORTED SYMPTOMS');

  const symptoms = analysis.symptoms || [];
  if (symptoms.length > 0) {
    const symList = symptoms.map(s => simplifySymptomName(s)).join(', ');
    writeParagraph(`User-reported symptoms: ${symList}`, {
      color: [71, 85, 105],
      gapAfter: 3,
    });
  } else {
    writeParagraph('User-reported symptoms: Not provided.', {
      color: [71, 85, 105],
      gapAfter: 3,
    });
  }

  if (analysis.patientDetails?.duration) {
    writeParagraph(`Symptom duration: ${analysis.patientDetails.duration}`, {
      color: [71, 85, 105],
      gapAfter: 6,
    });
  } else {
    writeParagraph('Symptom duration: Not provided.', {
      color: [71, 85, 105],
      gapAfter: 6,
    });
  }

  // 5. Home-care guidance
  writeSectionHeading('3. RELEVANT HOME-CARE GUIDANCE');

  const getHomeCareGuidancePdf = (condition?: string) => {
    if (!condition) return null;
    const lowerCondition = condition.toLowerCase();
    if (lowerCondition.includes('common cold')) {
      return [
        'Rest as much as possible to help your body recover.',
        'Drink enough fluids like water, herbal tea, or warm drinks.',
        'Use a saline nasal spray to relieve nasal congestion.',
        'Warm drinks like ginger tea or lemon water can be soothing.',
        'Age-appropriate honey may help soothe a cough for children over 1 year old.',
      ];
    } else if (lowerCondition.includes('migraine')) {
      return [
        'Rest in a quiet, dark room away from bright lights and loud noises.',
        'Drink plenty of fluids to stay hydrated.',
        'Apply a cold or warm compress to your head or neck.',
        'Track possible headache triggers like certain foods, stress, or sleep patterns.',
        'Try to relax and avoid overexertion during an attack.',
      ];
    } else if (lowerCondition.includes('gastroenteritis')) {
      return [
        'Take small, frequent sips of fluids to prevent dehydration.',
        'Oral rehydration solution (ORS) may be useful if you have vomiting or diarrhea - it helps replace lost salts and fluids.',
        'Start with bland, easy-to-digest foods once vomiting subsides.',
        'Avoid dairy, caffeine, alcohol, and fatty or spicy foods.',
        'Rest and avoid strenuous activity while recovering.',
      ];
    } else if (lowerCondition.includes('pneumonia')) {
      return [
        'Suspected pneumonia requires medical assessment - home remedies are not a substitute for treatment.',
        'Get plenty of rest and stay hydrated.',
        'Follow your healthcare provider\'s instructions if prescribed medication.',
        'Monitor your symptoms closely and avoid delaying medical care.',
        'Keep track of your temperature and breathing.',
      ];
    } else if (lowerCondition.includes('diabetes')) {
      return [
        'Symptoms alone cannot confirm diabetes - appropriate medical testing is needed.',
        'Stay hydrated and maintain a balanced diet as advised by your doctor.',
        'Monitor your symptoms and keep track of changes to discuss with a healthcare provider.',
        'Maintain regular physical activity as recommended by your doctor.',
        'Follow up with a qualified healthcare provider for proper testing and evaluation.',
      ];
    }
    return null;
  };

  const homeCare = getHomeCareGuidancePdf(predictedCondition);
  if (homeCare) {
    homeCare.forEach(item => {
      writeBullet(item, { color: [71, 85, 105], gapAfter: 1 });
    });
  } else {
    writeParagraph('No specific home-care guidance available for this result.', {
      size: 8,
      style: 'italic',
      color: [100, 116, 139],
      gapAfter: 4,
    });
  }
  y += 4;

  // Honest note about what the model score is actually based on.
  if (mlSystem?.evidenceNote) {
    writeParagraph(`Note: ${mlSystem.evidenceNote}`, {
      size: 8,
      style: 'italic',
      color: [146, 64, 14],
      gapAfter: 6,
    });
  }

  // 6. Simple explanation of why the result appeared
  writeSectionHeading('4. SIMPLE EXPLANATION OF WHY THIS RESULT APPEARED');

  if (predictedCondition) {
    writeParagraph(
      'The symptoms you selected were reviewed together to see which pattern they most commonly align with. This is based on general symptom patterns, not a direct one-to-one cause.',
      { color: [71, 85, 105], gapAfter: 3 }
    );
    if (symptoms.length > 0) {
      const symConsidered = symptoms.map(s => simplifySymptomName(s)).join(', ');
      writeParagraph(`Symptoms considered: ${symConsidered}`, {
        color: [71, 85, 105],
        gapAfter: 3,
      });
    }
  } else {
    writeParagraph(
      'A specific prediction was not available, so no detailed explanation could be generated from the model.',
      { color: [71, 85, 105], gapAfter: 4 }
    );
  }
  y += 2;

  // 7. Warning signs and when to seek medical help
  writeSectionHeading('5. WARNING SIGNS AND WHEN TO SEEK MEDICAL HELP', true);

  const getWarningSigns = (condition?: string) => {
    if (!condition) {
      return [
        'Symptoms worsen significantly or do not improve over time',
        'High fever or difficulty breathing',
        'Severe pain or other concerning new symptoms',
        'Any signs of emergency as advised by a healthcare provider',
      ];
    }
    const lowerCondition = condition.toLowerCase();
    if (lowerCondition.includes('common cold')) {
      return [
        'High fever lasting more than 3-4 days',
        'Difficulty breathing or chest pain',
        'Symptoms worsen after initial improvement',
        'Persistent severe sore throat or difficulty swallowing',
      ];
    } else if (lowerCondition.includes('migraine')) {
      return [
        'Sudden, severe "thunderclap" headache',
        'Headache with fever, stiff neck, confusion, or seizures',
        'Headache after a head injury',
        'Worsening headache with weakness, vision changes, or difficulty speaking',
      ];
    } else if (lowerCondition.includes('gastroenteritis')) {
      return [
        'Signs of dehydration (dizziness, dry mouth, little or no urination)',
        'Bloody stools or persistent high fever',
        'Frequent vomiting preventing fluid intake for 24 hours',
        'Symptoms lasting more than a few days or worsening',
      ];
    } else if (lowerCondition.includes('pneumonia')) {
      return [
        'Difficulty breathing or shortness of breath',
        'Chest pain, especially when breathing deeply',
        'High fever with chills and persistent cough',
        'Confusion, bluish lips or face, or rapid breathing (especially in older adults)',
      ];
    } else if (lowerCondition.includes('diabetes')) {
      return [
        'Excessive thirst, frequent urination, or unexplained weight loss',
        'Blurred vision, slow-healing wounds, or frequent infections',
        'Nausea, vomiting, or abdominal pain with confusion (seek emergency care)',
        'Signs of very high or low blood sugar as advised by your care team',
      ];
    }
    return [
      'Symptoms worsen significantly or do not improve over time',
      'High fever or difficulty breathing',
      'Severe pain or other concerning new symptoms',
    ];
  };

  const warnings = getWarningSigns(predictedCondition);
  const safetyCheck = analysis.safetyCheck;
  const flaggedSafetyItems =
    safetyCheck?.flaggedItems && safetyCheck.flaggedItems.length > 0
      ? safetyCheck.flaggedItems
      : analysis.red_flags || [];
  const hasEmergencySigns =
    Boolean(safetyCheck?.hasEmergencySigns) || flaggedSafetyItems.length > 0;

  if (hasEmergencySigns) {
    const safetyStatus = (safetyCheck?.statusMessage || '')
      .replace(/^[^A-Za-z0-9]+/, '')
      .trim();

    if (safetyStatus) {
      writeParagraph(safetyStatus, {
        size: 9.5,
        style: 'bold',
        color: [185, 28, 28],
        gapAfter: 1,
      });
    }

    if (safetyCheck?.guidance) {
      writeParagraph(safetyCheck.guidance, {
        size: 8.5,
        color: [153, 27, 27],
        gapAfter: 2,
      });
    }

    if (flaggedSafetyItems.length > 0) {
      flaggedSafetyItems.forEach(item => {
        writeBullet(item, { color: [153, 27, 27], gapAfter: 0.5 });
      });
    }

    y += 3;
  }

  warnings.forEach(item => {
    writeBullet(item, { color: [71, 85, 105], gapAfter: 1 });
  });
  y += 4;

  // Non-Diagnostic Disclaimer Footer (Requirement 8)
  checkPageBreak(20);
  y += 2;
  doc.setLineWidth(0.3);
  doc.setDrawColor(203, 213, 225);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 5;

  const disclaimer =
    'NON-DIAGNOSTIC DISCLAIMER: HealAI Pro provides machine learning classification and decision-support information for educational purposes only. It is NOT a substitute for professional clinical diagnosis or medical evaluation. Always consult a licensed healthcare practitioner.';
  writeParagraph(disclaimer, {
    size: 7.5,
    style: 'italic',
    color: [148, 163, 184],
    lineHeight: 3.8,
  });

  const pageCount = doc.getNumberOfPages();
  if (pageCount > 1) {
    for (let page = 1; page <= pageCount; page++) {
      doc.setPage(page);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text(`${page} / ${pageCount}`, pageWidth - marginX, pageHeight - 6, {
        align: 'right',
      });
    }
  }

  doc.save(`HealAI_Health_Insight_${analysis.id}.pdf`);
}
