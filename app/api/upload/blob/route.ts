import { issueSignedToken } from "@vercel/blob";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { pinIsValid } from "@/lib/access";
import { blobConnected, claudeKey, fail, NO_BLOB, NO_CLAUDE_KEY } from "@/lib/claudeFiles";
import { BLOB_FOLDER, kindOf, MAX_FILE_BYTES, UNSUPPORTED } from "@/lib/files";

export const dynamic = "force-dynamic";

const SAFE_PATH = new RegExp(`^${BLOB_FOLDER}[\\w.-]{1,120}$`);

/**
 * Step one for files over 4 MB. Gives the browser a short-lived link that lets it
 * put one file, of at most 10 MB, into Blob storage. Nothing else can be done with it.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | HandleUploadPresignedBody
    | { type: "parley.check"; pin?: unknown }
    | null;

  // The browser asks first, so problems come back as readable messages.
  if (body?.type === "parley.check") {
    if (!(await pinIsValid(body.pin))) return fail(401, "Enter the PIN to continue.");
    if (!claudeKey()) return fail(503, NO_CLAUDE_KEY);
    if (!blobConnected()) return fail(503, NO_BLOB);
    return Response.json({ ok: true });
  }
  if (body?.type !== "blob.generate-presigned-url") return fail(400, "This request isn't supported.");

  try {
    const response = await handleUploadPresigned({
      body,
      request,
      // No upload callback is used, so this key is never checked.
      webhookPublicKey: process.env.BLOB_WEBHOOK_PUBLIC_KEY || "unused",
      getSignedToken: async (pathname, pin) => {
        if (!(await pinIsValid(pin))) throw new Error("Enter the PIN to continue.");
        if (!claudeKey()) throw new Error(NO_CLAUDE_KEY);
        if (!blobConnected()) throw new Error(NO_BLOB);
        if (!SAFE_PATH.test(pathname)) throw new Error("This file name isn't allowed.");
        if (!kindOf(pathname, "")) throw new Error(UNSUPPORTED);

        const validUntil = Date.now() + 10 * 60 * 1000;
        const token = await issueSignedToken({
          pathname,
          operations: ["put"],
          maximumSizeInBytes: MAX_FILE_BYTES,
          validUntil,
        });
        return {
          token,
          urlOptions: {
            maximumSizeInBytes: MAX_FILE_BYTES,
            validUntil,
            addRandomSuffix: true,
            allowOverwrite: false,
            // The file is deleted once Claude has it. This catches any left behind.
            ttlDays: 1,
          },
        };
      },
    });
    return Response.json(response);
  } catch (error) {
    const message = error instanceof Error ? error.message.replace(/^Vercel Blob: /, "") : "";
    console.error("Blob link failed:", error);
    return fail(message.startsWith("Enter the PIN") ? 401 : 400, message || "The upload couldn't start. Try again.");
  }
}
