import {
  AnalysisRecord,
  MedicalReportRecord,
  ChatMessage,
  HealthTrendComparison,
} from '../src/types';

// In-memory persistent store (pre-populated with realistic historical analyses to power the Health Trend Comparison)
const mockAnalyses: AnalysisRecord[] = [
  {
    id: 'an_init_prev',
    user_id: 'usr_demo',
    symptoms: ['Fever', 'Headache'],
    possible_conditions: [
      {
        name: 'Early Acute Viral Syndrome',
        probability: 70,
        matching_symptoms: ['Fever', 'Headache'],
        reason: 'Initial fever presentation with frontal headache.',
      },
    ],
    severity: 'Moderate',
    red_flags: [],
    recommendations: {
      general_guidance: ['Monitor body temperature', 'Adequate fluid intake'],
      prevention: ['Hand hygiene', 'Rest'],
      doctor_consultation: 'Seek evaluation if fever persists > 72 hours.',
    },
    ai_explanation: 'Early assessment documented mild febrile state with headache.',
    healthInsight: {
      title: 'Early viral symptom pattern detected',
      patternMatchLevel: 'Moderate',
      primaryPattern: 'Acute Viral Prodrome',
      summary: 'Initial analysis captured early fever and headache manifestations.',
      disclaimerText: 'Informational comparison record.',
    },
    timeline: [
      { timeframe: 'Day 1', symptoms: ['Fever', 'Headache'], notes: 'Initial onset', phase: 'Onset' },
      { timeframe: 'Today', symptoms: ['Fever', 'Headache'], notes: 'Active monitoring', phase: 'Current' },
    ],
    confidence: {
      level: 'Moderate',
      score: 68,
      explanation: 'Based on 2 primary symptoms.',
      disclaimer: 'AI confidence reflects how well available information supports the pattern.',
    },
    safetyCheck: {
      hasEmergencySigns: false,
      statusMessage: '✓ No emergency warning signs were identified from the information provided.',
      flaggedItems: [],
      guidance: 'Continue supportive care.',
    },
    nextSteps: {
      now: ['Rest and hydrate'],
      next: ['Consult doctor if not improving in 48-72 hours'],
      urgent: ['Immediate medical care if difficulty breathing develops'],
    },
    created_at: new Date(Date.now() - 3600000 * 48).toISOString(), // 2 days ago
  },
];

const mockChatMessages: ChatMessage[] = [
  {
    id: 'msg_001',
    user_id: 'usr_demo',
    message: 'What should I do if I have a mild fever of 100°F?',
    response:
      'A mild fever of 100°F is usually the body’s natural immune response. Stay well hydrated, rest, and monitor your temperature twice daily. If it exceeds 102°F or lasts more than 3 days, consult a physician.',
    created_at: new Date(Date.now() - 1800000).toISOString(),
  },
];

const mockReports: MedicalReportRecord[] = [];

export class DBService {
  static saveAnalysis(record: AnalysisRecord): AnalysisRecord {
    // If updating existing record by id
    const existingIndex = mockAnalyses.findIndex(a => a.id === record.id);
    if (existingIndex !== -1) {
      mockAnalyses[existingIndex] = { ...mockAnalyses[existingIndex], ...record };
      return mockAnalyses[existingIndex];
    }
    mockAnalyses.unshift(record);
    return record;
  }

  static getAnalysisById(id: string): AnalysisRecord | undefined {
    return mockAnalyses.find(a => a.id === id);
  }

  static updateAnalysis(id: string, updates: Partial<AnalysisRecord>): AnalysisRecord | undefined {
    const idx = mockAnalyses.findIndex(a => a.id === id);
    if (idx !== -1) {
      mockAnalyses[idx] = { ...mockAnalyses[idx], ...updates };
      return mockAnalyses[idx];
    }
    return undefined;
  }

  static getPreviousAnalysis(userId: string, excludeId?: string): AnalysisRecord | undefined {
    const currentRecord = excludeId
      ? mockAnalyses.find(a => a.id === excludeId)
      : undefined;
    const currentTime = currentRecord
      ? new Date(currentRecord.created_at).getTime()
      : Date.now();

    return mockAnalyses
      .filter(
        a =>
          a.user_id === userId &&
          a.id !== excludeId &&
          a.id !== 'an_init_prev'
      )
      .filter(a => {
        const recordTime = new Date(a.created_at).getTime();
        return Number.isFinite(recordTime) && recordTime < currentTime;
      })
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )[0];
  }

  static computeComparison(currentSymptoms: string[], userId: string, excludeId?: string): HealthTrendComparison {
    const previous = this.getPreviousAnalysis(userId, excludeId);

    if (!previous || !previous.symptoms || previous.symptoms.length === 0) {
      return {
        hasPrevious: false,
        previousSymptoms: [],
        currentSymptoms,
        newSymptoms: [],
        resolvedSymptoms: [],
        profileChange: 'Similar',
        note: 'No previous analysis available. Future analyses will appear here for comparison.',
      };
    }

    const prevLower = previous.symptoms.map(s => s.toLowerCase());
    const currLower = currentSymptoms.map(s => s.toLowerCase());

    const newSymptoms = currentSymptoms.filter(s => !prevLower.includes(s.toLowerCase()));
    const resolvedSymptoms = previous.symptoms.filter(s => !currLower.includes(s.toLowerCase()));

    let profileChange: 'More symptoms reported' | 'Fewer symptoms reported' | 'Similar' | 'Changed' = 'Similar';
    if (newSymptoms.length > 0 && resolvedSymptoms.length === 0) {
      profileChange = 'More symptoms reported';
    } else if (resolvedSymptoms.length > 0 && newSymptoms.length === 0) {
      profileChange = 'Fewer symptoms reported';
    } else if (newSymptoms.length > 0 && resolvedSymptoms.length > 0) {
      profileChange = 'Changed';
    }

    return {
      hasPrevious: true,
      previousDate: previous.created_at,
      previousSymptoms: previous.symptoms,
      currentSymptoms,
      newSymptoms,
      resolvedSymptoms,
      profileChange,
      note: 'Informational comparison only. Do not make medical claims or clinical decisions based solely on this comparison.',
    };
  }

  static getAnalysisHistory(userId: string, search?: string, severity?: string): AnalysisRecord[] {
    let result = [...mockAnalyses].filter(a => a.user_id === userId);

    if (severity && severity !== 'all') {
      result = result.filter(a => a.severity && a.severity.toLowerCase() === severity.toLowerCase());
    }

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        a =>
          a.symptoms?.some(s => s.toLowerCase().includes(q)) ||
          a.possible_conditions?.some(c => c.name.toLowerCase().includes(q)) ||
          a.possiblePatterns?.some(p => p.name.toLowerCase().includes(q)) ||
          a.healthInsight?.title?.toLowerCase().includes(q)
      );
    }

    // Sort by most recent first
    result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return result;
  }

  static deleteAnalysis(id: string): boolean {
    const idx = mockAnalyses.findIndex(a => a.id === id);
    if (idx !== -1) {
      mockAnalyses.splice(idx, 1);
      return true;
    }
    return false;
  }

  static saveChatMessage(msg: ChatMessage): ChatMessage {
    mockChatMessages.push(msg);
    return msg;
  }

  static getChatHistory(userId: string): ChatMessage[] {
    return [...mockChatMessages];
  }

  static clearChatHistory(userId: string): void {
    mockChatMessages.length = 0;
  }

  static saveReport(report: MedicalReportRecord): MedicalReportRecord {
    mockReports.unshift(report);
    return report;
  }

  static getReports(userId: string): MedicalReportRecord[] {
    return [...mockReports];
  }

  static deleteReport(id: string): boolean {
    const idx = mockReports.findIndex(r => r.id === id);
    if (idx !== -1) {
      mockReports.splice(idx, 1);
      return true;
    }
    return false;
  }

  static getAdminStats() {
    const total_users = 142;
    const total_analyses = mockAnalyses.length + 85;
    const total_reports = mockReports.length + 18;

    const severity_breakdown: Record<string, number> = {
      Low: 32,
      Moderate: 48,
      High: 12,
      Emergency: 3,
    };

    mockAnalyses.forEach(a => {
      if (severity_breakdown[a.severity] !== undefined) {
        severity_breakdown[a.severity]++;
      } else {
        severity_breakdown[a.severity] = 1;
      }
    });

    const top_symptoms = [
      { symptom: 'Fever', count: 45 },
      { symptom: 'Cough', count: 38 },
      { symptom: 'Headache', count: 31 },
      { symptom: 'Fatigue', count: 24 },
      { symptom: 'Sore throat', count: 19 },
      { symptom: 'Chest discomfort', count: 11 },
    ];

    const recent_activities = mockAnalyses.slice(0, 5).map(a => ({
      id: a.id,
      symptoms: a.symptoms.join(', '),
      condition: a.healthInsight?.title || a.possible_conditions?.[0]?.name || 'Clinical Evaluation',
      severity: a.severity,
      timestamp: new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }));

    return {
      total_users,
      total_analyses,
      total_reports,
      severity_breakdown,
      top_symptoms,
      recent_activities,
    };
  }
}
