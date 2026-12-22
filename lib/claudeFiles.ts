import Anthropic, { toFile } from "@anthropic-ai/sdk";
import type { AttachmentKind } from "./types";
import { describeError } from "./providers";

/** Files delete themselves after 30 days, so nothing is left behind. */
const KEEP_FOR_SECONDS = 30 * 24 * 60 * 60;

export const fail = (status: number, message: string) => Response.json({ message }, { status });

export const NO_CLAUDE_KEY = "File uploads need a Claude API key (ANTHROPIC_API_KEY).";

export const claudeKey = () => process.env.ANTHROPIC_API_KEY?.trim() || null;

/** True when a Vercel Blob store is connected, which files over 4 MB need. */
export const blobConnected = () =>
  Boolean(process.env.BLOB_STORE_ID?.trim() || process.env.BLOB_READ_WRITE_TOKEN?.trim());

export const NO_BLOB =
  "Files over 4 MB need a Vercel Blob store. Connect one to this project in Vercel (Storage tab), then redeploy.";

/** Checks the bytes and passes them to Claude's Files API. Answers with the file id or an error. */
export async function sendToClaude(bytes: ArrayBuffer, name: string, type: string, kind: AttachmentKind) {
  const apiKey = claudeKey();
  if (!apiKey) return fail(503, NO_CLAUDE_KEY);
  if (bytes.byteLength === 0) return fail(400, "This file is empty.");

  if (kind === "text") {
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return fail(415, "This text file isn't in a readable format. Save it as UTF-8 and try again.");
    }
  }

  try {
    const uploaded = await new Anthropic({ apiKey }).files.upload({
      // Code and data files are sent as plain text, which Claude reads as a document.
      file: await toFile(bytes, name, { type: kind === "text" ? "text/plain" : type || "application/pdf" }),
      expires_in_seconds: KEEP_FOR_SECONDS,
    });
    return Response.json({ fileId: uploaded.id, kind });
  } catch (error) {
    console.error("Upload failed:", error);
    return fail(502, describeError(error));
  }
}
