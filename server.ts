import express from 'express';
import http from 'http';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { Content, Part } from '@google/genai';
import { createWopySupabaseClient } from './src/lib/supabase.ts';
import {
  WOPY_TOOL_DECLARATIONS,
  buildWopySystemInstruction,
  executeWopyToolCall,
} from './src/services/wopyChatTools.ts';
import {
  applyBulkInventoryPriceUpdateInSupabase,
  fetchChatContextSnapshot,
} from './src/services/wopySupabase.ts';
import {
  INITIAL_CHAT_STATUS,
  resolveStatusAfterTools,
  resolveStatusBeforeTools,
} from './src/utils/chatStatusLogic.ts';
import {
  BCV_API_URL,
  FALLBACK_BCV_RATE,
  parseBcvApiResponse,
} from './src/utils/debtLogic.ts';
import type { ChatAction } from './src/types/wopy.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_FAST_MODEL = 'gemini-3.1-flash-lite';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  text: string;
  attachment?: {
    mimeType: string;
    dataUrl: string;
  };
}

interface ChatRequestBody {
  messages: IncomingMessage[];
  activeCustomerId?: string | null;
  userName?: string;
  storeName?: string;
  bcvRate?: number;
}

async function resolveServerBcvRate(clientRate?: number): Promise<number> {
  if (typeof clientRate === 'number' && Number.isFinite(clientRate) && clientRate > 0) {
    return clientRate;
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    const resp = await fetch(BCV_API_URL, { signal: controller.signal });
    clearTimeout(timeout);
    if (resp.ok) {
      const json = await resp.json();
      const parsed = parseBcvApiResponse(json);
      if (parsed && parsed > 0) return parsed;
    }
  } catch {
    // Fall back gracefully if external BCV endpoint is unreachable
  }
  return FALLBACK_BCV_RATE;
}

function toGeminiContents(messages: IncomingMessage[]): Content[] {
  const recentMessages = messages.slice(-16);
  return recentMessages.map((msg) => {
    const parts: Part[] = [];
    if (msg.attachment?.dataUrl && msg.attachment.mimeType) {
      const base64Match = msg.attachment.dataUrl.match(
        /^data:([^;]+);base64,(.+)$/
      );
      if (base64Match) {
        parts.push({
          inlineData: {
            mimeType: base64Match[1] || msg.attachment.mimeType,
            data: base64Match[2],
          },
        });
      }
    }
    if (msg.text.trim()) {
      parts.push({ text: msg.text });
    } else if (parts.length > 0) {
      parts.push({
        text: 'Analiza esta imagen en el contexto de mi tienda.',
      });
    }
    return {
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts,
    };
  });
}

function mapChatError(err: unknown): {
  status: number;
  error: string;
  code: string;
} {
  const message = err instanceof Error ? err.message : String(err);
  if (message === 'MISSING_GEMINI_API_KEY') {
    return {
      status: 403,
      error:
        'Falta configurar GEMINI_API_KEY en Settings > Secrets para conectar con Wopy.',
      code: 'MISSING_API_KEY',
    };
  }

  const status =
    typeof (err as { status?: number })?.status === 'number'
      ? (err as { status: number }).status
      : 500;

  if (status === 403 || status === 400) {
    return {
      status,
      error:
        'No se pudo validar la clave de Gemini. Revisa tu configuración en Settings > Secrets.',
      code: 'API_KEY_ERROR',
    };
  }

  if (status === 429) {
    return {
      status: 429,
      error:
        'Se alcanzó el límite temporal de consultas. Intenta nuevamente en unos segundos.',
      code: 'RATE_LIMIT',
    };
  }

  return {
    status: 500,
    error: 'Ocurrió un problema al conectar con Wopy. Intenta de nuevo.',
    code: 'UPSTREAM_ERROR',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/chat', async (req, res) => {
    let streamStarted = false;
    const writeEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`${JSON.stringify(payload)}\n`);
      }
    };

    try {
      const body = req.body as ChatRequestBody;
      const messages = Array.isArray(body?.messages) ? body.messages : [];
      if (messages.length === 0) {
        res.status(400).json({ error: 'Se requiere al menos un mensaje.' });
        return;
      }

      const ai = getGeminiClient();

      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      streamStarted = true;

      writeEvent({
        type: 'status',
        phase: INITIAL_CHAT_STATUS.phase,
        label: INITIAL_CHAT_STATUS.label,
      });

      const supabase = createWopySupabaseClient();
      const [chatContextInitial, effectiveBcvRate] = await Promise.all([
        fetchChatContextSnapshot(supabase),
        resolveServerBcvRate(body.bcvRate),
      ]);
      let chatContext = chatContextInitial;
      const userName = body.userName?.trim() || 'Mónica';
      const storeName = body.storeName?.trim() || 'Wopy';
      let nextActiveCustomerId: string | null = body.activeCustomerId || null;
      const actions: ChatAction[] = [];
      let mutated = false;

      const tools = [{ functionDeclarations: WOPY_TOOL_DECLARATIONS }];
      const contents: Content[] = toGeminiContents(messages);

      async function callGeminiFast(
        params: Parameters<typeof ai.models.generateContent>[0],
        maxAttempts = 2
      ) {
        let lastError: unknown;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          try {
            return await ai.models.generateContent(params);
          } catch (err: unknown) {
            lastError = err;
            const status =
              typeof (err as { status?: number })?.status === 'number'
                ? (err as { status: number }).status
                : 500;
            const isRetryable = status >= 500;
            if (!isRetryable || attempt === maxAttempts) {
              throw err;
            }
          }
        }
        throw lastError;
      }

      let response = await callGeminiFast({
        model: GEMINI_FAST_MODEL,
        contents,
        config: {
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MINIMAL,
          },
          systemInstruction: buildWopySystemInstruction({
            userName,
            storeName,
            context: chatContext,
            activeCustomerId: nextActiveCustomerId,
            bcvRate: effectiveBcvRate,
          }),
          tools,
        },
      });

      let rounds = 0;
      while (
        response.functionCalls &&
        response.functionCalls.length > 0 &&
        rounds < 4
      ) {
        rounds += 1;
        const previousContent = response.candidates?.[0]?.content;
        if (!previousContent) break;

        const toolNames = response.functionCalls.map((c) => c.name || '');
        const preStatus = resolveStatusBeforeTools(toolNames);
        writeEvent({
          type: 'status',
          phase: preStatus.phase,
          label: preStatus.label,
        });

        let roundSettledDebt = false;

        const responseParts: Part[] = await Promise.all(
          response.functionCalls.map(async (call) => {
            const args = (call.args || {}) as Record<string, unknown>;
            let toolResult: Record<string, unknown> = { ok: false };

            try {
              const exec = await executeWopyToolCall(call.name || '', args, {
                supabase,
                snapshot: chatContext,
                activeCustomerId: nextActiveCustomerId,
                bcvRate: effectiveBcvRate,
                storeName,
              });
              chatContext = exec.snapshot;
              nextActiveCustomerId = exec.activeCustomerId;
              if (exec.mutated) mutated = true;
              if (exec.actionsToAppend.length > 0) {
                actions.push(...exec.actionsToAppend);
                if (
                  exec.actionsToAppend.some((a) => a.type === 'client_history')
                ) {
                  roundSettledDebt = true;
                }
              }
              toolResult = exec.toolResult;
            } catch (toolError) {
              toolResult = {
                ok: false,
                error:
                  toolError instanceof Error
                    ? toolError.message
                    : 'No se pudo completar la acción en Supabase.',
              };
            }

            return {
              functionResponse: {
                id: call.id,
                name: call.name,
                response: toolResult,
              },
            };
          })
        );

        const postStatus = resolveStatusAfterTools({
          toolNames,
          settledDebt: roundSettledDebt,
        });
        if (postStatus.phase === 'reputation') {
          writeEvent({
            type: 'status',
            phase: postStatus.phase,
            label: postStatus.label,
          });
        }

        contents.push(previousContent);
        contents.push({
          role: 'user',
          parts: responseParts,
        });

        response = await callGeminiFast({
          model: GEMINI_FAST_MODEL,
          contents,
          config: {
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.MINIMAL,
            },
            systemInstruction: buildWopySystemInstruction({
              userName,
              storeName,
              context: chatContext,
              activeCustomerId: nextActiveCustomerId,
              bcvRate: effectiveBcvRate,
            }),
            tools,
          },
        });
      }

      const replyText = (response.text || '').trim();
      writeEvent({
        type: 'result',
        reply:
          replyText ||
          'Listo, he actualizado la información en tu base de datos.',
        actions,
        mutated,
        activeCustomerId: nextActiveCustomerId,
      });
      res.end();
    } catch (err: unknown) {
      console.error('[Wopy /api/chat error]', err);
      const mapped = mapChatError(err);
      if (!streamStarted) {
        res.status(mapped.status).json({
          error: mapped.error,
          code: mapped.code,
        });
        return;
      }

      writeEvent({
        type: 'error',
        error: mapped.error,
        code: mapped.code,
      });
      res.end();
    }
  });

  app.post('/api/inventory/bulk-price', async (req, res) => {
    try {
      const body = req.body as {
        updates?: Array<{ productId?: string; newPriceUsd?: number }>;
      };
      const rawUpdates = Array.isArray(body?.updates) ? body.updates : [];
      const sanitized = rawUpdates
        .filter(
          (u) =>
            typeof u?.productId === 'string' &&
            u.productId.trim().length > 0 &&
            typeof u?.newPriceUsd === 'number' &&
            Number.isFinite(u.newPriceUsd) &&
            u.newPriceUsd > 0
        )
        .map((u) => ({
          productId: String(u.productId).trim(),
          newPriceUsd: Number(u.newPriceUsd),
        }));

      if (sanitized.length === 0) {
        res
          .status(400)
          .json({ error: 'Se requiere al menos un producto con precio válido.' });
        return;
      }

      const supabase = createWopySupabaseClient();
      const updatedCount = await applyBulkInventoryPriceUpdateInSupabase(
        supabase,
        sanitized
      );
      res.json({ ok: true, updatedCount });
    } catch (err: unknown) {
      console.error('[Wopy /api/inventory/bulk-price error]', err);
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'No se pudieron aplicar los cambios de precio.',
      });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Wopy server listening on http://localhost:${PORT}`);
  });
}

startServer();
