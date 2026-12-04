import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';

const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.log('KEY_PRESENT=false');
  process.exit(0);
}

const ai = new GoogleGenAI({ apiKey: key });
try {
  const pager = await ai.models.list();
  const names = [];
  for await (const m of pager) {
    const n = (m.name || '').replace(/^models\//, '');
    if (n.includes('gemini')) names.push(n);
  }
  console.log('KEY_PRESENT=true');
  console.log('MODEL_COUNT=' + names.length);
  console.log(names.join('\n'));
} catch (e) {
  console.log('KEY_PRESENT=true');
  console.log('LIST_FAILED=' + (e && e.message ? e.message : String(e)));
}
