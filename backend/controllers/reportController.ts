import { Response } from 'express';
import { db } from '../config/database.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { analyzeMedicalReportGemini } from '../services/geminiService.js';

export async function uploadReport(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id || 'usr-demo-001';
    const file = req.file;
    const { language = 'en' } = req.body;

    if (!file) {
      return res.status(400).json({ error: 'Please select a PDF or image medical report to upload.' });
    }

    const fileName = file.originalname || 'medical_report.pdf';
    const fileType = file.mimetype;

    const analysisResult = await analyzeMedicalReportGemini(file.buffer, fileName, undefined, language);

    const reportRecord = {
      id: `rep-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      user_id: userId,
      file_name: fileName,
      file_type: fileType,
      extracted_text: analysisResult.summary || 'Uploaded medical report text processed successfully.',
      analysis_result: analysisResult,
      created_at: new Date().toISOString(),
    };

    db.uploaded_reports.unshift(reportRecord);
    db.saveToFile();

    return res.status(201).json({
      message: 'Medical report uploaded and analyzed successfully',
      report: reportRecord,
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Report processing error: ' + err.message });
  }
}

export async function getReports(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    const reports = db.uploaded_reports.filter(r => r.user_id === userId);
    return res.json({ reports });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to retrieve reports.' });
  }
}

export async function deleteReport(req: AuthenticatedRequest, res: Response) {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    const index = db.uploaded_reports.findIndex(r => r.id === id && r.user_id === userId);
    if (index === -1) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    db.uploaded_reports.splice(index, 1);
    db.saveToFile();

    return res.json({ message: 'Report deleted successfully.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to delete report.' });
  }
}
