import {
  GoogleGenAI,
  ThinkingLevel,
  type Content,
  type Part,
} from '@google/genai';
import { supabase } from '../lib/supabase';
import type { ChatAction, ChatAttachment } from '../types/wopy';
import {
  type ChatLoadingStatus,
  INITIAL_CHAT_STATUS,
  resolveStatusAfterTools,
  resolveStatusBeforeTools,
} from '../utils/chatStatusLogic';
import {
  isTransientGeminiError,
  mapGeminiClientError,
} from '../utils/geminiErrorLogic';
import {
  WOPY_TOOL_DECLARATIONS,
  buildWopySystemInstruction,
  executeWopyToolCall,
} from './wopyChatTools';
import { fetchChatContextSnapshot } from './wopySupabase';

const GEMINI_FAST_MODEL = 'gemini-3.1-flash-lite';

export interface DirectChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
  attachment?: Pick<ChatAttachment, 'mimeType' | 'dataUrl'>;
}

export interface SendWopyChatDirectParams {
  messages: DirectChatMessageInput[];
  activeCustomerId?: string | null;
  userName?: string;
  storeName?: string;
  bcvRate?: number;
  onStatus?: (status: ChatLoadingStatus) => void;
}

export interface SendWopyChatDirectResult {
  reply: string;
  actions: ChatAction[];
  mutated: boolean;
  activeCustomerId: string | null;
}

function getBrowserGeminiClient(): GoogleGenAI {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('MISSING_VITE_GEMINI_API_KEY');
  }
  return new GoogleGenAI({ apiKey });
}

function toGeminiContents(messages: DirectChatMessageInput[]): Content[] {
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

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  params: Parameters<typeof ai.models.generateContent>[0],
  maxAttempts = 2
) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (err: unknown) {
      lastError = err;
      const shouldRetry = isTransientGeminiError(err) && attempt < maxAttempts;
      if (!shouldRetry) {
        throw err;
      }
      await sleep(450 * attempt);
    }
  }
  throw lastError;
}

export async function sendWopyChatDirect(
  params: SendWopyChatDirectParams
): Promise<SendWopyChatDirectResult> {
  const isOnline =
    typeof navigator !== 'undefined' ? navigator.onLine : true;

  if (!isOnline) {
    const mapped = mapGeminiClientError(new Error('Offline'), {
      isOnline: false,
    });
    throw new Error(mapped.message);
  }

  try {
    const ai = getBrowserGeminiClient();
    params.onStatus?.(INITIAL_CHAT_STATUS);

    let chatContext = await fetchChatContextSnapshot(supabase);
    const userName = params.userName?.trim() || 'Mónica';
    const storeName = params.storeName?.trim() || 'Wopy';
    const bcvRate = params.bcvRate;
    let nextActiveCustomerId: string | null = params.activeCustomerId || null;
    const actions: ChatAction[] = [];
    let mutated = false;

    const tools = [{ functionDeclarations: WOPY_TOOL_DECLARATIONS }];
    const contents: Content[] = toGeminiContents(params.messages);

    let response = await callGeminiWithRetry(ai, {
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
          bcvRate,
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
      params.onStatus?.(resolveStatusBeforeTools(toolNames));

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
              bcvRate,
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
        params.onStatus?.(postStatus);
      }

      contents.push(previousContent);
      contents.push({
        role: 'user',
        parts: responseParts,
      });

      response = await callGeminiWithRetry(ai, {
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
            bcvRate,
          }),
          tools,
        },
      });
    }

    const replyText = (response.text || '').trim();
    return {
      reply:
        replyText ||
        'Listo, he actualizado la información en tu base de datos.',
      actions,
      mutated,
      activeCustomerId: nextActiveCustomerId,
    };
  } catch (err: unknown) {
    const mapped = mapGeminiClientError(err, {
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    });
    throw new Error(mapped.message);
  }
}
