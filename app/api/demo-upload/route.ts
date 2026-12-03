import { NextRequest, NextResponse } from "next/server";
import { DEMO, demoWriteFile } from "@/lib/server";

export const dynamic = "force-dynamic";

// Demo mode only: receives an uploaded file and stores it under .demo/files/. Returns 404 otherwise.
export async function PUT(req: NextRequest) {
  if (!DEMO) return new NextResponse("Not found", { status: 404 });
  const path = req.nextUrl.searchParams.get("path") || "";
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length > 31457280) return NextResponse.json({ error: "too_big" }, { status: 413 });
  if (!demoWriteFile(path, bytes)) return NextResponse.json({ error: "bad_path" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
