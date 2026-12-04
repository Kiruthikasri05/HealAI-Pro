import { AnalysisRecord, UserRecord } from '../config/database.js';

export function formatHealthReportData(analysis: AnalysisRecord, user?: UserRecord) {
  return {
    report_title: 'AI-BASED HEALTH ASSESSMENT REPORT',
    generated_at: new Date(analysis.created_at).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    patient: {
      name: user?.full_name || 'Patient',
      email: user?.email || 'Registered User',
      dob: user?.date_of_birth || 'N/A',
      gender: user?.gender || 'N/A',
    },
    assessment: {
      id: analysis.id,
      severity: analysis.severity,
      symptoms: analysis.symptoms,
      possible_conditions: analysis.possible_conditions,
      ai_explanation: analysis.ai_explanation,
      red_flags: analysis.red_flags || [],
      recommendations: analysis.recommendations,
    },
    disclaimer:
      'NOTICE: This document provides AI-generated health information and decision support for educational purposes. It DOES NOT constitute a medical diagnosis, prescription, or clinical treatment plan. Please present this report to a qualified healthcare provider.',
  };
}
