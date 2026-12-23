import { GoogleGenAI } from '@google/genai';
import type { IncomingMessage, ServerResponse } from 'node:http';

const CHAT_SYSTEM_INSTRUCTION = `You are a helpful, friendly, and knowledgeable AI Assistant built into KaamProof.
- Answer ANY question the user asks accurately and directly — whether it is a general knowledge question (science, math, coding, writing, travel, translations, daily life, etc.) OR a question about KaamProof (finding verified pros, booking services, Before & After photo proof, live GPS tracking, escrow/UPI payouts, feedback/ratings, Worker Portal, Admin Portal).
- Match the user's language naturally: if they write in Hinglish, reply in clear, friendly Hinglish; if in Hindi, reply in Hindi; if in English, reply in English.
- Keep responses clear, well-structured, concise, and directly relevant to the user's question. Use short bullet points when helpful.
- Never invent private user data or claim to have modified database records on the user's behalf. If asked to perform an account action inside KaamProof, guide them to the right tab (Find a Pro, Photo Proof, Payments, Feedback, For Pros, or Admin).`;

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
}

interface VercelLikeResponse extends ServerResponse {
  status?: (code: number) => VercelLikeResponse;
  json?: (body: unknown) => void;
}

function sendJson(res: VercelLikeResponse, statusCode: number, payload: unknown): void {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    const next = res.status(statusCode);
    if (typeof next.json === 'function') {
      next.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function clampText(raw: unknown, maxLen: number): string {
  return String(raw ?? '').trim().slice(0, maxLen);
}

async function readJsonBody(req: VercelLikeRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  if (Buffer.isBuffer(req.body)) {
    return JSON.parse(req.body.toString('utf8')) as Record<string, unknown>;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

export default async function handler(
  req: VercelLikeRequest,
  res: VercelLikeResponse,
): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    sendJson(res, 405, { error: 'Method not allowed. Use POST /api/chat.' });
    return;
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      sendJson(res, 503, {
        error:
          'GEMINI_API_KEY set nahi hai. Vercel Dashboard > Project Settings > Environment Variables mein GEMINI_API_KEY add karein aur Redeploy karein.',
      });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { error: 'Invalid JSON request body.' });
      return;
    }

    const rawMessages = body.messages;
    if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
      sendJson(res, 400, { error: 'Please enter a message to ask the assistant.' });
      return;
    }

    const cleaned = rawMessages
      .slice(-16)
      .map((m: { role?: unknown; text?: unknown }) => ({
        role: m?.role === 'assistant' ? 'assistant' : 'user',
        text: clampText(m?.text, 2000),
      }))
      .filter((m) => m.text.length > 0);

    if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== 'user') {
      sendJson(res, 400, { error: 'Please type a question before sending.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const input =
      cleaned.length === 1
        ? cleaned[0].text
        : cleaned.map((m) =>
            m.role === 'user'
              ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.text }] }
              : { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.text }] },
          );

    let interaction;
    try {
      interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input,
        system_instruction: CHAT_SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });
    } catch (primaryErr) {
      const msg = primaryErr instanceof Error ? primaryErr.message : '';
      if (msg.includes('NOT_FOUND') || msg.includes('404')) {
        interaction = await ai.interactions.create({
          model: 'gemini-helium',
          input,
          system_instruction: CHAT_SYSTEM_INSTRUCTION,
          generation_config: { thinking_level: 'minimal' },
          store: false,
        });
      } else {
        throw primaryErr;
      }
    }

    const reply = interaction.output_text?.trim();
    if (!reply) {
      sendJson(res, 502, {
        error: 'The assistant returned an empty response. Please try again.',
      });
      return;
    }

    sendJson(res, 200, { reply });
  } catch (err) {
    const statusCode =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: number }).status) || 500
        : 500;
    const rawMsg = err instanceof Error ? err.message : 'Unable to reach AI assistant.';
    let friendlyMsg = rawMsg;

    if (
      statusCode === 403 ||
      rawMsg.includes('PERMISSION_DENIED') ||
      rawMsg.includes('API_KEY_INVALID')
    ) {
      friendlyMsg =
        'Gemini API key invalid ya blocked hai. Vercel Settings > Environment Variables mein apni GEMINI_API_KEY check karein aur Redeploy karein.';
    } else if (statusCode === 429 || rawMsg.includes('RESOURCE_EXHAUSTED')) {
      friendlyMsg = 'Too many requests right now. Please wait a few seconds and try again.';
    }

    console.error('Vercel /api/chat error:', rawMsg);
    sendJson(res, statusCode >= 400 && statusCode < 600 ? statusCode : 500, {
      error: friendlyMsg,
    });
  }
}
