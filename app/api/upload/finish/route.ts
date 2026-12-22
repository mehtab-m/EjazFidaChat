import { del, get } from "@vercel/blob";
import { pinIsValid } from "@/lib/access";
import { blobConnected, fail, NO_BLOB, sendToClaude } from "@/lib/claudeFiles";
import { BLOB_FOLDER, kindOf, MAX_FILE_BYTES, TOO_LARGE, UNSUPPORTED } from "@/lib/files";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Step two for files over 4 MB: reads the file from Blob storage, passes it to Claude, then deletes it. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { pin?: unknown; url?: unknown; name?: unknown } | null;
  if (!(await pinIsValid(body?.pin))) return fail(401, "Enter the PIN to continue.");
  if (!blobConnected()) return fail(503, NO_BLOB);

  const url = typeof body?.url === "string" ? body.url : "";
  const name = typeof body?.name === "string" ? body.name.slice(0, 200) : "";
  let path = "";
  try {
    path = new URL(url).pathname;
  } catch {
    // Handled below.
  }
  if (!path.startsWith(`/${BLOB_FOLDER}`) || !name) return fail(400, "The uploaded file couldn't be found. Try adding it again.");

  const kind = kindOf(name, "");
  if (!kind) return fail(415, UNSUPPORTED);

  try {
    // The Blob library only fetches addresses in this project's own store.
    const stored = await get(url, { access: "private", useCache: false });
    if (stored?.statusCode !== 200) return fail(404, "The uploaded file couldn't be found. Try adding it again.");
    if (stored.blob.size > MAX_FILE_BYTES) return fail(413, TOO_LARGE);
    const bytes = await new Response(stored.stream).arrayBuffer();
    if (bytes.byteLength > MAX_FILE_BYTES) return fail(413, TOO_LARGE);
    return await sendToClaude(bytes, name, stored.blob.contentType, kind);
  } catch (error) {
    console.error("Reading the stored file failed:", error);
    return fail(502, "The uploaded file couldn't be read. Try adding it again.");
  } finally {
    // Claude keeps its own copy, so the stored one is no longer needed.
    await del(url).catch((error) => console.error("Deleting the stored file failed:", error));
  }
}
