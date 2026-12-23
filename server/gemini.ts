import { GoogleGenAI } from '@google/genai';

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets.',
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

export const CHAT_SYSTEM_INSTRUCTION = `You are a helpful, friendly, and knowledgeable AI Assistant built into KaamProof.
- Answer ANY question the user asks accurately and directly — whether it is a general knowledge question (science, math, coding, writing, travel, translations, daily life, etc.) OR a question about KaamProof (finding verified pros, booking services, Before & After photo proof, live GPS tracking, escrow/UPI payouts, feedback/ratings, Worker Portal, Admin Portal).
- Match the user's language naturally: if they write in Hinglish, reply in clear, friendly Hinglish; if in Hindi, reply in Hindi; if in English, reply in English.
- Keep responses clear, well-structured, concise, and directly relevant to the user's question. Use short bullet points when helpful.
- Never invent private user data or claim to have modified database records on the user's behalf. If asked to perform an account action inside KaamProof, guide them to the right tab (Find a Pro, Photo Proof, Payments, Feedback, For Pros, or Admin).`;
