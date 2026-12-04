import { AnalysisRecord, MedicalReportRecord, User } from '../types';

const API_BASE = (((import.meta as any).env?.VITE_API_URL) ? ((import.meta as any).env.VITE_API_URL).replace(/\/$/, '') : '') + '/api';

function getAuthHeaders() {
  const token = localStorage.getItem('healai_token') || 'demo_jwt_token_2026';
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchHealthStatus() {
  try {
    const res = await fetch(`${API_BASE}/health`);
    return await res.json();
  } catch (err) {
    return { status: 'offline', demoMode: true };
  }
}

export async function apiAnalyzeSymptoms(payload: {
  symptoms: string[];
  customSymptoms?: string[];
  description?: string;
  age?: number;
  gender?: string;
  duration?: string;
  severityInput?: string;
  existingConditions?: string;
  allergies?: string;
  language?: string;
}) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 45000) : null;

  try {
    const res = await fetch(`${API_BASE}/analysis`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
      signal: controller ? controller.signal : undefined,
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to analyze symptoms.');
    }

    return await res.json();
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('Symptom analysis took too long. Please try again.');
    }
    throw err;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export async function apiFollowUpAnalysis(payload: {
  analysisId: string;
  answers: Record<string, string>;
  symptoms?: string[];
}) {
  const res = await fetch(`${API_BASE}/analysis/follow-up`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || 'Failed to update health insight with follow-up answers.');
  }

  return await res.json();
}

export async function apiGetAnalysisById(id: string) {
  const res = await fetch(`${API_BASE}/analysis/${id}`, {
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    throw new Error('Failed to retrieve analysis record.');
  }

  return await res.json();
}

export async function apiGetAnalysisComparison(id: string) {
  const res = await fetch(`${API_BASE}/analysis/${id}/comparison`, {
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    throw new Error('Failed to load analysis comparison.');
  }

  return await res.json();
}

export async function apiGetAnalysisHistory(params?: { search?: string; severity?: string; condition?: string }) {
  const cleanParams: any = {};
  if (params?.search) cleanParams.search = params.search;
  if (params?.severity && params.severity !== 'all') cleanParams.severity = params.severity;
  if (params?.condition && params.condition !== 'all') cleanParams.condition = params.condition;
  const query = new URLSearchParams(cleanParams as any).toString();
  const res = await fetch(`${API_BASE}/analysis/history${query ? `?${query}` : ''}`, {
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    throw new Error('Failed to load analysis history.');
  }

  return await res.json();
}

export async function apiDeleteAnalysis(id: string) {
  const res = await fetch(`${API_BASE}/analysis/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    throw new Error('Failed to delete analysis record.');
  }

  return await res.json();
}

export async function apiSendChatMessage(message: string, language = 'en') {
  const reqStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 40000) : null;
  try {
    const res = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ message, language }),
      signal: controller ? controller.signal : undefined,
    });

    if (typeof console !== 'undefined') {
      console.log(`[ChatTiming][FE] fetch_ms=${Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - reqStart)}`);
    }

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to generate response.');
    }

    return await res.json();
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('The request took too long. Please try a shorter question or again in a moment.');
    }
    throw err;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export async function apiGetChatHistory() {
  const res = await fetch(`${API_BASE}/chat/history`, {
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    throw new Error('Failed to load chat history.');
  }

  return await res.json();
}

export async function apiClearChatHistory() {
  const res = await fetch(`${API_BASE}/chat/history`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    throw new Error('Failed to clear chat history.');
  }

  return await res.json();
}

export async function apiUploadMedicalReport(file: File, language = 'en') {
  const token = localStorage.getItem('healai_token') || 'demo_jwt_token_2026';
  const formData = new FormData();
  formData.append('report_file', file);
  formData.append('language', language);

  const res = await fetch(`${API_BASE}/reports/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || 'Failed to upload report.');
  }

  return await res.json();
}

export async function apiGetMedicalReports() {
  const res = await fetch(`${API_BASE}/reports`, {
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    throw new Error('Failed to retrieve medical reports.');
  }

  return await res.json();
}

export async function apiDeleteMedicalReport(id: string) {
  const res = await fetch(`${API_BASE}/reports/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    throw new Error('Failed to delete report.');
  }

  return await res.json();
}

