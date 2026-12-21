import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { SYSTEM_PROMPT } from "./config";
import type { Role } from "./types";

export type ChatTurn = { role: Role; content: string };

/** Yields the reply as it is written. Returns a note if the reply ended early. */
type Reply = AsyncGenerator<string, string | undefined>;

const TOO_LONG = "The reply reached its length limit. Ask it to continue.";
const DECLINED = "The AI declined to answer this. Try asking in a different way.";

const env = (name: string) => process.env[name]?.trim() || undefined;

async function* askClaude(apiKey: string, turns: ChatTurn[], signal: AbortSignal): Reply {
  const client = new Anthropic({ apiKey });
  const stream = client.beta.messages.stream(
    {
      model: env("AI_MODEL") ?? "claude-opus-5-5",
      max_tokens: 32000,
      system: SYSTEM_PROMPT,
      messages: turns,
      cache_control: { type: "ephemeral" },
      // If a safety filter declines, the API retries on another Claude model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    },
    { signal },
  );
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      yield event.delta.text;
    }
  }
  const { stop_reason } = await stream.finalMessage();
  if (stop_reason === "refusal") return DECLINED;
  if (stop_reason === "max_tokens") return TOO_LONG;
}

async function* askOpenAI(client: OpenAI, model: string, turns: ChatTurn[], signal: AbortSignal): Reply {
  const stream = await client.chat.completions.create(
    { model, stream: true, messages: [{ role: "system", content: SYSTEM_PROMPT }, ...turns] },
    { signal },
  );
  let finish: string | null = null;
  for await (const chunk of stream) {
    const choice = chunk.choices[0];
    if (choice?.delta?.content) yield choice.delta.content;
    if (choice?.finish_reason) finish = choice.finish_reason;
  }
  if (finish === "content_filter") return DECLINED;
  if (finish === "length") return TOO_LONG;
}

/** Uses whichever API key is set. Returns null when there is none. */
export function askAI(turns: ChatTurn[], signal: AbortSignal): Reply | null {
  const claudeKey = env("ANTHROPIC_API_KEY");
  if (claudeKey) return askClaude(claudeKey, turns, signal);

  const openaiKey = env("OPENAI_API_KEY");
  if (openaiKey) {
    return askOpenAI(new OpenAI({ apiKey: openaiKey }), env("AI_MODEL") ?? "gpt-6.2-sol", turns, signal);
  }

  const geminiKey = env("GEMINI_API_KEY");
  if (geminiKey) {
    const client = new OpenAI({
      apiKey: geminiKey,
      baseURL: env("GEMINI_BASE_URL") ?? "https://generativelanguage.googleapis.com/v1beta/openai/",
    });
    return askOpenAI(client, env("AI_MODEL") ?? "gemini-3.8-flash", turns, signal);
  }
  return null;
}

/** Turns a provider error into something the person chatting can act on. */
export function describeError(error: unknown): string {
  if (error instanceof Anthropic.APIConnectionError || error instanceof OpenAI.APIConnectionError) {
    return "Couldn't reach the AI service. Check your connection and try again.";
  }
  if (error instanceof Anthropic.APIError || error instanceof OpenAI.APIError) {
    const status = error.status;
    if (/credit balance|quota|billing/i.test(error.message)) {
      return "The API account is out of credit. Add credit with the AI provider, then try again.";
    }
    if (status === 401 || status === 403) return "The API key was rejected. Check the key in the Vercel settings, then redeploy.";
    if (status === 404) return "The AI model wasn't found. Check AI_MODEL in the Vercel settings.";
    if (status === 413) return "This chat is too long. Start a new chat to continue.";
    if (status === 429) return "Too many requests right now. Wait a minute and try again.";
    if (status === 529 || (status && status >= 500)) return "The AI service is busy. Try again in a moment.";
    if (status === 400 && /too long|context/i.test(error.message)) {
      return "This chat is too long. Start a new chat to continue.";
    }
  }
  return "Something went wrong while getting the reply. Try again.";
}
