import Anthropic, { toFile } from "@anthropic-ai/sdk";
import { pinIsValid } from "@/lib/access";
import { kindOf, MAX_FILE_BYTES, TOO_LARGE, UNSUPPORTED } from "@/lib/files";
import { describeError } from "@/lib/providers";

export const dynamic = "force-dynamic";

/** Files delete themselves after 30 days, so nothing is left behind. */
const KEEP_FOR_SECONDS = 30 * 24 * 60 * 60;

const fail = (status: number, message: string) => Response.json({ message }, { status });

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  if (!(await pinIsValid(form?.get("pin")))) return fail(401, "Enter the PIN to continue.");

  const file = form?.get("file");
  if (!(file instanceof File)) return fail(400, "No file was received. Try adding it again.");
  if (file.size > MAX_FILE_BYTES) return fail(413, TOO_LARGE);
  if (file.size === 0) return fail(400, "This file is empty.");

  const kind = kindOf(file.name, file.type);
  if (!kind) return fail(415, UNSUPPORTED);

  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return fail(503, "File uploads need a Claude API key (ANTHROPIC_API_KEY).");

  const bytes = await file.arrayBuffer();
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
      file: await toFile(bytes, file.name, { type: kind === "text" ? "text/plain" : file.type || "application/pdf" }),
      expires_in_seconds: KEEP_FOR_SECONDS,
    });
    return Response.json({ fileId: uploaded.id, kind });
  } catch (error) {
    console.error("Upload failed:", error);
    return fail(502, describeError(error));
  }
}
