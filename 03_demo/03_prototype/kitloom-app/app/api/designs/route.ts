import { NextResponse } from "next/server";
import { listDesigns, writeDesign } from "@/lib/server/design-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 15 * 1024 * 1024; // designs carry their artwork (logos, images) inline

/** GET /api/designs: saved designs, newest first (summaries only). */
export async function GET() {
  return NextResponse.json({ designs: await listDesigns() });
}

/** POST /api/designs: save (create or replace) a design. Body: the DesignSpec. */
export async function POST(req: Request) {
  const text = await req.text();
  if (text.length > MAX_BYTES) return NextResponse.json({ error: "Design is too large (over 15 MB). Use smaller images." }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Body is not JSON" }, { status: 400 });
  }
  try {
    const saved = await writeDesign(body);
    return NextResponse.json({ id: saved.design.id, savedAt: saved.savedAt });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Could not save" }, { status: 400 });
  }
}
