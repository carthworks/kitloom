import { NextResponse } from "next/server";
import { deleteDesign, readDesign } from "@/lib/server/design-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/designs/:id: the full saved design. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const saved = await readDesign(id);
  if (!saved) return NextResponse.json({ error: "Design not found" }, { status: 404 });
  return NextResponse.json(saved);
}

/** DELETE /api/designs/:id */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (await deleteDesign(id)) ? new NextResponse(null, { status: 204 }) : NextResponse.json({ error: "Design not found" }, { status: 404 });
}
