import { requestUrl } from "obsidian";
import type {
  TextGenerationRequest,
  TextGenerationResult,
  TextGenerator,
  TokenUsage,
  ResolvedModelConfig,
  CanonicalChatMessage,
} from "./model-types.ts";

/**
 * LLM gateway for OpenAI-compatible providers.
 * Uses Obsidian's requestUrl for Electron CORS compatibility.
 * Non-streaming only — the ZettelkastenService doesn't need streaming, and at
 * trait-prompt size the hosted model answers in ~2s (measured 2026-07-23).
 *
 * The local-model branches were removed with their runtimes: LM Studio
 * 2026-07-16, Ollama 2026-07-23. Everything now goes through the hosted
 * OpenAI-compatible path.
 *
 * This is the only engine file that imports obsidian at run time (2026-12-01): the
 * config resolution moved to model-config.ts, so the service loads under node --test
 * with a fake TextGenerator.
 */
export class ModelGateway implements TextGenerator {
  async generateText(request: TextGenerationRequest): Promise<TextGenerationResult> {
    return this.generateOpenAI(request);
  }

  // ── OpenAI-compatible ──────────────────────────────────────────

  private async generateOpenAI(request: TextGenerationRequest): Promise<TextGenerationResult> {
    const endpoint = openAIEndpoint(request.model);

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (request.model.apiKey) {
      headers["Authorization"] = `Bearer ${request.model.apiKey}`;
    }

    const body: Record<string, unknown> = {
      model: request.model.name,
      messages: request.messages.map((m: CanonicalChatMessage) => ({
        role: m.role,
        content: m.content,
      })),
      stream: false,
    };
    if (typeof request.model.temperature === "number") body.temperature = request.model.temperature;
    if (typeof request.model.maxTokens === "number") body.max_tokens = request.model.maxTokens;

    const res = await requestUrl({
      url: endpoint,
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    const json = res.json as {
      choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };

    const rawContent = json.choices?.[0]?.message?.content;
    const text =
      typeof rawContent === "string"
        ? rawContent
        : Array.isArray(rawContent)
          ? rawContent.map((p) => (typeof p?.text === "string" ? p.text : "")).join("")
          : "";

    return {
      text: stripThinkBlocks(text),
      usage: mapUsage(json.usage),
    };
  }
}

export function openAIEndpoint(model: ResolvedModelConfig): string {
  const defaultBase = "https://models.brevilabs.com/v1";
  const raw = model.baseUrl?.trim() || defaultBase;
  const normalized = raw.replace(/\/+$/, "");
  if (normalized.endsWith("/chat/completions")) return normalized;
  if (normalized.endsWith("/v1")) return `${normalized}/chat/completions`;
  return `${normalized}/v1/chat/completions`;
}

function mapUsage(
  usage: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | undefined
): TokenUsage | undefined {
  if (!usage) return undefined;
  return {
    inputTokens: usage.prompt_tokens,
    outputTokens: usage.completion_tokens,
    totalTokens: usage.total_tokens,
  };
}

function stripThinkBlocks(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}
