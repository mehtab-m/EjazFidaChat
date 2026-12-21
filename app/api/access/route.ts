import { pinIsValid, pinRequired } from "@/lib/access";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ required: pinRequired() });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const ok = await pinIsValid(body?.pin);
  return Response.json({ ok }, { status: ok ? 200 : 401 });
}
