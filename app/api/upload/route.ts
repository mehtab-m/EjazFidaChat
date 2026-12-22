import { pinIsValid } from "@/lib/access";
import { fail, sendToClaude } from "@/lib/claudeFiles";
import { DIRECT_UPLOAD_BYTES, kindOf, UNSUPPORTED } from "@/lib/files";

export const dynamic = "force-dynamic";

/** Files up to 4 MB come straight here. Larger ones go through /api/upload/blob. */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  if (!(await pinIsValid(form?.get("pin")))) return fail(401, "Enter the PIN to continue.");

  const file = form?.get("file");
  if (!(file instanceof File)) return fail(400, "No file was received. Try adding it again.");
  if (file.size > DIRECT_UPLOAD_BYTES) return fail(413, "This file is too large to send this way. Try adding it again.");

  const kind = kindOf(file.name, file.type);
  if (!kind) return fail(415, UNSUPPORTED);

  return sendToClaude(await file.arrayBuffer(), file.name, file.type, kind);
}
