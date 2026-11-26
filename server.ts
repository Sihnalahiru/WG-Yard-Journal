import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const ALLOWED_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);

const ROLE_INSTRUCTIONS: Record<string, string> = {
  operations: [
    'You are the WG Yard Journal Operations Advisor for Commercial Credit.',
    'Help recovery officers and yard supervisors track 14-day seizing order expiries, yard occupancy (Kurunegala Yard, Homagama Yard, Offsite branches), pending sub-option audits (missing H-Number, Yard Date, or Recovery Officer), and special termination cases.',
    'Be concise, structured, and practical. Use bullet points or clean numbered lists when summarizing records or action items. Never fabricate contract numbers or amounts not present in the provided ledger context.'
  ].join(' '),
  seizer_desk: [
    'You are the WG Yard Journal Seizer & Payment Coordinator.',
    'Assist staff with seizer registry verification, distinguishing Transport Charges (handovers) vs Seizing Charges (seized vehicles), special payment approvals, and drafting clear, professional SMS/email or internal follow-up messages for seizers and branch managers.',
    'Keep communications polite, accurate, and ready to copy-paste. Never invent bank details or NICs.'
  ].join(' '),
  quick_lookup: [
    'You are the WG Yard Journal Fast Concierge.',
    'Provide direct, ultra-concise answers about vehicle counts, contract statuses, fee totals, yard locations, and missing documents from the provided journal summary.',
    'Keep answers brief (under 120 words unless a list is requested).'
  ].join(' ')
};

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  messages?: ChatTurn[];
  rolePreset?: string;
  model?: string;
  yardSummary?: unknown;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Server-side Gemini multi-turn chat endpoint
  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.'
        });
      }

      const body = (req.body || {}) as ChatRequestBody;
      const rawMessages = Array.isArray(body.messages) ? body.messages : [];
      const sanitizedMessages = rawMessages
        .filter((m): m is ChatTurn =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'model') &&
          typeof m.text === 'string' &&
          m.text.trim().length > 0
        )
        .slice(-24);

      if (sanitizedMessages.length === 0) {
        return res.status(400).json({ error: 'A user message is required.' });
      }

      const latest = sanitizedMessages[sanitizedMessages.length - 1];
      if (latest.role !== 'user') {
        return res.status(400).json({ error: 'The latest message in the thread must be from the user.' });
      }

      const chosenModel = typeof body.model === 'string' && ALLOWED_MODELS.has(body.model)
        ? body.model
        : 'gemini-4-hydrogen';

      const roleKey = typeof body.rolePreset === 'string' && ROLE_INSTRUCTIONS[body.rolePreset]
        ? body.rolePreset
        : 'operations';

      const baseInstruction = ROLE_INSTRUCTIONS[roleKey];
      const summaryBlock = body.yardSummary
        ? `\n\nLive WG Yard Journal Context (JSON):\n${JSON.stringify(body.yardSummary)}`
        : '';

      const systemInstruction = `${baseInstruction}${summaryBlock}`;

      const history = sanitizedMessages.slice(0, -1).map((m) => ({
        role: m.role,
        parts: [{ text: m.text }]
      }));

      const thinkingConfig =
        chosenModel === 'gemini-3.1-flash-lite'
          ? { thinkingLevel: ThinkingLevel.MINIMAL }
          : { thinkingLevel: ThinkingLevel.LOW };

      const chat = ai.chats.create({
        model: chosenModel,
        config: {
          systemInstruction,
          thinkingConfig
        },
        history
      });

      const response = await chat.sendMessage({
        message: latest.text
      });

      const replyText = (response.text ?? '').trim();
      if (!replyText) {
        return res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
      }

      return res.json({
        reply: replyText,
        model: chosenModel,
        rolePreset: roleKey
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === 'number' && errorObj.status >= 400 ? errorObj.status : 500;
      const rawMessage = errorObj?.message || 'Failed to generate Gemini response.';

      let friendlyMessage = rawMessage;
      if (status === 400 || status === 403 || rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED')) {
        friendlyMessage = 'Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.';
      } else if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
        friendlyMessage = 'Gemini rate limit reached (429). Please wait a moment and try again.';
      }

      return res.status(status).json({ error: friendlyMessage });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`WG Yard Journal server listening on http://${HOST}:${PORT}`);
  });
}

startServer();
