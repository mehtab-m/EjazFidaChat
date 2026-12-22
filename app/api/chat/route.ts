import { pinIsValid } from "@/lib/access";
import { MAX_FILES_PER_MESSAGE } from "@/lib/files";
import { askAI, describeError, type ChatTurn } from "@/lib/providers";
import type { StreamEvent } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_CHARACTERS = 400_000;

const fail = (status: number, message: string) => Response.json({ message }, { status });

const KINDS = ["image", "pdf", "text"];

function readAttachments(value: unknown): ChatTurn["attachments"] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_FILES_PER_MESSAGE) return null;
  const attachments: NonNullable<ChatTurn["attachments"]> = [];
  for (const item of value) {
    if (typeof item?.fileId !== "string" || !/^file_[\w-]{1,120}$/.test(item.fileId)) return null;
    if (!KINDS.includes(item.kind) || typeof item.name !== "string") return null;
    attachments.push({ fileId: item.fileId, kind: item.kind, name: item.name.slice(0, 200) });
  }
  return attachments;
}

function readTurns(value: unknown): ChatTurn[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const turns: ChatTurn[] = [];
  for (const item of value) {
    if (item?.role !== "user" && item?.role !== "assistant") return null;
    if (typeof item.content !== "string") return null;
    const attachments = item.role === "user" ? readAttachments(item.attachments) : [];
    if (!attachments || (!item.content.trim() && attachments.length === 0)) return null;
    turns.push({ role: item.role, content: item.content, attachments });
  }
  return turns[0].role === "user" && turns.at(-1)?.role === "user" ? turns : null;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!(await pinIsValid(body?.pin))) return fail(401, "Enter the PIN to continue.");

  const turns = readTurns(body?.messages);
  if (!turns) return fail(400, "That message couldn't be read. Try sending it again.");
  if (turns.reduce((total, turn) => total + turn.content.length, 0) > MAX_CHARACTERS) {
    return fail(413, "This chat is too long. Start a new chat to continue.");
  }

  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort());
  const reply = askAI(turns, abort.signal);
  if (!reply) {
    return fail(503, "No API key is set yet. Add one in the Vercel settings, then redeploy.");
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StreamEvent) => {
        if (!abort.signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      try {
        let next = await reply.next();
        while (!next.done) {
          send({ type: "text", text: next.value });
          next = await reply.next();
        }
        send({ type: "done", note: next.value });
      } catch (error) {
        if (!abort.signal.aborted) {
          console.error("Chat request failed:", error);
          send({ type: "error", message: describeError(error) });
        }
      }
      if (!abort.signal.aborted) controller.close();
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
