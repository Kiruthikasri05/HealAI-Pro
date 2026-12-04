import fs from 'fs';
import path from 'path';

export interface UserRecord {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  password_hash: string;
  date_of_birth: string;
  gender: string;
  created_at: string;
}

export interface AnalysisRecord {
  id: string;
  user_id: string;
  symptoms: string[];
  possible_conditions: Array<{
    name: string;
    probability: number;
    matching_symptoms?: string[];
    reason: string;
  }>;
  severity: 'Low' | 'Moderate' | 'High' | 'Emergency';
  recommendations: {
    general_guidance: string[];
    prevention: string[];
    doctor_consultation: string;
  };
  ai_explanation: string;
  red_flags: string[];
  language: string;
  followUpAnswers?: Record<string, string>;
  insightUpdated?: boolean;
  patientDetails?: any;
  mlPredictionSystem?: any;
  created_at: string;
}

export interface ChatRecord {
  id: string;
  user_id: string;
  message: string;
  response: string;
  created_at: string;
}

export interface ReportRecord {
  id: string;
  user_id: string;
  file_name: string;
  file_type: string;
  extracted_text: string;
  analysis_result: any;
  created_at: string;
}

const DATA_FILE = path.join(process.cwd(), 'healthcare_db.json');

class DatabaseStore {
  public users: UserRecord[] = [];
  public health_analyses: AnalysisRecord[] = [];
  public chat_history: ChatRecord[] = [];
  public uploaded_reports: ReportRecord[] = [];
  public isConnectedToPostgres: boolean = false;

  constructor() {
    this.loadFromFile();
    this.seedDefaultData();
  }

  private loadFromFile() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const data = JSON.parse(raw);
        this.users = data.users || [];
        this.health_analyses = data.health_analyses || [];
        this.chat_history = data.chat_history || [];
        this.uploaded_reports = data.uploaded_reports || [];
      }
    } catch (e) {
      console.warn('Could not load healthcare_db.json, starting fresh:', e);
    }
  }

  public saveToFile() {
    try {
      const payload = {
        users: this.users,
        health_analyses: this.health_analyses,
        chat_history: this.chat_history,
        uploaded_reports: this.uploaded_reports,
      };
      fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2), 'utf-8');
    } catch (e) {
      console.error('Error saving healthcare_db.json:', e);
    }
  }

  private seedDefaultData() {
    // Sanitize any existing loaded records with legacy demo doctor name
    this.users.forEach(u => {
      if (u.full_name === 'Dr. Sarah Connor' || u.full_name === 'Sarah Connor') {
        u.full_name = 'Patient';
      } else if (!u.email?.includes('admin') && typeof u.full_name === 'string' && /^dr\.?\s+/i.test(u.full_name)) {
        u.full_name = u.full_name.replace(/^dr\.?\s+/i, '').trim() || 'Patient';
      }
    });

    // Ensure default demo admin and user exist
    if (this.users.length === 0) {
      this.users.push({
        id: 'usr-demo-001',
        full_name: 'Patient',
        email: 'user@health.ai',
        phone: '+1 555-0192',
        password_hash: '$2a$10$wT8K5P9lV1U2k/qJ6x3Y2.fB1J9U2x3Y2fB1J9U2x3Y2fB1J9U2', // password: Password123!
        date_of_birth: '1990-05-15',
        gender: 'Female',
        created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
      });

      this.users.push({
        id: 'admin-001',
        full_name: 'System Admin',
        email: 'admin@health.ai',
        phone: '+1 555-0000',
        password_hash: '$2a$10$wT8K5P9lV1U2k/qJ6x3Y2.fB1J9U2x3Y2fB1J9U2x3Y2fB1J9U2', // password: Password123!
        date_of_birth: '1985-01-01',
        gender: 'Other',
        created_at: new Date(Date.now() - 60 * 86400000).toISOString(),
      });
    }

    if (this.health_analyses.length === 0) {
      this.health_analyses.push({
        id: 'an-001',
        user_id: 'usr-demo-001',
        symptoms: ['Fever', 'Cough', 'Headache', 'Fatigue'],
        possible_conditions: [
          {
            name: 'Influenza (Flu)',
            probability: 72,
            matching_symptoms: ['Fever', 'Cough', 'Headache', 'Fatigue'],
            reason: 'High correlation with acute onset fever, headache, body fatigue, and respiratory cough.'
          },
          {
            name: 'Viral Upper Respiratory Tract Infection',
            probability: 21,
            matching_symptoms: ['Cough', 'Headache', 'Fever'],
            reason: 'Common presentation during seasonal transitions with moderate fever.'
          }
        ],
        severity: 'Moderate',
        recommendations: {
          general_guidance: [
            'Maintain adequate oral hydration with water and warm clear broths.',
            'Get plenty of rest to support immune recovery.',
            'Monitor body temperature twice daily.'
          ],
          prevention: [
            'Wash hands thoroughly with soap for at least 20 seconds.',
            'Avoid close contact with others to prevent potential transmission.'
          ],
          doctor_consultation: 'Recommended if fever exceeds 38.5°C (101.3°F) for more than 3 days or if shortness of breath develops.'
        },
        ai_explanation: 'The combination of rapid onset fever, general fatigue, headache, and persistent cough strongly aligns with upper respiratory viral syndromes like influenza. These AI findings serve as health information only.',
        red_flags: [],
        language: 'en',
        created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
      });

      this.health_analyses.push({
        id: 'an-002',
        user_id: 'usr-demo-001',
        symptoms: ['Chest discomfort', 'Shortness of breath', 'Dizziness'],
        possible_conditions: [
          {
            name: 'Acute Coronary Syndrome Alert',
            probability: 88,
            matching_symptoms: ['Chest discomfort', 'Shortness of breath', 'Dizziness'],
            reason: 'Combination of chest pressure and shortness of breath with dizziness requires urgent triage.'
          }
        ],
        severity: 'Emergency',
        recommendations: {
          general_guidance: [
            'Stop all physical exertion immediately and sit or lie down in a safe area.',
            'Do not attempt to drive yourself to a facility.'
          ],
          prevention: ['Follow up with cardiology evaluation once stabilized.'],
          doctor_consultation: 'CRITICAL: Seek emergency medical care immediately. Call local emergency services (e.g. 911 / 108).'
        },
        ai_explanation: 'Red flag alert: Chest discomfort paired with respiratory difficulty and dizziness can indicate serious cardiovascular or pulmonary events requiring immediate emergency care.',
        red_flags: ['Chest discomfort', 'Shortness of breath', 'Dizziness'],
        language: 'en',
        created_at: new Date(Date.now() - 7 * 86400000).toISOString(),
      });
    }

    if (this.chat_history.length === 0) {
      this.chat_history.push({
        id: 'ch-001',
        user_id: 'usr-demo-001',
        message: 'What are common signs of dehydration?',
        response: 'Common signs of dehydration include dry mouth, dark-colored urine, feeling unusually thirsty, fatigue, dizziness, and dry skin. It is advisable to sip water continuously throughout the day.',
        created_at: new Date(Date.now() - 1 * 86400000).toISOString(),
      });
    }

    this.saveToFile();
  }
}

export const db = new DatabaseStore();
