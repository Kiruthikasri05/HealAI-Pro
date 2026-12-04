import { GeminiService } from './server/geminiService';
import dotenv from 'dotenv';

dotenv.config();

console.log('AVAILABLE=' + GeminiService.isAvailable());
try {
  await GeminiService.chatWithAssistant('Reply with the single word: ok', [], 'en');
  console.log('CALL_OK=true');
} catch (e: any) {
  console.log('CALL_OK=false');
  console.log('ERROR=' + (e?.message || String(e)));
}
